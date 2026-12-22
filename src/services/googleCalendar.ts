// Cuadrante Repsol PWA - Version: v0.2.2 - src/services/googleCalendar.ts
import { RepsolShift } from "../types/roster";
import { addDaysIso, MADRID_TZ, normalizeIsoDate } from "../utils/rosterHelpers";

export interface GoogleCalEntry {
  id: string;
  summary: string;
  accessRole?: string;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            callback: (resp: { access_token?: string; error?: string }) => void;
          }) => { requestAccessToken: (opts?: { prompt?: string }) => void };
        };
      };
    };
  }
}


function waitForGoogleIdentityServices(timeoutMs = 3500): Promise<NonNullable<NonNullable<NonNullable<Window["google"]>["accounts"]>["oauth2"]>> {
  return new Promise((resolve, reject) => {
    const existing = window.google?.accounts?.oauth2;
    if (existing) {
      resolve(existing);
      return;
    }
    if (!document.querySelector('script[src*="accounts.google.com/gsi/client"]')) {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.defer = true;
      document.head.appendChild(s);
    }
    const start = Date.now();
    const timer = window.setInterval(() => {
      const oauth2 = window.google?.accounts?.oauth2;
      if (oauth2) {
        window.clearInterval(timer);
        resolve(oauth2);
      } else if (Date.now() - start >= timeoutMs) {
        window.clearInterval(timer);
        reject(
          new Error(
            "No se cargó Google Identity Services. Comprueba bloqueadores de anuncios/scripts o usa Descargar .ics."
          )
        );
      }
    }, 150);
  });
}

export async function requestGoogleCalendarToken(clientId: string): Promise<string> {
  const trimmedId = String(clientId || "").trim();
  if (!trimmedId) {
    throw new Error("Introduce un Google OAuth Client ID en Ajustes.");
  }
  const oauth2 = await waitForGoogleIdentityServices();
  return new Promise((resolve, reject) => {

    const tokenClient = oauth2.initTokenClient({
      client_id: trimmedId,
      scope: "https://www.googleapis.com/auth/calendar",
      callback: resp => {
        if (resp.error || !resp.access_token) {
          reject(new Error(resp.error || "No se obtuvo autorización de Google."));
          return;
        }
        resolve(resp.access_token);
      }
    });

    tokenClient.requestAccessToken({ prompt: "" });
  });
}

export async function listWritableGoogleCalendars(
  accessToken: string
): Promise<GoogleCalEntry[]> {
  const res = await fetch(
    "https://www.googleapis.com/calendar/v3/users/me/calendarList",
    {
      headers: { Authorization: `Bearer ${accessToken}` }
    }
  );
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || "No se pudieron listar los calendarios.");
  }
  return (data.items || [])
    .filter(
      (c: { accessRole?: string }) =>
        c.accessRole === "owner" || c.accessRole === "writer"
    )
    .map((c: { id: string; summary: string; accessRole?: string }) => ({
      id: c.id,
      summary: c.summary,
      accessRole: c.accessRole
    }));
}

export async function createGoogleCalendar(
  accessToken: string,
  summary: string
): Promise<GoogleCalEntry> {
  const res = await fetch("https://www.googleapis.com/calendar/v3/calendars", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      summary,
      timeZone: MADRID_TZ
    })
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || "No se pudo crear el calendario.");
  }
  return { id: data.id, summary: data.summary };
}

async function collectExistingSignatures(
  accessToken: string,
  calendarId: string
): Promise<Set<string>> {
  const sigs = new Set<string>();
  let pageToken = "";

  do {
    const params = new URLSearchParams({
      singleEvents: "true",
      maxResults: "250"
    });
    if (pageToken) params.set("pageToken", pageToken);

    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        calendarId
      )}/events?${params.toString()}`,
      {
        headers: { Authorization: `Bearer ${accessToken}` }
      }
    );
    const data = await res.json();
    if (!res.ok) break;

    for (const ev of data.items || []) {
      const startKey = ev.start?.date || ev.start?.dateTime || "";
      const titleKey = String(ev.summary || "")
        .trim()
        .toLowerCase();
      sigs.add(`${titleKey}__${startKey}`);
    }
    pageToken = data.nextPageToken || "";
  } while (pageToken);

  return sigs;
}


function resolveEventColorId(shift: RepsolShift, profileLabel: string): string {
  const owner = String(shift.ownerLabel || "").trim().toUpperCase();
  const target = String(profileLabel || "ADYNA").trim().toUpperCase();
  const kind = String(shift.kind || "").toLowerCase();
  if (owner === target) {
    // Destacar turnos de ADYNA (10 = Basil / verde intenso, 6 = Tangerine / naranja si partido)
    if (kind.includes("partido")) return "6";
    return "10";
  }
  if (kind.includes("tarde")) return "9"; // Blueberry
  if (kind.includes("partido")) return "5"; // Banana
  return "3"; // Grape para resto de equipo
}

export async function pushShiftsAdditiveToGoogle(
  accessToken: string,
  calendarId: string,
  shifts: RepsolShift[],
  profileLabel: string = "ADYNA"
): Promise<{ added: number; skipped: number }> {
  const existing = await collectExistingSignatures(accessToken, calendarId);
  let added = 0;
  let skipped = 0;

  for (const s of shifts) {
    const iso = normalizeIsoDate(s.date);
    if (!iso) continue;

    const summary = `${s.shiftUpper || s.kind.toUpperCase()} · ${s.ownerLabel || "REPSOL"}`;
    const startIso = `${iso}T${s.startTime || "06:00"}:00`;
    const endIso = `${iso}T${s.endTime || "14:00"}:00`;
    const signature = `${summary.trim().toLowerCase()}__${startIso}`;

    if (existing.has(signature)) {
      skipped += 1;
      continue;
    }

    const descriptionParts = [`Turno: ${s.shiftUpper || s.kind.toUpperCase()}`];
    if (s.dayName) descriptionParts.push(`Día: ${s.dayName}`);
    if (s.notes) descriptionParts.push(`Obs: ${s.notes}`);

    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        calendarId
      )}/events`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          summary,
          description: descriptionParts.join(" | "),
          colorId: resolveEventColorId(s, profileLabel),
          start: { dateTime: startIso, timeZone: MADRID_TZ },
          end: { dateTime: endIso, timeZone: MADRID_TZ }
        })
      }
    );

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.error?.message || "Error al crear evento en Google.");
    }

    existing.add(signature);
    added += 1;
  }

  return { added, skipped };
}

export async function pushDayBadgeAdditiveToGoogle(
  accessToken: string,
  calendarId: string,
  dateIso: string,
  badgeTitle: string,
  detail: string
): Promise<boolean> {
  const iso = normalizeIsoDate(dateIso);
  if (!iso) return false;
  const existing = await collectExistingSignatures(accessToken, calendarId);
  const sig = `${badgeTitle.trim().toLowerCase()}__${iso}`;
  if (existing.has(sig)) return false;

  const res = await fetch(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
      calendarId
    )}/events`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        summary: badgeTitle,
        description: detail,
        transparency: "transparent",
        start: { date: iso },
        end: { date: addDaysIso(iso, 1) }
      })
    }
  );
  return res.ok;
}

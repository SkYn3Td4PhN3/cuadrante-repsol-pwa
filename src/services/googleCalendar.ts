// Cuadrante Repsol PWA - Version: v0.1.2 - src/services/googleCalendar.ts
import { RepsolShift } from "../types/roster";
import { MADRID_TZ, normalizeIsoDate } from "../utils/rosterHelpers";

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

function addOneDay(isoDate: string): string {
  const norm = normalizeIsoDate(isoDate);
  const match = norm.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return norm;
  const dt = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + 1)
  );
  return dt.toISOString().slice(0, 10);
}

export function requestGoogleCalendarToken(clientId: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const trimmedId = String(clientId || "").trim();
    if (!trimmedId) {
      reject(new Error("Introduce un Google OAuth Client ID válido."));
      return;
    }
    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      reject(new Error("No se cargó Google Identity Services. Revisa la conexión."));
      return;
    }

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

/**
 * Añade únicamente eventos nuevos sin borrar ni modificar eventos previos
 * creados anteriormente en el calendario de Google.
 */
export async function pushShiftsAdditiveToGoogle(
  accessToken: string,
  calendarId: string,
  shifts: RepsolShift[]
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

export async function pushAllDayDatesAdditiveToGoogle(
  accessToken: string,
  calendarId: string,
  title: string,
  datesIso: string[],
  description: string
): Promise<{ added: number; skipped: number }> {
  const existing = await collectExistingSignatures(accessToken, calendarId);
  let added = 0;
  let skipped = 0;

  for (const rawIso of datesIso) {
    const iso = normalizeIsoDate(rawIso);
    if (!iso) continue;
    const signature = `${title.trim().toLowerCase()}__${iso}`;
    if (existing.has(signature)) {
      skipped += 1;
      continue;
    }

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
          summary: title,
          description,
          transparency: "transparent",
          start: { date: iso },
          end: { date: addOneDay(iso) }
        })
      }
    );

    if (!res.ok) {
      const errJson = await res.json().catch(() => ({}));
      throw new Error(errJson.error?.message || "Error al crear evento de día completo.");
    }

    existing.add(signature);
    added += 1;
  }

  return { added, skipped };
}

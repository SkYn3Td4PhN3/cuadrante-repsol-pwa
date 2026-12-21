// Cuadrante Repsol PWA - Version: v0.2.2 - src/services/workerClient.ts
import {
  RepsolAlertRule,
  RepsolCloudPayload,
  RepsolSettings,
  RepsolShift
} from "../types/roster";
import { MADRID_TZ } from "../utils/rosterHelpers";

export function cleanWorkerEndpoint(rawUrl: string): string {
  const cleaned = String(rawUrl || "").trim().replace(/\/+$/, "");
  if (!cleaned) return "";
  if (!/^https?:\/\//i.test(cleaned)) return `https://${cleaned}`;
  return cleaned;
}

export async function verifyWorkerSecret(
  workerUrl: string,
  apiSecret: string
): Promise<{ ok: boolean; status: number; message?: string }> {
  const endpoint = cleanWorkerEndpoint(workerUrl);
  if (!endpoint) {
    return { ok: false, status: 0, message: "Indica la URL del Worker." };
  }
  try {
    const res = await fetch(`${endpoint}/api/verify`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(apiSecret ? { Authorization: `Bearer ${apiSecret.trim()}` } : {})
      }
    });
    if (res.status === 401) {
      return { ok: false, status: 401, message: "Clave de acceso no válida." };
    }
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      message: err instanceof Error ? err.message : "Error de red con el Worker."
    };
  }
}

export async function syncRosterToWorker(
  settings: RepsolSettings,
  shifts: RepsolShift[],
  rules: RepsolAlertRule[],
  action: "sync" | "test" = "sync"
): Promise<{ ok: boolean; message: string }> {
  const endpoint = cleanWorkerEndpoint(settings.workerUrl);
  const chat1 = String(settings.chatId1 || "").trim();
  const chat2 = String(settings.chatId2 || "").trim();
  const chatIds = Array.from(new Set([chat1, chat2].filter(Boolean)));

  if (!endpoint) {
    return { ok: false, message: "Indica primero la URL del Worker en Ajustes." };
  }
  if (chatIds.length === 0) {
    return { ok: false, message: "Indica al menos un Chat ID de Telegram en Ajustes." };
  }

  const activeShifts = shifts.filter(s => s.selected !== false);
  const normalizedShifts = (activeShifts.length > 0 ? activeShifts : shifts).map(s => ({
    id: s.id,
    fecha: s.date,
    fecha_es: s.dateEs,
    dia_semana: s.dayName,
    turno: s.shiftUpper || s.kind.toUpperCase(),
    hora_inicio: s.startTime,
    hora_fin: s.endTime,
    trabajadora: s.ownerLabel || settings.profileLabel || "REPSOL",
    observaciones: s.notes || ""
  }));

  const payload: RepsolCloudPayload = {
    action,
    workerName: settings.profileLabel || "REPSOL",
    chatId: chatIds[0],
    chatId2: chat2 || "",
    chatIds,
    googleClientId: settings.googleClientId || "",
    timezone: settings.timezone || MADRID_TZ,
    rules: rules.filter(r => r.enabled),
    shifts: normalizedShifts as unknown as RepsolShift[]
  };

  try {
    const res = await fetch(`${endpoint}/api/sync`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(settings.apiSecret ? { Authorization: `Bearer ${settings.apiSecret.trim()}` } : {})
      },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { ok: false, message: data.error || `Error HTTP ${res.status}` };
    }
    if (action === "test") {
      return { ok: true, message: "Mensaje de prueba enviado a Telegram." };
    }
    return {
      ok: true,
      message: `Sincronizados ${normalizedShifts.length} turnos y ${payload.rules.length} reglas.`
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : "Error al conectar con el Worker."
    };
  }
}


export interface PulledRosterPayload {
  ok: boolean;
  shifts?: RepsolShift[];
  rules?: RepsolAlertRule[];
  settings?: Partial<RepsolSettings>;
  error?: string;
}

export async function pullRosterFromWorker(
  workerUrl: string,
  syncSecret: string,
  chatId?: string
): Promise<PulledRosterPayload> {
  const base = String(workerUrl || "").trim().replace(/\/+$/, "");
  if (!base) {
    return { ok: false, error: "Configura primero la URL del Worker en Ajustes." };
  }
  const params = new URLSearchParams();
  if (chatId) params.set("chat_id", chatId.trim());
  const cleanBase = cleanWorkerEndpoint(base);
  const endpoint = `${cleanBase}/api/state${params.toString() ? `?${params.toString()}` : ""}`;
  try {
    const res = await fetch(endpoint, {
      method: "GET",
      headers: {
        ...(syncSecret ? { Authorization: `Bearer ${syncSecret.trim()}`, "X-Sync-Secret": syncSecret.trim() } : {})
      }
    });
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status} al descargar desde la nube.` };
    }
    const data = (await res.json()) as {
      ok?: boolean;
      shifts?: RepsolShift[];
      rules?: RepsolAlertRule[];
      settings?: Partial<RepsolSettings>;
      data?: {
        shifts?: RepsolShift[];
        rules?: RepsolAlertRule[];
        settings?: Partial<RepsolSettings>;
      };
      error?: string;
    };
    const payload = data.data || data;
    return {
      ok: data.ok !== false,
      shifts: Array.isArray(payload.shifts) ? payload.shifts : undefined,
      rules: Array.isArray(payload.rules) ? payload.rules : undefined,
      settings: payload.settings && typeof payload.settings === "object" ? payload.settings : undefined,
      error: data.error
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Error de red al descargar desde la nube."
    };
  }
}

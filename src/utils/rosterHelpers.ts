// Cuadrante Repsol PWA - Version: v0.2.2 - src/utils/rosterHelpers.ts
import {
  DayBadgeType,
  RepsolAlertRule,
  RepsolShift,
  RosterVisibilityPrefs,
  ShiftColorPalette,
  ShiftKind
} from "../types/roster";

export const MADRID_TZ = "Europe/Madrid";

export const DEFAULT_SHIFT_COLORS: ShiftColorPalette = {
  morning: "#16a34a",
  afternoon: "#2563eb",
  party: "#d97706",
  coworker: "#9333ea"
};

export const DEFAULT_VISIBILITY_PREFS: RosterVisibilityPrefs = {
  hidePast: true,
  showCoworkers: true,
  showDaySummary: true,
  showAdynaShifts: true,
  showNotes: true
};

export const REPSOL_PRESET_TEMPLATES: Array<{
  id: string;
  name: string;
  html: string;
}> = [
  {
    id: "tpl-tarjeta-clara",
    name: "✨ Tarjeta clara",
    html:
      "🗓️ <b>Recordatorio de turno (ADYNA)</b>\n• <b>Cuándo:</b> {cuando} {fecha_detalle}\n• <b>Turno:</b> {turno}\n• <b>Horario:</b> {inicio} - {fin}"
  },
  {
    id: "tpl-aviso-rapido",
    name: "⚡ Aviso rápido",
    html:
      "⚡ <b>{cuando}</b> · <b>{turno}</b> de <code>{inicio}</code> a <code>{fin}</code>"
  },
  {
    id: "tpl-destacado",
    name: "📌 Destacado",
    html:
      "📌 <b>AVISO DE TURNO</b>\n▸ <b>{cuando}</b> {fecha_detalle}\n▸ <b>Turno:</b> <u>{turno}</u> (<i>{inicio} - {fin}</i>)"
  }
];

export const DEFAULT_REPSOL_RULES: RepsolAlertRule[] = [
  {
    id: "repsol-rule-1400",
    enabled: true,
    kind: "days_before",
    daysBefore: 1,
    fixedTime: "14:00",
    shiftScope: "all",
    chatTarget: "both",
    template: REPSOL_PRESET_TEMPLATES[0].html
  },
  {
    id: "repsol-rule-2000",
    enabled: true,
    kind: "days_before",
    daysBefore: 1,
    fixedTime: "20:00",
    shiftScope: "all",
    chatTarget: "both",
    template: REPSOL_PRESET_TEMPLATES[1].html
  },
  {
    id: "repsol-rule-30m",
    enabled: true,
    kind: "minutes_before",
    minutesBefore: 30,
    shiftScope: "all",
    chatTarget: "both",
    template: REPSOL_PRESET_TEMPLATES[2].html
  }
];

export interface DaySummaryItem {
  date: string;
  dateEs: string;
  dayName: string;
  badgeType: DayBadgeType;
  color: string;
  detail: string;
  shifts: RepsolShift[];
}

const WEEKDAYS_ES = [
  "Domingo",
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado"
];

export function normalizeIsoDate(raw?: string): string {
  const value = String(raw || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const slashMatch = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (slashMatch) {
    const day = slashMatch[1].padStart(2, "0");
    const month = slashMatch[2].padStart(2, "0");
    return `${slashMatch[3]}-${month}-${day}`;
  }
  return "";
}

export function formatDateEs(isoDate: string): string {
  const norm = normalizeIsoDate(isoDate);
  const match = norm.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return String(isoDate || "");
  return `${match[3]}/${match[2]}/${match[1]}`;
}

export function getWeekdayNameEs(isoDate: string): string {
  const norm = normalizeIsoDate(isoDate);
  const match = norm.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return "";
  const dt = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
  );
  return WEEKDAYS_ES[dt.getUTCDay()] || "";
}

export function addDaysIso(isoDate: string, deltaDays: number): string {
  const norm = normalizeIsoDate(isoDate);
  const match = norm.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return norm;
  const dt = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + deltaDays)
  );
  return dt.toISOString().slice(0, 10);
}

export function normalizeShiftKind(rawKind?: string, shiftUpper?: string): ShiftKind {
  const src = `${String(rawKind || "")} ${String(shiftUpper || "")}`.toLowerCase();
  if (src.includes("part")) return "Partido";
  if (src.includes("mañ") || src.includes("man")) return "Mañana";
  if (src.includes("tard")) return "Tarde";
  if (src.includes("noch")) return "Noche";
  if (src.includes("libr") || src.includes("desc")) return "Libre";
  return "Otro";
}

export function getMadridNow(nowDate: Date = new Date()): {
  isoDate: string;
  minutesOfDay: number;
} {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: MADRID_TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
  const partsMap: Record<string, string> = {};
  for (const part of formatter.formatToParts(nowDate)) {
    partsMap[part.type] = part.value;
  }
  const isoDate = `${partsMap.year}-${partsMap.month}-${partsMap.day}`;
  const minutesOfDay = Number(partsMap.hour || 0) * 60 + Number(partsMap.minute || 0);
  return { isoDate, minutesOfDay };
}

export function isShiftPastInMadrid(
  shift: Pick<RepsolShift, "date" | "startTime" | "endTime">,
  nowInfo = getMadridNow()
): boolean {
  const iso = normalizeIsoDate(shift.date);
  if (!iso) return false;
  if (iso < nowInfo.isoDate) return true;
  if (iso > nowInfo.isoDate) return false;

  const timeCandidate = shift.endTime || shift.startTime || "23:59";
  const match = String(timeCandidate).match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return false;
  const endMinutes = Number(match[1]) * 60 + Number(match[2]);
  return endMinutes <= nowInfo.minutesOfDay;
}

export function sortUpcomingFirst(list: RepsolShift[]): {
  upcoming: RepsolShift[];
  past: RepsolShift[];
} {
  const nowInfo = getMadridNow();
  const upcoming: RepsolShift[] = [];
  const past: RepsolShift[] = [];

  for (const item of list) {
    if (isShiftPastInMadrid(item, nowInfo)) {
      past.push(item);
    } else {
      upcoming.push(item);
    }
  }

  const byChronologicalAsc = (a: RepsolShift, b: RepsolShift) => {
    const dCmp = normalizeIsoDate(a.date).localeCompare(normalizeIsoDate(b.date));
    if (dCmp !== 0) return dCmp;
    return String(a.startTime || "").localeCompare(String(b.startTime || ""));
  };

  upcoming.sort(byChronologicalAsc);
  past.sort((a, b) => byChronologicalAsc(b, a));

  return { upcoming, past };
}

export const REAL_SEED_SHIFTS: RepsolShift[] = [
  { id: "sh-1", date: "2026-11-23", dateEs: "23/11/2026", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "BETTY CITA", selected: true, highlighted: false },
  { id: "sh-2", date: "2026-11-23", dateEs: "23/11/2026", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "BETTY CITA", selected: true, highlighted: false },
  { id: "sh-3", date: "2026-11-23", dateEs: "23/11/2026", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "BETTY CITA", selected: true, highlighted: false },
  { id: "sh-4", date: "2026-11-24", dateEs: "24/11/2026", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-5", date: "2026-11-24", dateEs: "24/11/2026", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "Sustituye a BETTY (tachado)", selected: true, highlighted: false },
  { id: "sh-6", date: "2026-11-24", dateEs: "24/11/2026", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-7", date: "2026-11-25", dateEs: "25/11/2026", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "ADYNA (verde)", selected: true, highlighted: false },
  { id: "sh-8", date: "2026-11-25", dateEs: "25/11/2026", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "ADYNA (verde)", selected: true, highlighted: false },
  { id: "sh-9", date: "2026-11-25", dateEs: "25/11/2026", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "ADYNA (verde)", selected: true, highlighted: false },
  { id: "sh-10", date: "2026-11-25", dateEs: "25/11/2026", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "ADYNA (verde)", selected: true, highlighted: false },
  { id: "sh-11", date: "2026-11-26", dateEs: "26/11/2026", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-12", date: "2026-11-26", dateEs: "26/11/2026", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-13", date: "2026-11-26", dateEs: "26/11/2026", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-14", date: "2026-11-26", dateEs: "26/11/2026", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-15", date: "2026-11-27", dateEs: "27/11/2026", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-16", date: "2026-11-27", dateEs: "27/11/2026", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-17", date: "2026-11-27", dateEs: "27/11/2026", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-18", date: "2026-11-27", dateEs: "27/11/2026", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-19", date: "2026-11-28", dateEs: "28/11/2026", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "Sustituye a ROCIO (tachado)", selected: true, highlighted: false },
  { id: "sh-20", date: "2026-11-28", dateEs: "28/11/2026", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-21", date: "2026-11-28", dateEs: "28/11/2026", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-22", date: "2026-11-29", dateEs: "29/11/2026", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "Sustituye a ROCIO (tachado)", selected: true, highlighted: false },
  { id: "sh-23", date: "2026-11-29", dateEs: "29/11/2026", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "08:00", endTime: "14:00", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-24", date: "2026-11-29", dateEs: "29/11/2026", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-25", date: "2026-11-29", dateEs: "29/11/2026", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "16:00", endTime: "19:00", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-26", date: "2026-11-30", dateEs: "30/11/2026", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-27", date: "2026-11-30", dateEs: "30/11/2026", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-28", date: "2026-11-30", dateEs: "30/11/2026", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-29", date: "2026-11-30", dateEs: "30/11/2026", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-30", date: "2026-12-01", dateEs: "01/12/2026", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-31", date: "2026-12-01", dateEs: "01/12/2026", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-32", date: "2026-12-01", dateEs: "01/12/2026", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-33", date: "2026-12-01", dateEs: "01/12/2026", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-34", date: "2026-12-02", dateEs: "02/12/2026", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-35", date: "2026-12-02", dateEs: "02/12/2026", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-36", date: "2026-12-02", dateEs: "02/12/2026", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-37", date: "2026-12-03", dateEs: "03/12/2026", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-38", date: "2026-12-03", dateEs: "03/12/2026", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-39", date: "2026-12-03", dateEs: "03/12/2026", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-40", date: "2026-12-03", dateEs: "03/12/2026", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-41", date: "2026-12-04", dateEs: "04/12/2026", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-42", date: "2026-12-04", dateEs: "04/12/2026", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "Sustituye a BETTY (tachado)", selected: true, highlighted: false },
  { id: "sh-43", date: "2026-12-04", dateEs: "04/12/2026", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-44", date: "2026-12-04", dateEs: "04/12/2026", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: "Sustituye a ROCIO (tachado)", selected: true, highlighted: false },
  { id: "sh-45", date: "2026-12-05", dateEs: "05/12/2026", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-46", date: "2026-12-05", dateEs: "05/12/2026", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-47", date: "2026-12-05", dateEs: "05/12/2026", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-48", date: "2026-12-06", dateEs: "06/12/2026", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "Festivo (Amarillo)", selected: true, highlighted: false },
  { id: "sh-49", date: "2026-12-06", dateEs: "06/12/2026", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "08:00", endTime: "14:00", ownerLabel: "MARIA", notes: "Festivo (Amarillo)", selected: true, highlighted: false },
  { id: "sh-50", date: "2026-12-06", dateEs: "06/12/2026", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "Sustituye a ROCIO (tachado)", selected: true, highlighted: false },
  { id: "sh-51", date: "2026-12-06", dateEs: "06/12/2026", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "16:00", endTime: "18:00", ownerLabel: "MARIA", notes: "Festivo (Amarillo)", selected: true, highlighted: false },
  { id: "sh-52", date: "2026-12-07", dateEs: "07/12/2026", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-53", date: "2026-12-07", dateEs: "07/12/2026", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-54", date: "2026-12-07", dateEs: "07/12/2026", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-55", date: "2026-12-07", dateEs: "07/12/2026", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-56", date: "2026-12-08", dateEs: "08/12/2026", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "Festivo (Amarillo)", selected: true, highlighted: false },
  { id: "sh-57", date: "2026-12-08", dateEs: "08/12/2026", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "Festivo (Amarillo)", selected: true, highlighted: false },
  { id: "sh-58", date: "2026-12-08", dateEs: "08/12/2026", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "Festivo (Amarillo)", selected: true, highlighted: false },
  { id: "sh-59", date: "2026-12-08", dateEs: "08/12/2026", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "Festivo (Amarillo)", selected: true, highlighted: false },
  { id: "sh-60", date: "2026-12-09", dateEs: "09/12/2026", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-61", date: "2026-12-09", dateEs: "09/12/2026", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-62", date: "2026-12-09", dateEs: "09/12/2026", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-63", date: "2026-12-09", dateEs: "09/12/2026", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-64", date: "2026-12-10", dateEs: "10/12/2026", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-65", date: "2026-12-10", dateEs: "10/12/2026", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-66", date: "2026-12-10", dateEs: "10/12/2026", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-67", date: "2026-12-10", dateEs: "10/12/2026", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-68", date: "2026-12-11", dateEs: "11/12/2026", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-69", date: "2026-12-11", dateEs: "11/12/2026", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-70", date: "2026-12-11", dateEs: "11/12/2026", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-71", date: "2026-12-11", dateEs: "11/12/2026", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-72", date: "2026-12-12", dateEs: "12/12/2026", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-73", date: "2026-12-12", dateEs: "12/12/2026", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-74", date: "2026-12-12", dateEs: "12/12/2026", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-75", date: "2026-12-12", dateEs: "12/12/2026", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-76", date: "2026-12-13", dateEs: "13/12/2026", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-77", date: "2026-12-13", dateEs: "13/12/2026", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-78", date: "2026-12-13", dateEs: "13/12/2026", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-79", date: "2026-12-13", dateEs: "13/12/2026", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-80", date: "2026-12-14", dateEs: "14/12/2026", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-81", date: "2026-12-14", dateEs: "14/12/2026", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-82", date: "2026-12-14", dateEs: "14/12/2026", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-83", date: "2026-12-14", dateEs: "14/12/2026", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-84", date: "2026-12-15", dateEs: "15/12/2026", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "15 dic exa...", selected: true, highlighted: false },
  { id: "sh-85", date: "2026-12-15", dateEs: "15/12/2026", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "15 dic exa...", selected: true, highlighted: false },
  { id: "sh-86", date: "2026-12-15", dateEs: "15/12/2026", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "15 dic exa...", selected: true, highlighted: false },
  { id: "sh-87", date: "2026-12-16", dateEs: "16/12/2026", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-88", date: "2026-12-16", dateEs: "16/12/2026", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-89", date: "2026-12-16", dateEs: "16/12/2026", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-90", date: "2026-12-16", dateEs: "16/12/2026", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-91", date: "2026-12-17", dateEs: "17/12/2026", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-92", date: "2026-12-17", dateEs: "17/12/2026", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-93", date: "2026-12-17", dateEs: "17/12/2026", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-94", date: "2026-12-17", dateEs: "17/12/2026", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-95", date: "2026-12-18", dateEs: "18/12/2026", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-96", date: "2026-12-18", dateEs: "18/12/2026", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-97", date: "2026-12-18", dateEs: "18/12/2026", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-98", date: "2026-12-18", dateEs: "18/12/2026", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-99", date: "2026-12-19", dateEs: "19/12/2026", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-100", date: "2026-12-19", dateEs: "19/12/2026", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-101", date: "2026-12-19", dateEs: "19/12/2026", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-102", date: "2026-12-19", dateEs: "19/12/2026", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-103", date: "2026-12-20", dateEs: "20/12/2026", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-104", date: "2026-12-20", dateEs: "20/12/2026", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-105", date: "2026-12-20", dateEs: "20/12/2026", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-106", date: "2026-12-20", dateEs: "20/12/2026", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-107", date: "2026-12-21", dateEs: "21/12/2026", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "VAC-MAR", selected: true, highlighted: false },
  { id: "sh-108", date: "2026-12-21", dateEs: "21/12/2026", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "VAC-MAR", selected: true, highlighted: false },
  { id: "sh-109", date: "2026-12-21", dateEs: "21/12/2026", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "VAC-MAR", selected: true, highlighted: false },
  { id: "sh-110", date: "2026-12-21", dateEs: "21/12/2026", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "VAC-MAR", selected: true, highlighted: false },
  { id: "sh-111", date: "2026-12-22", dateEs: "22/12/2026", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "VAC-MAR", selected: true, highlighted: false },
  { id: "sh-112", date: "2026-12-22", dateEs: "22/12/2026", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "VAC-MAR", selected: true, highlighted: false },
  { id: "sh-113", date: "2026-12-22", dateEs: "22/12/2026", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "VAC-MAR", selected: true, highlighted: false },
  { id: "sh-114", date: "2026-12-22", dateEs: "22/12/2026", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "VAC-MAR", selected: true, highlighted: false },
  { id: "sh-115", date: "2026-12-23", dateEs: "23/12/2026", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "VAC-MAR", selected: true, highlighted: false },
  { id: "sh-116", date: "2026-12-23", dateEs: "23/12/2026", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "VAC-MAR", selected: true, highlighted: false },
  { id: "sh-117", date: "2026-12-23", dateEs: "23/12/2026", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "VAC-MAR", selected: true, highlighted: false },
  { id: "sh-118", date: "2026-12-24", dateEs: "24/12/2026", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "Nochebuena / VAC-MAR", selected: true, highlighted: false },
  { id: "sh-119", date: "2026-12-24", dateEs: "24/12/2026", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "Nochebuena / VAC-MAR", selected: true, highlighted: false },
  { id: "sh-120", date: "2026-12-24", dateEs: "24/12/2026", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "20:00", ownerLabel: "ADYNA", notes: "Horario especial 14:30-20:00", selected: true, highlighted: false },
  { id: "sh-121", date: "2026-12-24", dateEs: "24/12/2026", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "20:00", ownerLabel: "ROCIO", notes: "Horario especial 14:30-20:00", selected: true, highlighted: false },
  { id: "sh-122", date: "2026-12-25", dateEs: "25/12/2026", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "08:00", endTime: "14:30", ownerLabel: "BETTY", notes: "Horario especial 08:00-14:30", selected: true, highlighted: false },
  { id: "sh-123", date: "2026-12-25", dateEs: "25/12/2026", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "08:00", endTime: "14:30", ownerLabel: "ELENA", notes: "Horario especial 08:00-14:30", selected: true, highlighted: false },
  { id: "sh-124", date: "2026-12-25", dateEs: "25/12/2026", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "21:00", ownerLabel: "ADYNA", notes: "Horario especial 14:30-21:00", selected: true, highlighted: false },
  { id: "sh-125", date: "2026-12-25", dateEs: "25/12/2026", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "21:00", ownerLabel: "ROCIO", notes: "Horario especial 14:30-21:00", selected: true, highlighted: false },
  { id: "sh-126", date: "2026-12-26", dateEs: "26/12/2026", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "Sustituye a MARIA (tachado)", selected: true, highlighted: false },
  { id: "sh-127", date: "2026-12-26", dateEs: "26/12/2026", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "VAC-MAR", selected: true, highlighted: false },
  { id: "sh-128", date: "2026-12-26", dateEs: "26/12/2026", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "VAC-MAR", selected: true, highlighted: false },
  { id: "sh-129", date: "2026-12-27", dateEs: "27/12/2026", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "VAC-MAR", selected: true, highlighted: false },
  { id: "sh-130", date: "2026-12-27", dateEs: "27/12/2026", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "08:00", endTime: "14:00", ownerLabel: "ADYNA", notes: "Sustituye a MARIA (tachado)", selected: true, highlighted: false },
  { id: "sh-131", date: "2026-12-27", dateEs: "27/12/2026", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "VAC-MAR", selected: true, highlighted: false },
  { id: "sh-132", date: "2026-12-27", dateEs: "27/12/2026", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "16:00", endTime: "20:00", ownerLabel: "ADYNA", notes: "VAC-MAR", selected: true, highlighted: false },
  { id: "sh-133", date: "2026-12-28", dateEs: "28/12/2026", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "VAC-MAR / VAC-GEM", selected: true, highlighted: false },
  { id: "sh-134", date: "2026-12-28", dateEs: "28/12/2026", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARTA", notes: "Sustituye a GEMA (tachado)", selected: true, highlighted: false },
  { id: "sh-135", date: "2026-12-28", dateEs: "28/12/2026", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "VAC-MAR / VAC-GEM", selected: true, highlighted: false },
  { id: "sh-136", date: "2026-12-29", dateEs: "29/12/2026", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "VAC-MAR / VAC-GEM", selected: true, highlighted: false },
  { id: "sh-137", date: "2026-12-29", dateEs: "29/12/2026", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "VAC-MAR / VAC-GEM", selected: true, highlighted: false },
  { id: "sh-138", date: "2026-12-29", dateEs: "29/12/2026", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "VAC-MAR / VAC-GEM", selected: true, highlighted: false },
  { id: "sh-139", date: "2026-12-30", dateEs: "30/12/2026", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "VAC-MAR / VAC-GEM", selected: true, highlighted: false },
  { id: "sh-140", date: "2026-12-30", dateEs: "30/12/2026", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "VAC-MAR / VAC-GEM", selected: true, highlighted: false },
  { id: "sh-141", date: "2026-12-30", dateEs: "30/12/2026", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "VAC-MAR / VAC-GEM", selected: true, highlighted: false },
  { id: "sh-142", date: "2026-12-31", dateEs: "31/12/2026", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "Nochevieja / VAC-MAR / VAC-GEM", selected: true, highlighted: false },
  { id: "sh-143", date: "2026-12-31", dateEs: "31/12/2026", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "Nochevieja / VAC-MAR / VAC-GEM", selected: true, highlighted: false },
  { id: "sh-144", date: "2026-12-31", dateEs: "31/12/2026", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "20:00", ownerLabel: "BETTY", notes: "Horario especial 14:30-20:00", selected: true, highlighted: false },
  { id: "sh-145", date: "2027-01-01", dateEs: "01/01/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "08:00", endTime: "14:30", ownerLabel: "ADYNA", notes: "Horario especial 08:00-14:30", selected: true, highlighted: false },
  { id: "sh-146", date: "2027-01-01", dateEs: "01/01/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "08:00", endTime: "14:30", ownerLabel: "ROCIO", notes: "Horario especial 08:00-14:30", selected: true, highlighted: false },
  { id: "sh-147", date: "2027-01-01", dateEs: "01/01/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "21:00", ownerLabel: "BETTY", notes: "Horario especial 14:30-21:00", selected: true, highlighted: false },
  { id: "sh-148", date: "2027-01-02", dateEs: "02/01/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "VAC-MAR / VAC-GEM", selected: true, highlighted: false },
  { id: "sh-149", date: "2027-01-02", dateEs: "02/01/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARTA", notes: "Sustituye a MARIA (tachado)", selected: true, highlighted: false },
  { id: "sh-150", date: "2027-01-02", dateEs: "02/01/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: "VAC-MAR / VAC-GEM", selected: true, highlighted: false },
  { id: "sh-151", date: "2027-01-02", dateEs: "02/01/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARTA", notes: "Sustituye a GEMA (tachado)", selected: true, highlighted: false },
  { id: "sh-152", date: "2027-01-03", dateEs: "03/01/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "VAC-MAR / VAC-GEM", selected: true, highlighted: false },
  { id: "sh-153", date: "2027-01-03", dateEs: "03/01/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "08:00", endTime: "14:00", ownerLabel: "MARTA", notes: "Sustituye a MARIA (tachado)", selected: true, highlighted: false },
  { id: "sh-154", date: "2027-01-03", dateEs: "03/01/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: "VAC-MAR / VAC-GEM", selected: true, highlighted: false },
  { id: "sh-155", date: "2027-01-03", dateEs: "03/01/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "15:00", endTime: "19:00", ownerLabel: "MARTA", notes: "Sustituye a GEMA (tachado)", selected: true, highlighted: false },
  { id: "sh-156", date: "2027-01-04", dateEs: "04/01/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-157", date: "2027-01-04", dateEs: "04/01/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-158", date: "2027-01-04", dateEs: "04/01/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-159", date: "2027-01-04", dateEs: "04/01/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-160", date: "2027-01-05", dateEs: "05/01/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-161", date: "2027-01-05", dateEs: "05/01/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-162", date: "2027-01-05", dateEs: "05/01/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "20:00", ownerLabel: "ADYNA", notes: "Horario especial 14:30-20:00", selected: true, highlighted: false },
  { id: "sh-163", date: "2027-01-05", dateEs: "05/01/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "20:00", ownerLabel: "ROCIO", notes: "Horario especial 14:30-20:00", selected: true, highlighted: false },
  { id: "sh-164", date: "2027-01-06", dateEs: "06/01/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "08:00", endTime: "14:30", ownerLabel: "GEMA", notes: "Horario especial 08:00-14:30", selected: true, highlighted: false },
  { id: "sh-165", date: "2027-01-06", dateEs: "06/01/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "08:00", endTime: "14:30", ownerLabel: "MARIA", notes: "Horario especial 08:00-14:30", selected: true, highlighted: false },
  { id: "sh-166", date: "2027-01-06", dateEs: "06/01/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "21:00", ownerLabel: "ADYNA", notes: "Horario especial 14:30-21:00", selected: true, highlighted: false },
  { id: "sh-167", date: "2027-01-06", dateEs: "06/01/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "21:00", ownerLabel: "ROCIO", notes: "Horario especial 14:30-21:00", selected: true, highlighted: false },
  { id: "sh-168", date: "2027-01-07", dateEs: "07/01/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-169", date: "2027-01-07", dateEs: "07/01/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-170", date: "2027-01-07", dateEs: "07/01/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-171", date: "2027-01-07", dateEs: "07/01/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-172", date: "2027-01-08", dateEs: "08/01/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-173", date: "2027-01-08", dateEs: "08/01/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "Tachado a mano en última hoja (IMG-20261127-WA0050)", selected: true, highlighted: false },
  { id: "sh-174", date: "2027-01-08", dateEs: "08/01/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-175", date: "2027-01-08", dateEs: "08/01/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-176", date: "2027-01-09", dateEs: "09/01/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-177", date: "2027-01-09", dateEs: "09/01/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-178", date: "2027-01-09", dateEs: "09/01/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-179", date: "2027-01-09", dateEs: "09/01/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-180", date: "2027-01-10", dateEs: "10/01/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-181", date: "2027-01-10", dateEs: "10/01/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-182", date: "2027-01-10", dateEs: "10/01/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-183", date: "2027-01-10", dateEs: "10/01/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-184", date: "2027-01-11", dateEs: "11/01/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-185", date: "2027-01-11", dateEs: "11/01/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-186", date: "2027-01-11", dateEs: "11/01/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-187", date: "2027-01-11", dateEs: "11/01/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-188", date: "2027-01-12", dateEs: "12/01/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-189", date: "2027-01-12", dateEs: "12/01/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-190", date: "2027-01-12", dateEs: "12/01/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-191", date: "2027-01-12", dateEs: "12/01/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-192", date: "2027-01-13", dateEs: "13/01/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-193", date: "2027-01-13", dateEs: "13/01/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-194", date: "2027-01-13", dateEs: "13/01/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-195", date: "2027-01-13", dateEs: "13/01/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-196", date: "2027-01-14", dateEs: "14/01/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-197", date: "2027-01-14", dateEs: "14/01/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-198", date: "2027-01-14", dateEs: "14/01/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-199", date: "2027-01-14", dateEs: "14/01/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-200", date: "2027-01-15", dateEs: "15/01/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-201", date: "2027-01-15", dateEs: "15/01/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-202", date: "2027-01-15", dateEs: "15/01/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-203", date: "2027-01-15", dateEs: "15/01/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-204", date: "2027-01-16", dateEs: "16/01/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-205", date: "2027-01-16", dateEs: "16/01/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-206", date: "2027-01-16", dateEs: "16/01/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-207", date: "2027-01-16", dateEs: "16/01/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-208", date: "2027-01-17", dateEs: "17/01/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-209", date: "2027-01-17", dateEs: "17/01/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-210", date: "2027-01-17", dateEs: "17/01/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-211", date: "2027-01-17", dateEs: "17/01/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-212", date: "2027-01-18", dateEs: "18/01/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-213", date: "2027-01-18", dateEs: "18/01/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-214", date: "2027-01-18", dateEs: "18/01/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-215", date: "2027-01-18", dateEs: "18/01/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-216", date: "2027-01-19", dateEs: "19/01/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-217", date: "2027-01-19", dateEs: "19/01/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-218", date: "2027-01-19", dateEs: "19/01/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-219", date: "2027-01-19", dateEs: "19/01/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-220", date: "2027-01-20", dateEs: "20/01/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-221", date: "2027-01-20", dateEs: "20/01/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-222", date: "2027-01-20", dateEs: "20/01/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-223", date: "2027-01-20", dateEs: "20/01/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-224", date: "2027-01-21", dateEs: "21/01/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-225", date: "2027-01-21", dateEs: "21/01/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-226", date: "2027-01-21", dateEs: "21/01/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-227", date: "2027-01-21", dateEs: "21/01/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-228", date: "2027-01-22", dateEs: "22/01/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-229", date: "2027-01-22", dateEs: "22/01/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-230", date: "2027-01-22", dateEs: "22/01/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-231", date: "2027-01-22", dateEs: "22/01/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-232", date: "2027-01-25", dateEs: "25/01/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-233", date: "2027-01-25", dateEs: "25/01/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-234", date: "2027-01-25", dateEs: "25/01/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-235", date: "2027-01-25", dateEs: "25/01/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-236", date: "2027-01-26", dateEs: "26/01/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-237", date: "2027-01-26", dateEs: "26/01/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-238", date: "2027-01-26", dateEs: "26/01/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-239", date: "2027-01-26", dateEs: "26/01/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-240", date: "2027-01-27", dateEs: "27/01/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-241", date: "2027-01-27", dateEs: "27/01/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-242", date: "2027-01-27", dateEs: "27/01/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-243", date: "2027-01-27", dateEs: "27/01/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-244", date: "2027-01-28", dateEs: "28/01/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-245", date: "2027-01-28", dateEs: "28/01/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-246", date: "2027-01-28", dateEs: "28/01/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-247", date: "2027-01-28", dateEs: "28/01/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-248", date: "2027-01-29", dateEs: "29/01/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-249", date: "2027-01-29", dateEs: "29/01/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-250", date: "2027-01-29", dateEs: "29/01/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-251", date: "2027-01-29", dateEs: "29/01/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-252", date: "2027-02-01", dateEs: "01/02/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "VAC BET", selected: true, highlighted: false },
  { id: "sh-253", date: "2027-02-01", dateEs: "01/02/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "VAC BET", selected: true, highlighted: false },
  { id: "sh-254", date: "2027-02-01", dateEs: "01/02/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "VAC BET", selected: true, highlighted: false },
  { id: "sh-255", date: "2027-02-01", dateEs: "01/02/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "VAC BET", selected: true, highlighted: false },
  { id: "sh-256", date: "2027-02-02", dateEs: "02/02/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "VAC BET · Sustitución en hoja", selected: true, highlighted: false },
  { id: "sh-257", date: "2027-02-02", dateEs: "02/02/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "VAC BET · Sustitución en hoja", selected: true, highlighted: false },
  { id: "sh-258", date: "2027-02-02", dateEs: "02/02/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "VAC BET · Sustitución en hoja", selected: true, highlighted: false },
  { id: "sh-259", date: "2027-02-02", dateEs: "02/02/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "VAC BET · Sustitución en hoja", selected: true, highlighted: false },
  { id: "sh-260", date: "2027-02-03", dateEs: "03/02/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "VAC BET · Sustitución en hoja", selected: true, highlighted: false },
  { id: "sh-261", date: "2027-02-03", dateEs: "03/02/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "VAC BET · Sustitución en hoja", selected: true, highlighted: false },
  { id: "sh-262", date: "2027-02-03", dateEs: "03/02/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "VAC BET · Sustitución en hoja", selected: true, highlighted: false },
  { id: "sh-263", date: "2027-02-03", dateEs: "03/02/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "VAC BET · Sustitución en hoja", selected: true, highlighted: false },
  { id: "sh-264", date: "2027-02-04", dateEs: "04/02/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "VAC BET · Sustitución en hoja", selected: true, highlighted: false },
  { id: "sh-265", date: "2027-02-04", dateEs: "04/02/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "VAC BET · Sustitución en hoja", selected: true, highlighted: false },
  { id: "sh-266", date: "2027-02-04", dateEs: "04/02/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "VAC BET · Sustitución en hoja", selected: true, highlighted: false },
  { id: "sh-267", date: "2027-02-04", dateEs: "04/02/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "VAC BET · Sustitución en hoja", selected: true, highlighted: false },
  { id: "sh-268", date: "2027-02-05", dateEs: "05/02/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "VAC BET · Sustitución en hoja", selected: true, highlighted: false },
  { id: "sh-269", date: "2027-02-05", dateEs: "05/02/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "VAC BET · Sustitución en hoja", selected: true, highlighted: false },
  { id: "sh-270", date: "2027-02-05", dateEs: "05/02/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "VAC BET · Sustitución en hoja", selected: true, highlighted: false },
  { id: "sh-271", date: "2027-02-05", dateEs: "05/02/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "VAC BET · Sustitución en hoja", selected: true, highlighted: false },
  { id: "sh-272", date: "2027-02-08", dateEs: "08/02/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-273", date: "2027-02-08", dateEs: "08/02/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-274", date: "2027-02-08", dateEs: "08/02/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-275", date: "2027-02-08", dateEs: "08/02/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-276", date: "2027-02-09", dateEs: "09/02/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-277", date: "2027-02-09", dateEs: "09/02/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-278", date: "2027-02-09", dateEs: "09/02/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-279", date: "2027-02-09", dateEs: "09/02/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-280", date: "2027-02-10", dateEs: "10/02/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-281", date: "2027-02-10", dateEs: "10/02/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-282", date: "2027-02-10", dateEs: "10/02/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-283", date: "2027-02-10", dateEs: "10/02/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-284", date: "2027-02-11", dateEs: "11/02/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-285", date: "2027-02-11", dateEs: "11/02/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-286", date: "2027-02-11", dateEs: "11/02/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-287", date: "2027-02-11", dateEs: "11/02/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-288", date: "2027-02-12", dateEs: "12/02/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-289", date: "2027-02-12", dateEs: "12/02/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-290", date: "2027-02-12", dateEs: "12/02/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-291", date: "2027-02-12", dateEs: "12/02/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-292", date: "2027-02-15", dateEs: "15/02/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-293", date: "2027-02-15", dateEs: "15/02/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-294", date: "2027-02-15", dateEs: "15/02/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-295", date: "2027-02-15", dateEs: "15/02/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-296", date: "2027-02-16", dateEs: "16/02/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-297", date: "2027-02-16", dateEs: "16/02/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-298", date: "2027-02-16", dateEs: "16/02/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-299", date: "2027-02-16", dateEs: "16/02/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-300", date: "2027-02-17", dateEs: "17/02/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-301", date: "2027-02-17", dateEs: "17/02/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-302", date: "2027-02-17", dateEs: "17/02/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-303", date: "2027-02-17", dateEs: "17/02/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-304", date: "2027-02-18", dateEs: "18/02/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-305", date: "2027-02-18", dateEs: "18/02/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-306", date: "2027-02-18", dateEs: "18/02/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-307", date: "2027-02-18", dateEs: "18/02/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-308", date: "2027-02-19", dateEs: "19/02/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-309", date: "2027-02-19", dateEs: "19/02/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-310", date: "2027-02-19", dateEs: "19/02/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-311", date: "2027-02-19", dateEs: "19/02/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-312", date: "2027-02-22", dateEs: "22/02/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-313", date: "2027-02-22", dateEs: "22/02/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-314", date: "2027-02-22", dateEs: "22/02/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-315", date: "2027-02-22", dateEs: "22/02/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-316", date: "2027-02-23", dateEs: "23/02/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-317", date: "2027-02-23", dateEs: "23/02/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-318", date: "2027-02-23", dateEs: "23/02/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-319", date: "2027-02-23", dateEs: "23/02/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-320", date: "2027-02-24", dateEs: "24/02/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-321", date: "2027-02-24", dateEs: "24/02/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-322", date: "2027-02-24", dateEs: "24/02/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-323", date: "2027-02-24", dateEs: "24/02/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-324", date: "2027-02-25", dateEs: "25/02/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-325", date: "2027-02-25", dateEs: "25/02/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-326", date: "2027-02-25", dateEs: "25/02/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-327", date: "2027-02-25", dateEs: "25/02/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-328", date: "2027-02-26", dateEs: "26/02/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-329", date: "2027-02-26", dateEs: "26/02/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-330", date: "2027-02-26", dateEs: "26/02/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-331", date: "2027-02-26", dateEs: "26/02/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-332", date: "2027-03-01", dateEs: "01/03/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-333", date: "2027-03-01", dateEs: "01/03/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-334", date: "2027-03-01", dateEs: "01/03/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-335", date: "2027-03-01", dateEs: "01/03/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-336", date: "2027-03-02", dateEs: "02/03/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-337", date: "2027-03-02", dateEs: "02/03/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-338", date: "2027-03-02", dateEs: "02/03/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-339", date: "2027-03-02", dateEs: "02/03/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-340", date: "2027-03-03", dateEs: "03/03/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-341", date: "2027-03-03", dateEs: "03/03/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-342", date: "2027-03-03", dateEs: "03/03/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-343", date: "2027-03-03", dateEs: "03/03/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-344", date: "2027-03-04", dateEs: "04/03/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-345", date: "2027-03-04", dateEs: "04/03/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-346", date: "2027-03-04", dateEs: "04/03/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-347", date: "2027-03-04", dateEs: "04/03/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-348", date: "2027-03-05", dateEs: "05/03/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-349", date: "2027-03-05", dateEs: "05/03/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-350", date: "2027-03-05", dateEs: "05/03/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-351", date: "2027-03-05", dateEs: "05/03/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-352", date: "2027-03-08", dateEs: "08/03/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-353", date: "2027-03-08", dateEs: "08/03/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-354", date: "2027-03-08", dateEs: "08/03/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-355", date: "2027-03-08", dateEs: "08/03/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-356", date: "2027-03-09", dateEs: "09/03/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-357", date: "2027-03-09", dateEs: "09/03/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-358", date: "2027-03-09", dateEs: "09/03/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-359", date: "2027-03-09", dateEs: "09/03/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-360", date: "2027-03-10", dateEs: "10/03/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-361", date: "2027-03-10", dateEs: "10/03/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-362", date: "2027-03-10", dateEs: "10/03/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-363", date: "2027-03-10", dateEs: "10/03/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-364", date: "2027-03-11", dateEs: "11/03/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-365", date: "2027-03-11", dateEs: "11/03/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-366", date: "2027-03-11", dateEs: "11/03/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-367", date: "2027-03-11", dateEs: "11/03/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-368", date: "2027-03-12", dateEs: "12/03/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-369", date: "2027-03-12", dateEs: "12/03/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-370", date: "2027-03-12", dateEs: "12/03/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-371", date: "2027-03-12", dateEs: "12/03/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-372", date: "2027-03-15", dateEs: "15/03/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-373", date: "2027-03-15", dateEs: "15/03/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-374", date: "2027-03-15", dateEs: "15/03/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-375", date: "2027-03-15", dateEs: "15/03/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-376", date: "2027-03-16", dateEs: "16/03/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-377", date: "2027-03-16", dateEs: "16/03/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-378", date: "2027-03-16", dateEs: "16/03/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-379", date: "2027-03-16", dateEs: "16/03/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-380", date: "2027-03-17", dateEs: "17/03/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-381", date: "2027-03-17", dateEs: "17/03/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-382", date: "2027-03-17", dateEs: "17/03/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-383", date: "2027-03-17", dateEs: "17/03/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-384", date: "2027-03-18", dateEs: "18/03/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-385", date: "2027-03-18", dateEs: "18/03/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-386", date: "2027-03-18", dateEs: "18/03/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-387", date: "2027-03-18", dateEs: "18/03/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-388", date: "2027-03-19", dateEs: "19/03/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-389", date: "2027-03-19", dateEs: "19/03/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-390", date: "2027-03-19", dateEs: "19/03/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-391", date: "2027-03-19", dateEs: "19/03/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-392", date: "2027-03-22", dateEs: "22/03/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-393", date: "2027-03-22", dateEs: "22/03/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-394", date: "2027-03-22", dateEs: "22/03/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-395", date: "2027-03-22", dateEs: "22/03/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-396", date: "2027-03-23", dateEs: "23/03/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-397", date: "2027-03-23", dateEs: "23/03/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-398", date: "2027-03-23", dateEs: "23/03/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-399", date: "2027-03-23", dateEs: "23/03/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-400", date: "2027-03-24", dateEs: "24/03/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-401", date: "2027-03-24", dateEs: "24/03/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-402", date: "2027-03-24", dateEs: "24/03/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-403", date: "2027-03-24", dateEs: "24/03/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-404", date: "2027-03-25", dateEs: "25/03/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-405", date: "2027-03-25", dateEs: "25/03/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-406", date: "2027-03-25", dateEs: "25/03/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-407", date: "2027-03-25", dateEs: "25/03/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-408", date: "2027-03-26", dateEs: "26/03/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-409", date: "2027-03-26", dateEs: "26/03/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-410", date: "2027-03-26", dateEs: "26/03/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-411", date: "2027-03-26", dateEs: "26/03/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-412", date: "2027-03-29", dateEs: "29/03/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-413", date: "2027-03-29", dateEs: "29/03/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-414", date: "2027-03-29", dateEs: "29/03/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-415", date: "2027-03-29", dateEs: "29/03/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "S.SANTA", selected: true, highlighted: false },
  { id: "sh-416", date: "2027-03-30", dateEs: "30/03/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-417", date: "2027-03-30", dateEs: "30/03/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-418", date: "2027-03-30", dateEs: "30/03/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-419", date: "2027-03-30", dateEs: "30/03/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-420", date: "2027-03-31", dateEs: "31/03/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-421", date: "2027-03-31", dateEs: "31/03/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-422", date: "2027-03-31", dateEs: "31/03/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-423", date: "2027-03-31", dateEs: "31/03/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-424", date: "2027-04-01", dateEs: "01/04/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-425", date: "2027-04-01", dateEs: "01/04/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-426", date: "2027-04-01", dateEs: "01/04/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-427", date: "2027-04-01", dateEs: "01/04/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-428", date: "2027-04-02", dateEs: "02/04/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-429", date: "2027-04-02", dateEs: "02/04/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-430", date: "2027-04-02", dateEs: "02/04/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-431", date: "2027-04-02", dateEs: "02/04/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-432", date: "2027-04-05", dateEs: "05/04/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-433", date: "2027-04-05", dateEs: "05/04/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-434", date: "2027-04-05", dateEs: "05/04/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-435", date: "2027-04-05", dateEs: "05/04/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-436", date: "2027-04-06", dateEs: "06/04/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-437", date: "2027-04-06", dateEs: "06/04/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-438", date: "2027-04-06", dateEs: "06/04/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-439", date: "2027-04-06", dateEs: "06/04/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-440", date: "2027-04-07", dateEs: "07/04/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-441", date: "2027-04-07", dateEs: "07/04/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-442", date: "2027-04-07", dateEs: "07/04/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-443", date: "2027-04-07", dateEs: "07/04/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-444", date: "2027-04-08", dateEs: "08/04/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-445", date: "2027-04-08", dateEs: "08/04/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-446", date: "2027-04-08", dateEs: "08/04/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-447", date: "2027-04-08", dateEs: "08/04/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-448", date: "2027-04-09", dateEs: "09/04/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-449", date: "2027-04-09", dateEs: "09/04/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-450", date: "2027-04-09", dateEs: "09/04/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-451", date: "2027-04-09", dateEs: "09/04/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-452", date: "2027-04-12", dateEs: "12/04/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-453", date: "2027-04-12", dateEs: "12/04/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-454", date: "2027-04-12", dateEs: "12/04/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-455", date: "2027-04-12", dateEs: "12/04/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-456", date: "2027-04-13", dateEs: "13/04/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-457", date: "2027-04-13", dateEs: "13/04/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-458", date: "2027-04-13", dateEs: "13/04/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-459", date: "2027-04-13", dateEs: "13/04/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-460", date: "2027-04-14", dateEs: "14/04/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-461", date: "2027-04-14", dateEs: "14/04/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-462", date: "2027-04-14", dateEs: "14/04/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-463", date: "2027-04-14", dateEs: "14/04/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-464", date: "2027-04-15", dateEs: "15/04/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-465", date: "2027-04-15", dateEs: "15/04/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-466", date: "2027-04-15", dateEs: "15/04/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-467", date: "2027-04-15", dateEs: "15/04/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-468", date: "2027-04-16", dateEs: "16/04/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-469", date: "2027-04-16", dateEs: "16/04/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-470", date: "2027-04-16", dateEs: "16/04/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-471", date: "2027-04-16", dateEs: "16/04/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-472", date: "2027-04-19", dateEs: "19/04/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-473", date: "2027-04-19", dateEs: "19/04/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-474", date: "2027-04-19", dateEs: "19/04/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-475", date: "2027-04-19", dateEs: "19/04/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-476", date: "2027-04-20", dateEs: "20/04/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-477", date: "2027-04-20", dateEs: "20/04/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-478", date: "2027-04-20", dateEs: "20/04/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-479", date: "2027-04-20", dateEs: "20/04/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-480", date: "2027-04-21", dateEs: "21/04/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-481", date: "2027-04-21", dateEs: "21/04/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-482", date: "2027-04-21", dateEs: "21/04/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-483", date: "2027-04-21", dateEs: "21/04/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-484", date: "2027-04-22", dateEs: "22/04/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-485", date: "2027-04-22", dateEs: "22/04/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-486", date: "2027-04-22", dateEs: "22/04/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-487", date: "2027-04-22", dateEs: "22/04/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-488", date: "2027-04-23", dateEs: "23/04/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-489", date: "2027-04-23", dateEs: "23/04/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-490", date: "2027-04-23", dateEs: "23/04/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-491", date: "2027-04-23", dateEs: "23/04/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-492", date: "2027-04-26", dateEs: "26/04/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-493", date: "2027-04-26", dateEs: "26/04/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-494", date: "2027-04-26", dateEs: "26/04/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-495", date: "2027-04-26", dateEs: "26/04/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-496", date: "2027-04-27", dateEs: "27/04/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-497", date: "2027-04-27", dateEs: "27/04/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-498", date: "2027-04-27", dateEs: "27/04/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-499", date: "2027-04-27", dateEs: "27/04/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-500", date: "2027-04-28", dateEs: "28/04/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-501", date: "2027-04-28", dateEs: "28/04/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-502", date: "2027-04-28", dateEs: "28/04/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-503", date: "2027-04-28", dateEs: "28/04/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-504", date: "2027-04-29", dateEs: "29/04/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-505", date: "2027-04-29", dateEs: "29/04/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-506", date: "2027-04-29", dateEs: "29/04/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-507", date: "2027-04-29", dateEs: "29/04/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-508", date: "2027-04-30", dateEs: "30/04/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-509", date: "2027-04-30", dateEs: "30/04/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-510", date: "2027-04-30", dateEs: "30/04/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-511", date: "2027-04-30", dateEs: "30/04/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-512", date: "2027-05-03", dateEs: "03/05/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-513", date: "2027-05-03", dateEs: "03/05/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-514", date: "2027-05-03", dateEs: "03/05/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-515", date: "2027-05-03", dateEs: "03/05/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-516", date: "2027-05-04", dateEs: "04/05/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-517", date: "2027-05-04", dateEs: "04/05/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-518", date: "2027-05-04", dateEs: "04/05/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-519", date: "2027-05-04", dateEs: "04/05/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-520", date: "2027-05-05", dateEs: "05/05/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-521", date: "2027-05-05", dateEs: "05/05/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-522", date: "2027-05-05", dateEs: "05/05/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-523", date: "2027-05-05", dateEs: "05/05/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-524", date: "2027-05-06", dateEs: "06/05/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-525", date: "2027-05-06", dateEs: "06/05/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-526", date: "2027-05-06", dateEs: "06/05/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-527", date: "2027-05-06", dateEs: "06/05/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-528", date: "2027-05-07", dateEs: "07/05/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-529", date: "2027-05-07", dateEs: "07/05/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-530", date: "2027-05-07", dateEs: "07/05/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-531", date: "2027-05-07", dateEs: "07/05/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-532", date: "2027-05-10", dateEs: "10/05/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-533", date: "2027-05-10", dateEs: "10/05/2027", dayName: "Lunes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-534", date: "2027-05-10", dateEs: "10/05/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-535", date: "2027-05-10", dateEs: "10/05/2027", dayName: "Lunes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-536", date: "2027-05-11", dateEs: "11/05/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-537", date: "2027-05-11", dateEs: "11/05/2027", dayName: "Martes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-538", date: "2027-05-11", dateEs: "11/05/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-539", date: "2027-05-11", dateEs: "11/05/2027", dayName: "Martes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-540", date: "2027-05-12", dateEs: "12/05/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-541", date: "2027-05-12", dateEs: "12/05/2027", dayName: "Miércoles", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-542", date: "2027-05-12", dateEs: "12/05/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-543", date: "2027-05-12", dateEs: "12/05/2027", dayName: "Miércoles", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-544", date: "2027-05-13", dateEs: "13/05/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-545", date: "2027-05-13", dateEs: "13/05/2027", dayName: "Jueves", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-546", date: "2027-05-13", dateEs: "13/05/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-547", date: "2027-05-13", dateEs: "13/05/2027", dayName: "Jueves", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-548", date: "2027-05-14", dateEs: "14/05/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-549", date: "2027-05-14", dateEs: "14/05/2027", dayName: "Viernes", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-550", date: "2027-05-14", dateEs: "14/05/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-551", date: "2027-05-14", dateEs: "14/05/2027", dayName: "Viernes", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-552", date: "2027-01-23", dateEs: "23/01/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-553", date: "2027-01-23", dateEs: "23/01/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-554", date: "2027-01-23", dateEs: "23/01/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-555", date: "2027-01-23", dateEs: "23/01/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-556", date: "2027-01-24", dateEs: "24/01/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-557", date: "2027-01-24", dateEs: "24/01/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-558", date: "2027-01-24", dateEs: "24/01/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-559", date: "2027-01-24", dateEs: "24/01/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-560", date: "2027-01-30", dateEs: "30/01/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-561", date: "2027-01-30", dateEs: "30/01/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-562", date: "2027-01-30", dateEs: "30/01/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-563", date: "2027-01-30", dateEs: "30/01/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-564", date: "2027-01-31", dateEs: "31/01/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-565", date: "2027-01-31", dateEs: "31/01/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-566", date: "2027-01-31", dateEs: "31/01/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-567", date: "2027-01-31", dateEs: "31/01/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-568", date: "2027-02-06", dateEs: "06/02/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "VAC BET", selected: true, highlighted: false },
  { id: "sh-569", date: "2027-02-06", dateEs: "06/02/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "VAC BET", selected: true, highlighted: false },
  { id: "sh-570", date: "2027-02-06", dateEs: "06/02/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "VAC BET", selected: true, highlighted: false },
  { id: "sh-571", date: "2027-02-06", dateEs: "06/02/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "VAC BET", selected: true, highlighted: false },
  { id: "sh-572", date: "2027-02-07", dateEs: "07/02/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "VAC BET", selected: true, highlighted: false },
  { id: "sh-573", date: "2027-02-07", dateEs: "07/02/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO PARTIDO (MAÑANA)", startTime: "08:00", endTime: "14:00", ownerLabel: "ADYNA", notes: "VAC BET · Turno partido 08:00-14:00 / 15:00-19:00", selected: true, highlighted: false },
  { id: "sh-574", date: "2027-02-07", dateEs: "07/02/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO PARTIDO (TARDE)", startTime: "15:00", endTime: "19:00", ownerLabel: "ADYNA", notes: "VAC BET · Turno partido 08:00-14:00 / 15:00-19:00", selected: true, highlighted: false },
  { id: "sh-575", date: "2027-02-07", dateEs: "07/02/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "VAC BET", selected: true, highlighted: false },
  { id: "sh-576", date: "2027-02-13", dateEs: "13/02/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-577", date: "2027-02-13", dateEs: "13/02/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-578", date: "2027-02-13", dateEs: "13/02/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-579", date: "2027-02-13", dateEs: "13/02/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-580", date: "2027-02-14", dateEs: "14/02/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-581", date: "2027-02-14", dateEs: "14/02/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-582", date: "2027-02-14", dateEs: "14/02/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-583", date: "2027-02-14", dateEs: "14/02/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "VAC ELEM", selected: true, highlighted: false },
  { id: "sh-584", date: "2027-02-20", dateEs: "20/02/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-585", date: "2027-02-20", dateEs: "20/02/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-586", date: "2027-02-20", dateEs: "20/02/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-587", date: "2027-02-20", dateEs: "20/02/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-588", date: "2027-02-21", dateEs: "21/02/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-589", date: "2027-02-21", dateEs: "21/02/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-590", date: "2027-02-21", dateEs: "21/02/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-591", date: "2027-02-21", dateEs: "21/02/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "VAC AD", selected: true, highlighted: false },
  { id: "sh-592", date: "2027-02-27", dateEs: "27/02/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-593", date: "2027-02-27", dateEs: "27/02/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-594", date: "2027-02-27", dateEs: "27/02/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-595", date: "2027-02-27", dateEs: "27/02/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-596", date: "2027-02-28", dateEs: "28/02/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-597", date: "2027-02-28", dateEs: "28/02/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO PARTIDO (MAÑANA)", startTime: "08:00", endTime: "14:00", ownerLabel: "ADYNA", notes: "VAC GEM · Turno partido 08:00-14:00 / 15:00-19:00", selected: true, highlighted: false },
  { id: "sh-598", date: "2027-02-28", dateEs: "28/02/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO PARTIDO (TARDE)", startTime: "15:00", endTime: "19:00", ownerLabel: "ADYNA", notes: "VAC GEM · Turno partido 08:00-14:00 / 15:00-19:00", selected: true, highlighted: false },
  { id: "sh-599", date: "2027-02-28", dateEs: "28/02/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "VAC GEM", selected: true, highlighted: false },
  { id: "sh-600", date: "2027-03-06", dateEs: "06/03/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-601", date: "2027-03-06", dateEs: "06/03/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-602", date: "2027-03-06", dateEs: "06/03/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-603", date: "2027-03-06", dateEs: "06/03/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-604", date: "2027-03-07", dateEs: "07/03/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-605", date: "2027-03-07", dateEs: "07/03/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-606", date: "2027-03-07", dateEs: "07/03/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-607", date: "2027-03-07", dateEs: "07/03/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: "VAC MAR", selected: true, highlighted: false },
  { id: "sh-608", date: "2027-03-13", dateEs: "13/03/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-609", date: "2027-03-13", dateEs: "13/03/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-610", date: "2027-03-13", dateEs: "13/03/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-611", date: "2027-03-13", dateEs: "13/03/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-612", date: "2027-03-14", dateEs: "14/03/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-613", date: "2027-03-14", dateEs: "14/03/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-614", date: "2027-03-14", dateEs: "14/03/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-615", date: "2027-03-14", dateEs: "14/03/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: "VAC ROC", selected: true, highlighted: false },
  { id: "sh-616", date: "2027-03-20", dateEs: "20/03/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-617", date: "2027-03-20", dateEs: "20/03/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-618", date: "2027-03-20", dateEs: "20/03/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-619", date: "2027-03-20", dateEs: "20/03/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-620", date: "2027-03-21", dateEs: "21/03/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-621", date: "2027-03-21", dateEs: "21/03/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-622", date: "2027-03-21", dateEs: "21/03/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-623", date: "2027-03-21", dateEs: "21/03/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-624", date: "2027-03-27", dateEs: "27/03/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-625", date: "2027-03-27", dateEs: "27/03/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-626", date: "2027-03-27", dateEs: "27/03/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-627", date: "2027-03-27", dateEs: "27/03/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-628", date: "2027-03-28", dateEs: "28/03/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-629", date: "2027-03-28", dateEs: "28/03/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-630", date: "2027-03-28", dateEs: "28/03/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-631", date: "2027-03-28", dateEs: "28/03/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-632", date: "2027-04-03", dateEs: "03/04/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-633", date: "2027-04-03", dateEs: "03/04/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-634", date: "2027-04-03", dateEs: "03/04/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-635", date: "2027-04-03", dateEs: "03/04/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-636", date: "2027-04-04", dateEs: "04/04/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-637", date: "2027-04-04", dateEs: "04/04/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-638", date: "2027-04-04", dateEs: "04/04/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-639", date: "2027-04-04", dateEs: "04/04/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-640", date: "2027-04-10", dateEs: "10/04/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-641", date: "2027-04-10", dateEs: "10/04/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-642", date: "2027-04-10", dateEs: "10/04/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-643", date: "2027-04-10", dateEs: "10/04/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-644", date: "2027-04-11", dateEs: "11/04/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-645", date: "2027-04-11", dateEs: "11/04/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-646", date: "2027-04-11", dateEs: "11/04/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-647", date: "2027-04-11", dateEs: "11/04/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-648", date: "2027-04-17", dateEs: "17/04/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-649", date: "2027-04-17", dateEs: "17/04/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-650", date: "2027-04-17", dateEs: "17/04/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-651", date: "2027-04-17", dateEs: "17/04/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-652", date: "2027-04-18", dateEs: "18/04/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-653", date: "2027-04-18", dateEs: "18/04/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-654", date: "2027-04-18", dateEs: "18/04/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-655", date: "2027-04-18", dateEs: "18/04/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-656", date: "2027-04-24", dateEs: "24/04/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-657", date: "2027-04-24", dateEs: "24/04/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-658", date: "2027-04-24", dateEs: "24/04/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-659", date: "2027-04-24", dateEs: "24/04/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-660", date: "2027-04-25", dateEs: "25/04/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-661", date: "2027-04-25", dateEs: "25/04/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-662", date: "2027-04-25", dateEs: "25/04/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-663", date: "2027-04-25", dateEs: "25/04/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-664", date: "2027-05-01", dateEs: "01/05/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "D.TRABAJO", selected: true, highlighted: false },
  { id: "sh-665", date: "2027-05-01", dateEs: "01/05/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "D.TRABAJO", selected: true, highlighted: false },
  { id: "sh-666", date: "2027-05-01", dateEs: "01/05/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "D.TRABAJO", selected: true, highlighted: false },
  { id: "sh-667", date: "2027-05-01", dateEs: "01/05/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "D.TRABAJO", selected: true, highlighted: false },
  { id: "sh-668", date: "2027-05-02", dateEs: "02/05/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "GEMA", notes: "D.TRABAJO", selected: true, highlighted: false },
  { id: "sh-669", date: "2027-05-02", dateEs: "02/05/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: "D.TRABAJO", selected: true, highlighted: false },
  { id: "sh-670", date: "2027-05-02", dateEs: "02/05/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ADYNA", notes: "D.TRABAJO", selected: true, highlighted: false },
  { id: "sh-671", date: "2027-05-02", dateEs: "02/05/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ROCIO", notes: "D.TRABAJO", selected: true, highlighted: false },
  { id: "sh-672", date: "2027-05-08", dateEs: "08/05/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-673", date: "2027-05-08", dateEs: "08/05/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-674", date: "2027-05-08", dateEs: "08/05/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-675", date: "2027-05-08", dateEs: "08/05/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-676", date: "2027-05-09", dateEs: "09/05/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-677", date: "2027-05-09", dateEs: "09/05/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "MARIA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-678", date: "2027-05-09", dateEs: "09/05/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-679", date: "2027-05-09", dateEs: "09/05/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "GEMA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-680", date: "2027-05-15", dateEs: "15/05/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-681", date: "2027-05-15", dateEs: "15/05/2027", dayName: "Sábado", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-682", date: "2027-05-15", dateEs: "15/05/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-683", date: "2027-05-15", dateEs: "15/05/2027", dayName: "Sábado", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-684", date: "2027-05-16", dateEs: "16/05/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ROCIO", notes: undefined, selected: true, highlighted: false },
  { id: "sh-685", date: "2027-05-16", dateEs: "16/05/2027", dayName: "Domingo", kind: "Mañana", shiftUpper: "TURNO MAÑANA", startTime: "06:30", endTime: "14:30", ownerLabel: "ADYNA", notes: undefined, selected: true, highlighted: false },
  { id: "sh-686", date: "2027-05-16", dateEs: "16/05/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "BETTY", notes: undefined, selected: true, highlighted: false },
  { id: "sh-687", date: "2027-05-16", dateEs: "16/05/2027", dayName: "Domingo", kind: "Tarde", shiftUpper: "TURNO TARDE", startTime: "14:30", endTime: "22:30", ownerLabel: "ELENA", notes: undefined, selected: true, highlighted: false }
];

export function buildRealSeedShifts(): RepsolShift[] {
  return REAL_SEED_SHIFTS.map(s => ({ ...s }));
}

export function isOwnShift(shift: RepsolShift, profileLabel: string): boolean {
  const owner = String(shift.ownerLabel || "").trim().toUpperCase();
  const profile = String(profileLabel || "REPSOL").trim().toUpperCase();
  if (!owner) return true;
  return owner === profile || owner === "REPSOL" || owner === "MI TURNO";
}

export function getShiftColorHex(
  shift: RepsolShift,
  profileLabel: string,
  colors: ShiftColorPalette = DEFAULT_SHIFT_COLORS
): string {
  const targetWorker = String(profileLabel || "ADYNA").trim().toUpperCase();
  if (String(shift.ownerLabel || "").trim().toUpperCase() !== targetWorker) {
    return colors.coworker;
  }
  const upper = `${shift.kind} ${shift.shiftUpper}`.toLowerCase();
  if (upper.includes("part")) return colors.party;
  if (upper.includes("tard")) return colors.afternoon;
  return colors.morning;
}

export function buildDailySummaryItems(
  allShifts: RepsolShift[],
  profileLabel: string,
  colors: ShiftColorPalette = DEFAULT_SHIFT_COLORS
): DaySummaryItem[] {
  const targetWorker = String(profileLabel || "ADYNA").trim().toUpperCase();
  const ownShifts = allShifts.filter(
    s => s.selected !== false && !s.struck && s.status !== "baja" && String(s.ownerLabel || "").trim().toUpperCase() === targetWorker
  );
  const grouped = new Map<string, RepsolShift[]>();

  for (const s of ownShifts) {
    const iso = normalizeIsoDate(s.date);
    if (!iso) continue;
    const arr = grouped.get(iso) || [];
    arr.push(s);
    grouped.set(iso, arr);
  }

  const sortedDates = Array.from(grouped.keys()).sort((a, b) => a.localeCompare(b));
  const result: DaySummaryItem[] = [];

  for (const iso of sortedDates) {
    const dayShifts = grouped.get(iso) || [];
    const hasMorning = dayShifts.some(
      d =>
        d.kind === "Mañana" ||
        String(d.shiftUpper || "").toUpperCase().includes("MAÑANA")
    );
    const hasAfternoon = dayShifts.some(
      d =>
        d.kind === "Tarde" ||
        String(d.shiftUpper || "").toUpperCase().includes("TARDE")
    );
    const hasParty = dayShifts.some(
      d =>
        d.kind === "Partido" ||
        String(d.shiftUpper || "").toUpperCase().includes("PARTIDO")
    );

    let badgeType: DayBadgeType = "TURNO MAÑANA";
    let color = colors.morning;

    if (hasParty || (hasMorning && hasAfternoon)) {
      badgeType = "TURNO PARTIDO";
      color = colors.party;
    } else if (hasAfternoon) {
      badgeType = "TURNO TARDE";
      color = colors.afternoon;
    }

    const detail = dayShifts
      .map(
        d =>
          `${(d.shiftUpper || d.kind).toUpperCase()} (${d.startTime}-${d.endTime})`
      )
      .join(" + ");

    result.push({
      date: iso,
      dateEs: formatDateEs(iso),
      dayName: dayShifts[0]?.dayName || getWeekdayNameEs(iso),
      badgeType,
      color,
      detail,
      shifts: dayShifts
    });
  }

  return result;
}

function escapeIcsText(value: string): string {
  return String(value || "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function unescapeIcsText(value: string): string {
  return String(value || "")
    .replace(/\\n/g, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\")
    .trim();
}

export function buildSingleCalendarWithDayBadgesIcs(
  calendarName: string,
  allShifts: RepsolShift[],
  profileLabel: string,
  colors: ShiftColorPalette = DEFAULT_SHIFT_COLORS
): string {
  const dtstamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Cuadrante Repsol PWA//Unified//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
    `X-WR-TIMEZONE:${MADRID_TZ}`,
    "BEGIN:VTIMEZONE",
    `TZID:${MADRID_TZ}`,
    `X-LIC-LOCATION:${MADRID_TZ}`,
    "BEGIN:STANDARD",
    "TZOFFSETFROM:+0200",
    "TZOFFSETTO:+0100",
    "TZNAME:CET",
    "DTSTART:19701025T030000",
    "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
    "END:STANDARD",
    "BEGIN:DAYLIGHT",
    "TZOFFSETFROM:+0100",
    "TZOFFSETTO:+0200",
    "TZNAME:CEST",
    "DTSTART:19700329T020000",
    "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
    "END:DAYLIGHT",
    "END:VTIMEZONE"
  ];

  const activeList = allShifts.filter(s => s.selected !== false);
  activeList.forEach((shift, idx) => {
    const iso = normalizeIsoDate(shift.date);
    if (!iso) return;
    const ymd = iso.replace(/-/g, "");
    const startHms = `${String(shift.startTime || "06:00").replace(":", "")}00`;
    const endHms = `${String(shift.endTime || "14:00").replace(":", "")}00`;
    const title = `${shift.shiftUpper || shift.kind.toUpperCase()} · ${shift.ownerLabel || profileLabel || "REPSOL"}`;
    const descParts = [
      `Turno: ${shift.shiftUpper || shift.kind.toUpperCase()}`,
      `Persona: ${shift.ownerLabel || profileLabel || "REPSOL"}`,
      `Color: ${getShiftColorHex(shift, profileLabel, colors)}`
    ];
    if (shift.dayName) descParts.push(`Día: ${shift.dayName}`);
    if (shift.startTime && shift.endTime) {
      descParts.push(`Horario: ${shift.startTime} - ${shift.endTime}`);
    }
    if (shift.notes) descParts.push(`Obs: ${shift.notes}`);

    lines.push(
      "BEGIN:VEVENT",
      `UID:repsol-shift-${ymd}-${startHms}-${idx + 1}@cuadranterepsol.pwa`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;TZID=${MADRID_TZ}:${ymd}T${startHms}`,
      `DTEND;TZID=${MADRID_TZ}:${ymd}T${endHms}`,
      `SUMMARY:${escapeIcsText(title)}`,
      `DESCRIPTION:${escapeIcsText(descParts.join(" | "))}`,
      "END:VEVENT"
    );
  });

  const summaries = buildDailySummaryItems(activeList, profileLabel, colors);
  summaries.forEach((item, idx) => {
    const ymdStart = item.date.replace(/-/g, "");
    const ymdEnd = addDaysIso(item.date, 1).replace(/-/g, "");
    lines.push(
      "BEGIN:VEVENT",
      `UID:repsol-daybadge-${ymdStart}-${idx + 1}@cuadranterepsol.pwa`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;VALUE=DATE:${ymdStart}`,
      `DTEND;VALUE=DATE:${ymdEnd}`,
      `SUMMARY:${escapeIcsText(item.badgeType)}`,
      `DESCRIPTION:${escapeIcsText(`${item.detail} | Color: ${item.color}`)}`,
      "TRANSP:TRANSPARENT",
      "END:VEVENT"
    );
  });

  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

export function parseIcsToShifts(icsText: string, defaultOwner: string = "TURNO"): RepsolShift[] {
  const unfolded = String(icsText || "").replace(/\r?\n[ \t]/g, "");
  const blocks = unfolded.split(/BEGIN:VEVENT/i).slice(1);
  const parsed: RepsolShift[] = [];

  blocks.forEach((block, index) => {
    const extractProp = (name: string): string => {
      const match = block.match(new RegExp(`^${name}(?:;[^:\r\n]+)?:([^\r\n]*)`, "im"));
      return match ? unescapeIcsText(match[1]) : "";
    };

    const summary = extractProp("SUMMARY");
    const description = extractProp("DESCRIPTION");
    const dtStartMatch = block.match(/^DTSTART(?:;[^:\r\n]+)?:([^\r\n]+)/im);
    const rawStart = dtStartMatch ? dtStartMatch[1].trim() : "";
    const dtEndMatch = block.match(/^DTEND(?:;[^:\r\n]+)?:([^\r\n]+)/im);
    const rawEnd = dtEndMatch ? dtEndMatch[1].trim() : "";

    let isoDate = "";
    let startTime = "06:00";
    let endTime = "14:00";

    const dateOnlyMatch = rawStart.match(/^(\d{4})(\d{2})(\d{2})$/);
    const dateTimeMatch = rawStart.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/);

    if (dateOnlyMatch) {
      isoDate = `${dateOnlyMatch[1]}-${dateOnlyMatch[2]}-${dateOnlyMatch[3]}`;
    } else if (dateTimeMatch) {
      isoDate = `${dateTimeMatch[1]}-${dateTimeMatch[2]}-${dateTimeMatch[3]}`;
      startTime = `${dateTimeMatch[4]}:${dateTimeMatch[5]}`;
    }

    const endTimeMatch = rawEnd.match(/^\d{8}T(\d{2})(\d{2})/);
    if (endTimeMatch) {
      endTime = `${endTimeMatch[1]}:${endTimeMatch[2]}`;
    }

    if (!isoDate) return;

    const shiftUpper = (summary || "TURNO").toUpperCase();
    const kind = normalizeShiftKind(summary, description);

    parsed.push({
      id: `ics-${isoDate}-${index + 1}-${Math.random().toString(36).slice(2, 6)}`,
      date: isoDate,
      dateEs: formatDateEs(isoDate),
      dayName: getWeekdayNameEs(isoDate),
      kind,
      shiftUpper,
      startTime,
      endTime,
      ownerLabel: defaultOwner,
      notes: description || undefined,
      selected: true,
      highlighted: false
    });
  });

  return parsed;
}

export function parseCsvOrJsonToShifts(
  rawText: string,
  fileName: string = "",
  defaultOwner: string = "TURNO"
): RepsolShift[] {
  const trimmed = String(rawText || "").trim();
  if (!trimmed) return [];

  if (fileName.toLowerCase().endsWith(".json") || trimmed.startsWith("[")) {
    const data = JSON.parse(trimmed);
    if (!Array.isArray(data)) return [];
    const results: RepsolShift[] = [];
    data.forEach((row, idx) => {
      const date = normalizeIsoDate(row.date || row.fecha_iso || row.fecha);
      if (!date) return;
      const shiftUpper = String(
        row.shiftUpper || row.turno || row.shift || "TURNO"
      )
        .trim()
        .toUpperCase();
      results.push({
        id: String(row.id || `import-${date}-${idx + 1}`),
        date,
        dateEs: formatDateEs(date),
        dayName: String(row.dayName || row.dia_semana || getWeekdayNameEs(date)),
        kind: normalizeShiftKind(row.kind, shiftUpper),
        shiftUpper,
        startTime: String(row.startTime || row.hora_inicio || "06:00").trim(),
        endTime: String(row.endTime || row.hora_fin || "14:00").trim(),
        ownerLabel: String(row.ownerLabel || row.trabajadora || defaultOwner)
          .trim()
          .toUpperCase(),
        notes: row.notes || row.observaciones || undefined,
        selected: row.selected !== false,
        highlighted: Boolean(row.highlighted)
      });
    });
    return results;
  }

  const lines = trimmed.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) return [];

  const sep = lines[0].includes(";") ? ";" : ",";
  const headers = lines[0].split(sep).map(h => h.trim().toLowerCase());
  const colIndex = (candidates: string[]) =>
    headers.findIndex(h => candidates.some(c => h.includes(c)));

  const iDate = colIndex(["fecha_iso", "fecha", "date"]);
  const iDay = colIndex(["día", "dia", "day"]);
  const iShift = colIndex(["turno", "shift"]);
  const iStart = colIndex(["inicio", "start", "entrada"]);
  const iEnd = colIndex(["fin", "end", "salida"]);
  const iOwner = colIndex(["trabajadora", "persona", "owner", "nombre"]);
  const iNotes = colIndex(["observaciones", "obs", "notas", "notes"]);

  const items: RepsolShift[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(sep).map(c => c.trim().replace(/^"|"$/g, ""));
    const rawDate = iDate >= 0 ? cols[iDate] : cols[0];
    const isoDate = normalizeIsoDate(rawDate);
    if (!isoDate) continue;

    const shiftUpper = String(iShift >= 0 ? cols[iShift] : "TURNO")
      .trim()
      .toUpperCase();
    const ownerLabel = String(iOwner >= 0 && cols[iOwner] ? cols[iOwner] : defaultOwner)
      .trim()
      .toUpperCase();

    items.push({
      id: `csv-${isoDate}-${i}-${Math.random().toString(36).slice(2, 6)}`,
      date: isoDate,
      dateEs: formatDateEs(isoDate),
      dayName: (iDay >= 0 && cols[iDay]) ? cols[iDay] : getWeekdayNameEs(isoDate),
      kind: normalizeShiftKind(shiftUpper, shiftUpper),
      shiftUpper,
      startTime: (iStart >= 0 && cols[iStart]) ? cols[iStart] : "06:00",
      endTime: (iEnd >= 0 && cols[iEnd]) ? cols[iEnd] : "14:00",
      ownerLabel,
      notes: iNotes >= 0 && cols[iNotes] ? cols[iNotes] : undefined,
      selected: true,
      highlighted: false
    });
  }

  return items;
}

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
  showNotes: true
};

export const REPSOL_PRESET_TEMPLATES: Array<{
  id: string;
  name: string;
  html: string;
}> = [
  {
    id: "tpl-recordatorio",
    name: "Recordatorio clásico (14:00h)",
    html:
      "🗓️ <b>Recordatorio de turno</b>\n• <b>Cuándo:</b> {cuando} {fecha_detalle}\n• <b>Turno:</b> {turno}\n• <b>Horario:</b> {inicio} - {fin}"
  },
  {
    id: "tpl-destacado",
    name: "Aviso destacado (20:00h)",
    html:
      "📌 <b>AVISO DE TURNO</b>\n▸ <b>{cuando}</b> {fecha_detalle}\n▸ <b>Turno:</b> <u>{turno}</u> (<i>{inicio} - {fin}</i>)"
  },
  {
    id: "tpl-previo",
    name: "Entrada próxima (30 min antes)",
    html:
      "⚡ <b>{cuando}</b> · <b>{turno}</b> de <code>{inicio}</code> a <code>{fin}</code>"
  },
  {
    id: "tpl-cambio",
    name: "Aviso de turno y horario completo",
    html:
      "🔄 <b>TURNO REPSOL</b>\n• <b>Fecha:</b> {fecha} ({cuando})\n• <b>Turno:</b> <b>{turno}</b>\n• <b>Franja:</b> {inicio} a {fin}"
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

export function buildSampleRepsolShifts(baseIsoDate?: string): RepsolShift[] {
  const anchor = normalizeIsoDate(baseIsoDate || getMadridNow().isoDate) || "2026-12-16";
  const entries: Array<{
    offset: number;
    kind: ShiftKind;
    shiftUpper: string;
    startTime: string;
    endTime: string;
    ownerLabel: string;
    notes?: string;
  }> = [
    {
      offset: 0,
      kind: "Mañana",
      shiftUpper: "TURNO MAÑANA",
      startTime: "06:00",
      endTime: "14:00",
      ownerLabel: "REPSOL",
      notes: "Turno de ejemplo · Hoy"
    },
    {
      offset: 1,
      kind: "Tarde",
      shiftUpper: "TURNO TARDE",
      startTime: "14:00",
      endTime: "22:00",
      ownerLabel: "REPSOL"
    },
    {
      offset: 2,
      kind: "Partido",
      shiftUpper: "TURNO PARTIDO",
      startTime: "08:00",
      endTime: "20:00",
      ownerLabel: "REPSOL",
      notes: "Mañana + Tarde"
    },
    {
      offset: 3,
      kind: "Mañana",
      shiftUpper: "TURNO MAÑANA",
      startTime: "06:00",
      endTime: "14:00",
      ownerLabel: "COMPAÑERA A",
      notes: "Disponible para cambio"
    },
    {
      offset: 5,
      kind: "Tarde",
      shiftUpper: "TURNO TARDE",
      startTime: "14:00",
      endTime: "22:00",
      ownerLabel: "REPSOL"
    }
  ];

  return entries.map((e, idx) => {
    const iso = addDaysIso(anchor, e.offset);
    return {
      id: `sample-repsol-${idx + 1}-${iso}`,
      date: iso,
      dateEs: formatDateEs(iso),
      dayName: getWeekdayNameEs(iso),
      kind: e.kind,
      shiftUpper: e.shiftUpper,
      startTime: e.startTime,
      endTime: e.endTime,
      ownerLabel: e.ownerLabel,
      notes: e.notes,
      selected: true,
      highlighted: false
    };
  });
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
  if (!isOwnShift(shift, profileLabel)) {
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
  const ownShifts = allShifts.filter(
    s => s.selected !== false && isOwnShift(s, profileLabel)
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
      const match = block.match(new RegExp(`^${name}(?:;[^:\\r\\n]+)?:([^\\r\\n]*)`, "im"));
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

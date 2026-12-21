// Cuadrante Repsol PWA - Version: v0.3.12 - src/types/roster.ts
export type ShiftKind = "Mañana" | "Tarde" | "Noche" | "Partido" | "Especial" | "Libre" | "Otro";

export type ShiftStatus = "activo" | "baja" | "incidencia" | "cobertura";

export type DayBadgeType = "TURNO MAÑANA" | "TURNO TARDE" | "TURNO PARTIDO";

export interface ShiftColorPalette {
  morning: string;
  afternoon: string;
  party: string;
  coworker: string;
}

export interface RosterVisibilityPrefs {
  hidePast: boolean;
  showCoworkers: boolean;
  showDaySummary: boolean; // Destaque visual TURNO MAÑANA / TARDE / PARTIDO
  showAdynaShifts: boolean; // Turnos de ADYNA
  showNotes: boolean;
}

export interface RepsolShift {
  id: string;
  date: string; // Formato ISO: YYYY-MM-DD
  dateEs: string; // Formato legible: DD/MM/YYYY
  dayName: string;
  kind: ShiftKind;
  shiftUpper: string; // Siempre en MAYÚSCULAS al mostrar o enviar en avisos
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  ownerLabel: string; // Etiqueta neutral para intercambios o compartición
  notes?: string;
  status?: ShiftStatus;
  struck?: boolean;
  selected: boolean;
  highlighted?: boolean;
}

export type AlertRuleKind = "exact_datetime" | "days_before" | "minutes_before";
export type AlertChatTarget = "both" | "chat1" | "chat2";
export type AlertShiftScope = "all" | "morning" | "afternoon" | "highlighted";

export interface RepsolAlertRule {
  id: string;
  enabled: boolean;
  kind: AlertRuleKind;
  exactDate?: string;
  daysBefore?: number;
  fixedTime?: string;
  minutesBefore?: number;
  shiftScope: AlertShiftScope;
  chatTarget: AlertChatTarget;
  template: string;
}

export interface RepsolSettings {
  workerUrl: string;
  apiSecret: string;
  chatId1: string;
  chatId2: string;
  profileLabel: string;
  googleClientId?: string;
  googleCalendarId?: string;
  timezone: string;
  colors: ShiftColorPalette;
  visibility: RosterVisibilityPrefs;
}

export interface RepsolCloudPayload {
  action?: "sync" | "test";
  workerName: string;
  chatId: string;
  chatId2?: string;
  chatIds: string[];
  googleClientId?: string;
  timezone: string;
  rules: RepsolAlertRule[];
  shifts: RepsolShift[];
}

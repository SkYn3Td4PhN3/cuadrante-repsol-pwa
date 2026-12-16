// Cuadrante Repsol PWA - Version: v0.2.0 - src/App.tsx
import React, { useEffect, useState } from "react";
import {
  RepsolAlertRule,
  RepsolSettings,
  RepsolShift,
  RosterVisibilityPrefs,
  ShiftColorPalette
} from "./types/roster";
import { ShiftsTab } from "./components/ShiftsTab";
import { CalendarAlertsTab } from "./components/CalendarAlertsTab";
import { syncRosterToWorker } from "./services/workerClient";
import {
  DEFAULT_SHIFT_COLORS,
  DEFAULT_VISIBILITY_PREFS,
  MADRID_TZ
} from "./utils/rosterHelpers";

export const REPSOL_APP_VERSION = "v0.2.0";

const STORAGE_KEYS = {
  SHIFTS: "repsol_pwa_shifts_v020",
  RULES: "repsol_pwa_rules_v020",
  SETTINGS: "repsol_pwa_settings_v020"
};

const INITIAL_RULES: RepsolAlertRule[] = [
  {
    id: "repsol-rule-1400",
    enabled: true,
    kind: "days_before",
    daysBefore: 1,
    fixedTime: "14:00",
    shiftScope: "all",
    chatTarget: "both",
    template:
      "🗓️ <b>Recordatorio de turno</b>\n• <b>Cuándo:</b> {cuando} {fecha_detalle}\n• <b>Turno:</b> {turno}\n• <b>Horario:</b> {inicio} - {fin}"
  },
  {
    id: "repsol-rule-2000",
    enabled: true,
    kind: "days_before",
    daysBefore: 1,
    fixedTime: "20:00",
    shiftScope: "all",
    chatTarget: "both",
    template:
      "📌 <b>AVISO DE TURNO</b>\n▸ <b>{cuando}</b> {fecha_detalle}\n▸ <b>Turno:</b> <u>{turno}</u> (<i>{inicio} - {fin}</i>)"
  },
  {
    id: "repsol-rule-30m",
    enabled: true,
    kind: "minutes_before",
    minutesBefore: 30,
    shiftScope: "all",
    chatTarget: "both",
    template:
      "⚡ <b>{cuando}</b> · <b>{turno}</b> de <code>{inicio}</code> a <code>{fin}</code>"
  }
];

const INITIAL_SETTINGS: RepsolSettings = {
  workerUrl: "",
  apiSecret: "",
  chatId1: "",
  chatId2: "",
  profileLabel: "REPSOL",
  googleClientId: "",
  googleCalendarId: "primary",
  timezone: MADRID_TZ,
  colors: DEFAULT_SHIFT_COLORS,
  visibility: DEFAULT_VISIBILITY_PREFS
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<"shifts" | "alerts">("shifts");
  const [shifts, setShifts] = useState<RepsolShift[]>(() =>
    readStorage<RepsolShift[]>(STORAGE_KEYS.SHIFTS, [])
  );
  const [rules, setRules] = useState<RepsolAlertRule[]>(() =>
    readStorage<RepsolAlertRule[]>(STORAGE_KEYS.RULES, INITIAL_RULES)
  );
  const [settings, setSettings] = useState<RepsolSettings>(() => {
    const loaded = readStorage<Partial<RepsolSettings>>(STORAGE_KEYS.SETTINGS, {});
    return {
      ...INITIAL_SETTINGS,
      ...loaded,
      colors: { ...DEFAULT_SHIFT_COLORS, ...(loaded.colors || {}) },
      visibility: { ...DEFAULT_VISIBILITY_PREFS, ...(loaded.visibility || {}) }
    };
  });
  const [bannerNote, setBannerNote] = useState<string>("");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SHIFTS, JSON.stringify(shifts));
    } catch {
      // Ignorar errores de cuota de almacenamiento local
    }
  }, [shifts]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.RULES, JSON.stringify(rules));
    } catch {
      // Ignorar errores de cuota de almacenamiento local
    }
  }, [rules]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch {
      // Ignorar errores de cuota de almacenamiento local
    }
  }, [settings]);

  const handleSaveShifts = (nextShifts: RepsolShift[], shouldSyncCloud: boolean) => {
    setShifts(nextShifts);
    if (shouldSyncCloud && settings.workerUrl && settings.chatId1) {
      syncRosterToWorker(settings, nextShifts, rules, "sync")
        .then(res => {
          setBannerNote(res.message);
        })
        .catch(() => {
          setBannerNote("Turnos guardados en el dispositivo.");
        });
    } else {
      setBannerNote("Turnos guardados en el dispositivo.");
    }
  };

  const handleImportShifts = (imported: RepsolShift[]) => {
    const byKey = new Map<string, RepsolShift>();
    for (const existing of shifts) {
      const key = `${existing.date}__${existing.startTime}__${existing.ownerLabel}`;
      byKey.set(key, existing);
    }
    for (const item of imported) {
      const key = `${item.date}__${item.startTime}__${item.ownerLabel}`;
      byKey.set(key, item);
    }
    const merged = Array.from(byKey.values());
    setShifts(merged);
    setBannerNote(`Cuadrante actualizado (${merged.length} turnos en total).`);
  };

  const handleUpdateRules = (nextRules: RepsolAlertRule[]) => {
    setRules(nextRules);
    setBannerNote("Reglas de aviso actualizadas.");
  };

  const handleUpdateSettings = (nextSettings: RepsolSettings, syncNow: boolean = false) => {
    setSettings(nextSettings);
    if (syncNow && nextSettings.workerUrl && nextSettings.chatId1) {
      syncRosterToWorker(nextSettings, shifts, rules, "sync")
        .then(res => setBannerNote(res.message))
        .catch(() => {});
    }
  };

  const handleUpdateColors = (nextColors: ShiftColorPalette) => {
    setSettings(prev => ({ ...prev, colors: nextColors }));
  };

  const handleUpdateVisibility = (nextVis: RosterVisibilityPrefs) => {
    setSettings(prev => ({ ...prev, visibility: nextVis }));
  };

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-left">
          <div className="app-icon-box">🗓️</div>
          <div>
            <h1>
              Cuadrante Repsol <span className="ver-pill">{REPSOL_APP_VERSION}</span>
            </h1>
            <p className="sub">
              Calendario mensual · Cambios rápidos · Avisos Telegram · Sin correo de empresa
            </p>
          </div>
        </div>
      </header>

      <nav className="tabs" role="tablist">
        <button
          type="button"
          className={`tab-btn ${activeTab === "shifts" ? "active" : ""}`}
          onClick={() => setActiveTab("shifts")}
        >
          1. Cuadrante y Cambios
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "alerts" ? "active" : ""}`}
          onClick={() => setActiveTab("alerts")}
        >
          2. Calendario Único y Avisos Telegram
        </button>
      </nav>

      {bannerNote && (
        <div className="card" style={{ padding: "10px 14px", marginBottom: 12 }}>
          <span style={{ fontSize: "0.84rem", color: "var(--accent)", fontWeight: 600 }}>
            {bannerNote}
          </span>
        </div>
      )}

      {activeTab === "shifts" ? (
        <ShiftsTab
          shifts={shifts}
          profileLabel={settings.profileLabel}
          colors={settings.colors}
          visibility={settings.visibility}
          onUpdateColors={handleUpdateColors}
          onUpdateVisibility={handleUpdateVisibility}
          onSaveShifts={handleSaveShifts}
          onImportShifts={handleImportShifts}
        />
      ) : (
        <CalendarAlertsTab
          shifts={shifts}
          rules={rules}
          settings={settings}
          onUpdateRules={handleUpdateRules}
          onUpdateSettings={handleUpdateSettings}
        />
      )}
    </div>
  );
}

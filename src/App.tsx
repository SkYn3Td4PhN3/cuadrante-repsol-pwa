// Cuadrante Repsol PWA - Version: v0.3.8 - src/App.tsx
import React, { useEffect, useState } from "react";
import {
  RepsolAlertRule,
  RepsolSettings,
  RepsolShift,
  RosterVisibilityPrefs
} from "./types/roster";
import { ShiftsTab } from "./components/ShiftsTab";
import { CalendarTab } from "./components/CalendarTab";
import { AlertsTab } from "./components/AlertsTab";
import { SettingsTab } from "./components/SettingsTab";
import { syncRosterToWorker } from "./services/workerClient";
import {
  buildRealSeedShifts,
  DEFAULT_REPSOL_RULES,
  DEFAULT_SHIFT_COLORS,
  DEFAULT_VISIBILITY_PREFS,
  MADRID_TZ
} from "./utils/rosterHelpers";

export const REPSOL_APP_VERSION = "v0.3.8";

const STORAGE_KEYS = {
  SHIFTS: "repsol_pwa_shifts_v038",
  RULES: "repsol_pwa_rules_v038",
  SETTINGS: "repsol_pwa_settings_v038"
};

const INITIAL_SETTINGS: RepsolSettings = {
  workerUrl: "",
  apiSecret: "",
  chatId1: "",
  chatId2: "",
  profileLabel: "ADYNA",
  googleClientId: "",
  googleCalendarId: "",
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
  const [activeTab, setActiveTab] = useState<
    "shifts" | "calendar" | "alerts" | "settings"
  >("shifts");
  const [shifts, setShifts] = useState<RepsolShift[]>(() =>
    readStorage<RepsolShift[]>(STORAGE_KEYS.SHIFTS, buildRealSeedShifts())
  );
  interface UndoEntry {
    shifts: RepsolShift[];
    changedIds: string[];
  }
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [rules, setRules] = useState<RepsolAlertRule[]>(() =>
    readStorage<RepsolAlertRule[]>(STORAGE_KEYS.RULES, DEFAULT_REPSOL_RULES)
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
    const prevById = new Map(shifts.map(s => [s.id, JSON.stringify(s)]));
    const nextById = new Map(nextShifts.map(s => [s.id, JSON.stringify(s)]));
    const changedIds = new Set<string>();
    for (const [id, raw] of nextById.entries()) {
      if (prevById.get(id) !== raw) changedIds.add(id);
    }
    for (const [id, raw] of prevById.entries()) {
      if (nextById.get(id) !== raw) changedIds.add(id);
    }
    setUndoStack(prev => [...prev.slice(-19), { shifts, changedIds: Array.from(changedIds) }]);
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
    const mergedIds = merged.map(s => s.id);
    setUndoStack(prev => [...prev.slice(-19), { shifts, changedIds: mergedIds }]);
    setShifts(merged);
    setBannerNote(`Cuadrante actualizado (${merged.length} turnos en total).`);
  };

  const handleLoadSampleData = () => {
    const sample = buildRealSeedShifts();
    setUndoStack(prev => [...prev.slice(-19), { shifts, changedIds: [] }]);
    setShifts(sample);
    setBannerNote(
      "Cargados los turnos reales del cuadrante (23/11/2026 - 16/05/2027)."
    );
  };

  const handleUndoShifts = () => {
    if (undoStack.length === 0) return;
    const entry = undoStack[undoStack.length - 1];
    setUndoStack(prev => prev.slice(0, -1));
    setShifts(entry.shifts);
    setBannerNote("Último cambio deshecho.");
    if (settings.workerUrl && settings.chatId1) {
      syncRosterToWorker(settings, entry.shifts, rules, "sync").catch(() => {});
    }
  };

  const handleUpdateRules = (nextRules: RepsolAlertRule[]) => {
    setRules(nextRules);
    setBannerNote("Reglas de aviso actualizadas.");
  };

  const handleUpdateSettings = (
    nextSettings: RepsolSettings,
    syncNow: boolean = false
  ) => {
    setSettings(nextSettings);
    if (syncNow && nextSettings.workerUrl && nextSettings.chatId1) {
      syncRosterToWorker(nextSettings, shifts, rules, "sync")
        .then(res => setBannerNote(res.message))
        .catch(() => {});
    }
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
            <p className="sub">Calendario · Cambios · Avisos Telegram</p>
          </div>
        </div>
      </header>

      <nav className="tabs" role="tablist">
        <button
          type="button"
          className={`tab-btn ${activeTab === "shifts" ? "active" : ""}`}
          onClick={() => setActiveTab("shifts")}
        >
          1. Cuadrante
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "calendar" ? "active" : ""}`}
          onClick={() => setActiveTab("calendar")}
        >
          2. Calendario Único
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "alerts" ? "active" : ""}`}
          onClick={() => setActiveTab("alerts")}
        >
          3. Avisos Telegram
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "settings" ? "active" : ""}`}
          onClick={() => setActiveTab("settings")}
        >
          4. Ajustes
        </button>
      </nav>

      {bannerNote && (
        <div className="card" style={{ padding: "10px 14px", marginBottom: 12 }}>
          <span style={{ fontSize: "0.84rem", color: "var(--accent)", fontWeight: 600 }}>
            {bannerNote}
          </span>
        </div>
      )}

      {activeTab === "shifts" && (
        <ShiftsTab
          shifts={shifts}
          profileLabel={settings.profileLabel}
          colors={settings.colors}
          visibility={settings.visibility}
          canUndo={undoStack.length > 0}
          lastChangedIds={undoStack.length > 0 ? undoStack[undoStack.length - 1].changedIds : []}
          onUndoShifts={handleUndoShifts}
          onUpdateVisibility={handleUpdateVisibility}
          onSaveShifts={handleSaveShifts}
          onImportShifts={handleImportShifts}
          onLoadSampleData={handleLoadSampleData}
        />
      )}

      {activeTab === "calendar" && (
        <CalendarTab
          shifts={shifts}
          settings={settings}
          onUpdateSettings={handleUpdateSettings}
        />
      )}

      {activeTab === "alerts" && (
        <AlertsTab
          shifts={shifts}
          rules={rules}
          settings={settings}
          onUpdateRules={handleUpdateRules}
        />
      )}

      {activeTab === "settings" && (
        <SettingsTab
          settings={settings}
          onSaveSettings={handleUpdateSettings}
          onResetSampleData={handleLoadSampleData}
        />
      )}
    </div>
  );
}

// Cuadrante Repsol PWA - Version: v0.3.19 - src/App.tsx
import React, { useEffect, useRef, useState } from "react";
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
import { pullRosterFromWorker, syncRosterToWorker } from "./services/workerClient";
import {
  isSessionUnlocked,
  readSecurityConfig,
  SecurityLockConfig,
  setSessionUnlocked,
  verifyBiometricPasskey,
  verifyPasswordPbkdf2,
  createEncryptedBackupJson,
  restoreEncryptedBackupJson,
  writeSecurityConfig
} from "./services/securityAuth";
import {
  listWritableGoogleCalendars,
  requestGoogleCalendarToken
} from "./services/googleCalendar";
import { LockScreen } from "./components/LockScreen";
import {
  buildRealSeedShifts,
  DEFAULT_REPSOL_RULES,
  DEFAULT_SHIFT_COLORS,
  DEFAULT_VISIBILITY_PREFS,
  MADRID_TZ
} from "./utils/rosterHelpers";

export const REPSOL_APP_VERSION = "v0.3.19";

const STORAGE_KEYS = {
  SHIFTS: "repsol_pwa_shifts_v1",
  RULES: "repsol_pwa_rules_v1",
  SETTINGS: "repsol_pwa_settings_v1"
};

function readStorageWithFallback<T>(key: string, fallback: T): T {
  try {
    const direct = localStorage.getItem(key);
    if (direct) return JSON.parse(direct) as T;
    // Migración automática desde claves anteriores si existen
    const legacyKeys = [
      "repsol_pwa_shifts_v038",
      "repsol_pwa_rules_v038",
      "repsol_pwa_settings_v038",
      "repsol_pwa_shifts_v037",
      "repsol_pwa_rules_v037",
      "repsol_pwa_settings_v037"
    ];
    for (const lk of legacyKeys) {
      if (
        (key.includes("shifts") && lk.includes("shifts")) ||
        (key.includes("rules") && lk.includes("rules")) ||
        (key.includes("settings") && lk.includes("settings"))
      ) {
        const oldRaw = localStorage.getItem(lk);
        if (oldRaw) {
          localStorage.setItem(key, oldRaw);
          return JSON.parse(oldRaw) as T;
        }
      }
    }
    return fallback;
  } catch {
    return fallback;
  }
}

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
    readStorageWithFallback<RepsolShift[]>(STORAGE_KEYS.SHIFTS, buildRealSeedShifts())
  );
  interface UndoEntry {
    shifts: RepsolShift[];
    changedIds: string[];
  }
  const [undoStack, setUndoStack] = useState<UndoEntry[]>([]);
  const [rules, setRules] = useState<RepsolAlertRule[]>(() =>
    readStorageWithFallback<RepsolAlertRule[]>(STORAGE_KEYS.RULES, DEFAULT_REPSOL_RULES)
  );
  const [settings, setSettings] = useState<RepsolSettings>(() => {
    const loaded = readStorageWithFallback<Partial<RepsolSettings>>(STORAGE_KEYS.SETTINGS, {});
    return {
      ...INITIAL_SETTINGS,
      ...loaded,
      colors: { ...DEFAULT_SHIFT_COLORS, ...(loaded.colors || {}) },
      visibility: { ...DEFAULT_VISIBILITY_PREFS, ...(loaded.visibility || {}) }
    };
  });
  const [bannerNote, setBannerNote] = useState<string>("");
  const autoPulledRef = useRef(false);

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
    if (autoPulledRef.current) return;
    if (settings.workerUrl && settings.workerUrl.trim()) {
      autoPulledRef.current = true;
      handlePullFromWorker(true).catch(() => {});
    }
  }, [settings.workerUrl]);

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
      syncRosterToWorker(settings, nextShifts.filter(s => !s.struck && s.status !== "baja"), rules, "sync")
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

  const [securityCfg, setSecurityCfg] = useState<SecurityLockConfig>(() =>
    readSecurityConfig()
  );
  const [unlocked, setUnlocked] = useState<boolean>(() => {
    const cfg = readSecurityConfig();
    if (!cfg.enabled) return true;
    return isSessionUnlocked();
  });

  const handleUpdateSecurity = (nextCfg: SecurityLockConfig) => {
    setSecurityCfg(nextCfg);
    writeSecurityConfig(nextCfg);
    if (!nextCfg.enabled) {
      setSessionUnlocked(true);
      setUnlocked(true);
    }
  };

  const handleLockNow = () => {
    setSessionUnlocked(false);
    setUnlocked(false);
  };

  const handleUnlockWithPassword = async (password: string): Promise<boolean> => {
    const ok = await verifyPasswordPbkdf2(password, securityCfg);
    if (ok) {
      setSessionUnlocked(true);
      setUnlocked(true);
    }
    return ok;
  };

  const handleUnlockWithBiometrics = async (): Promise<boolean> => {
    if (!securityCfg.passkeyCredentialId) return false;
    const ok = await verifyBiometricPasskey(securityCfg.passkeyCredentialId);
    if (ok) {
      setSessionUnlocked(true);
      setUnlocked(true);
    }
    return ok;
  };

  const handleUnlockWithGoogle = async (): Promise<boolean> => {
    const token = await requestGoogleCalendarToken(settings.googleClientId || "");
    const cals = await listWritableGoogleCalendars(token);
    if (Array.isArray(cals)) {
      setSessionUnlocked(true);
      setUnlocked(true);
      return true;
    }
    return false;
  };


  const handleExportEncryptedBackup = async (passphrase: string): Promise<string> => {
    const payload = {
      shifts,
      rules,
      settings,
      exportedAt: new Date().toISOString()
    };
    const jsonText = await createEncryptedBackupJson(payload, passphrase);
    const blob = new Blob([jsonText], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `cuadrante-repsol-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    return "Backup cifrado descargado correctamente.";
  };

  const handleImportEncryptedBackup = async (
    rawJson: string,
    passphrase: string
  ): Promise<string> => {
    const parsed = await restoreEncryptedBackupJson<{
      shifts?: RepsolShift[];
      rules?: RepsolAlertRule[];
      settings?: Partial<RepsolSettings>;
    }>(rawJson, passphrase);
    if (Array.isArray(parsed.shifts)) {
      setUndoStack(prev => [...prev.slice(-19), { shifts, changedIds: [] }]);
      setShifts(parsed.shifts);
    }
    if (Array.isArray(parsed.rules)) {
      setRules(parsed.rules);
    }
    if (parsed.settings && typeof parsed.settings === "object") {
      setSettings(prev => ({
        ...prev,
        ...parsed.settings,
        colors: { ...prev.colors, ...(parsed.settings?.colors || {}) },
        visibility: { ...prev.visibility, ...(parsed.settings?.visibility || {}) }
      }));
    }
    setBannerNote("Backup cifrado restaurado: turnos, reglas y ajustes actualizados.");
    return "Backup cifrado restaurado correctamente.";
  };

  const handlePullFromWorker = async (silent = false) => {
    const res = await pullRosterFromWorker(
      settings.workerUrl || "",
      settings.apiSecret || "",
      settings.chatId1 || ""
    );
    if (!res.ok) {
      if (!silent) {
        const isFetchErr = /failed to fetch/i.test(res.error || "");
        setBannerNote(
          isFetchErr
            ? "Sin conexión con el Worker (CORS o red). Puedes usar el Backup cifrado en Ajustes."
            : res.error || "No se pudieron descargar los datos del Worker."
        );
      }
      return;
    }
    let applied = 0;
    if (res.shifts && res.shifts.length > 0) {
      setUndoStack(prev => [...prev.slice(-19), { shifts, changedIds: [] }]);
      setShifts(res.shifts);
      applied += 1;
    }
    if (res.rules && res.rules.length > 0) {
      setRules(res.rules);
      applied += 1;
    }
    if (res.settings) {
      setSettings(prev => ({
        ...prev,
        ...res.settings,
        colors: { ...prev.colors, ...(res.settings?.colors || {}) },
        visibility: { ...prev.visibility, ...(res.settings?.visibility || {}) }
      }));
      applied += 1;
    }
    if (applied > 0) {
      setBannerNote(
        `Descargados desde la nube: ${res.shifts?.length || 0} turnos y ajustes actualizados.`
      );
    } else if (!silent) {
      setBannerNote("El Worker respondió, pero no devolvió turnos nuevos.");
    }
  };

  if (securityCfg.enabled && !unlocked) {
    return (
      <LockScreen
        config={securityCfg}
        profileLabel={settings.profileLabel}
        onUnlockWithPassword={handleUnlockWithPassword}
        onUnlockWithBiometrics={handleUnlockWithBiometrics}
        onUnlockWithGoogle={handleUnlockWithGoogle}
      />
    );
  }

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
        {securityCfg.enabled && (
          <button
            type="button"
            className="btn btn-sm"
            onClick={handleLockNow}
            title="Bloquear aplicación"
          >
            🔒 Bloquear
          </button>
        )}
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
          securityCfg={securityCfg}
          onUpdateSecurity={handleUpdateSecurity}
          onSaveSettings={handleUpdateSettings}
          onPullFromWorker={() => handlePullFromWorker(false)}
          onExportEncryptedBackup={handleExportEncryptedBackup}
          onImportEncryptedBackup={handleImportEncryptedBackup}
          onResetSampleData={handleLoadSampleData}
        />
      )}
    </div>
  );
}

// Cuadrante Repsol PWA - Version: v0.2.2 - src/components/SettingsTab.tsx
import React, { useEffect, useState } from "react";
import {
  RepsolSettings,
  RosterVisibilityPrefs,
  ShiftColorPalette
} from "../types/roster";

interface SettingsTabProps {
  settings: RepsolSettings;
  onSaveSettings: (nextSettings: RepsolSettings, syncNow?: boolean) => void;
  onResetSampleData: () => void;
}

const COLOR_SWATCHES = [
  "#16a34a",
  "#2563eb",
  "#d97706",
  "#9333ea",
  "#db2777",
  "#dc2626",
  "#0d9488",
  "#ca8a04"
];

export const SettingsTab: React.FC<SettingsTabProps> = ({
  settings,
  onSaveSettings,
  onResetSampleData
}) => {
  const [workerUrl, setWorkerUrl] = useState<string>(settings.workerUrl || "");
  const [apiSecret, setApiSecret] = useState<string>(settings.apiSecret || "");
  const [chatId1, setChatId1] = useState<string>(settings.chatId1 || "");
  const [chatId2, setChatId2] = useState<string>(settings.chatId2 || "");
  const [profileLabel, setProfileLabel] = useState<string>(
    settings.profileLabel || "REPSOL"
  );
  const [googleClientId, setGoogleClientId] = useState<string>(
    settings.googleClientId || ""
  );
  const [colors, setColors] = useState<ShiftColorPalette>(settings.colors);
  const [visibility, setVisibility] = useState<RosterVisibilityPrefs>(
    settings.visibility
  );
  const [savedNotice, setSavedNotice] = useState<string>("");

  useEffect(() => {
    setWorkerUrl(settings.workerUrl || "");
    setApiSecret(settings.apiSecret || "");
    setChatId1(settings.chatId1 || "");
    setChatId2(settings.chatId2 || "");
    setProfileLabel(settings.profileLabel || "REPSOL");
    setGoogleClientId(settings.googleClientId || "");
    setColors(settings.colors);
    setVisibility(settings.visibility);
  }, [settings]);

  const handleSaveAll = () => {
    const next: RepsolSettings = {
      ...settings,
      workerUrl: workerUrl.trim(),
      apiSecret: apiSecret.trim(),
      chatId1: chatId1.trim(),
      chatId2: chatId2.trim(),
      profileLabel: (profileLabel.trim() || "REPSOL").toUpperCase(),
      googleClientId: googleClientId.trim(),
      colors,
      visibility
    };
    onSaveSettings(next, true);
    setSavedNotice("Ajustes guardados correctamente.");
  };

  const renderColorRow = (label: string, keyName: keyof ShiftColorPalette) => (
    <div className="legend-chip" style={{ justifyContent: "space-between", width: "100%" }}>
      <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
        <span className="dot-sm" style={{ backgroundColor: colors[keyName] }} />
        <strong>{label}</strong>
      </span>
      <span style={{ display: "inline-flex", gap: 5 }}>
        {COLOR_SWATCHES.map(hex => (
          <button
            key={hex}
            type="button"
            aria-label={`${label} ${hex}`}
            onClick={() => setColors(prev => ({ ...prev, [keyName]: hex }))}
            style={{
              width: 18,
              height: 18,
              borderRadius: "50%",
              backgroundColor: hex,
              border:
                colors[keyName].toLowerCase() === hex.toLowerCase()
                  ? "2px solid #0f172a"
                  : "1px solid rgba(15,23,42,0.2)",
              cursor: "pointer",
              padding: 0
            }}
          />
        ))}
      </span>
    </div>
  );

  return (
    <div>
      <div className="card">
        <h2>Ajustes de Telegram (Worker + KV)</h2>
        <p className="card-desc">
          Conexión para recibir los avisos programados en Telegram y sincronizar cambios.
        </p>
        <div className="grid-form">
          <div className="field">
            <label htmlFor="cfgWorkerUrl">URL del Worker</label>
            <input
              id="cfgWorkerUrl"
              type="url"
              value={workerUrl}
              onChange={e => setWorkerUrl(e.target.value)}
              placeholder="https://tu-worker.workers.dev"
            />
          </div>
          <div className="field">
            <label htmlFor="cfgApiSecret">Clave de sincronización</label>
            <input
              id="cfgApiSecret"
              type="password"
              value={apiSecret}
              onChange={e => setApiSecret(e.target.value)}
              placeholder="Clave secreta"
            />
          </div>
          <div className="field">
            <label htmlFor="cfgChat1">Chat ID 1</label>
            <input
              id="cfgChat1"
              type="text"
              value={chatId1}
              onChange={e => setChatId1(e.target.value)}
              placeholder="Ej: 123456789"
            />
          </div>
          <div className="field">
            <label htmlFor="cfgChat2">Chat ID 2 (opcional)</label>
            <input
              id="cfgChat2"
              type="text"
              value={chatId2}
              onChange={e => setChatId2(e.target.value)}
              placeholder="Opcional"
            />
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Ajustes de Google Calendar y Perfil</h2>
        <p className="card-desc">
          Etiqueta neutra por defecto para poder compartirse entre compañeras.
        </p>
        <div className="grid-form">
          <div className="field">
            <label htmlFor="cfgGoogleClientId">Google OAuth Client ID</label>
            <input
              id="cfgGoogleClientId"
              type="text"
              value={googleClientId}
              onChange={e => setGoogleClientId(e.target.value)}
              placeholder="xxxx.apps.googleusercontent.com"
            />
          </div>
          <div className="field">
            <label htmlFor="cfgProfileLabel">Etiqueta de turno propia</label>
            <input
              id="cfgProfileLabel"
              type="text"
              value={profileLabel}
              onChange={e => setProfileLabel(e.target.value.toUpperCase())}
              placeholder="REPSOL"
            />
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Personalización del Cuadrante y Colores</h2>
        <p className="card-desc">
          Colores y capas visibles por defecto en la vista mensual.
        </p>
        <div className="grid-form">
          {renderColorRow("TURNO MAÑANA", "morning")}
          {renderColorRow("TURNO TARDE", "afternoon")}
          {renderColorRow("TURNO PARTIDO", "party")}
          {renderColorRow("Compañeras / Cambio", "coworker")}
        </div>

        <div className="layer-pills" style={{ marginTop: 12 }}>
          <button
            type="button"
            className={`layer-btn ${visibility.showDaySummary ? "is-on" : ""}`}
            onClick={() =>
              setVisibility(prev => ({
                ...prev,
                showDaySummary: !prev.showDaySummary
              }))
            }
          >
            {visibility.showDaySummary
              ? "◉ Resumen día visible"
              : "○ Resumen día oculto"}
          </button>
          <button
            type="button"
            className={`layer-btn ${visibility.showCoworkers ? "is-on" : ""}`}
            onClick={() =>
              setVisibility(prev => ({
                ...prev,
                showCoworkers: !prev.showCoworkers
              }))
            }
          >
            {visibility.showCoworkers
              ? "◉ Cambios / Equipo visible"
              : "○ Cambios / Equipo oculto"}
          </button>
          <button
            type="button"
            className={`layer-btn ${!visibility.hidePast ? "is-on" : ""}`}
            onClick={() =>
              setVisibility(prev => ({ ...prev, hidePast: !prev.hidePast }))
            }
          >
            {visibility.hidePast ? "○ Pasados ocultos" : "◉ Pasados visibles"}
          </button>
          <button
            type="button"
            className={`layer-btn ${visibility.showNotes ? "is-on" : ""}`}
            onClick={() =>
              setVisibility(prev => ({ ...prev, showNotes: !prev.showNotes }))
            }
          >
            {visibility.showNotes ? "◉ Notas visibles" : "○ Notas ocultas"}
          </button>
        </div>

        <div className="actions">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={handleSaveAll}
          >
            Guardar ajustes
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={onResetSampleData}
          >
            Restablecer turnos de prueba
          </button>
        </div>

        {savedNotice && <p className="note">{savedNotice}</p>}
      </div>
    </div>
  );
};

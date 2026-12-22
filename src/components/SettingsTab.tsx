// Cuadrante Repsol PWA - Version: v0.3.20 - src/components/SettingsTab.tsx
import React, { useEffect, useState } from "react";
import {
  RepsolSettings,
  RosterVisibilityPrefs,
  ShiftColorPalette
} from "../types/roster";
import {
  enrollBiometricPasskey,
  hashPasswordPbkdf2,
  isBiometricSupported,
  SecurityLockConfig
} from "../services/securityAuth";
import {
  listWritableGoogleCalendars,
  requestGoogleCalendarToken
} from "../services/googleCalendar";

interface SettingsTabProps {
  settings: RepsolSettings;
  securityCfg: SecurityLockConfig;
  onUpdateSecurity: (nextCfg: SecurityLockConfig) => void;
  onSaveSettings: (nextSettings: RepsolSettings, syncNow?: boolean) => void;
  onResetSampleData: () => void;
  onPullFromWorker?: () => void;
  onExportEncryptedBackup?: (passphrase: string) => Promise<string>;
  onImportEncryptedBackup?: (rawJson: string, passphrase: string) => Promise<string>;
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
  securityCfg,
  onUpdateSecurity,
  onSaveSettings,
  onResetSampleData,
  onPullFromWorker,
  onExportEncryptedBackup,
  onImportEncryptedBackup
}) => {
  const [workerUrl, setWorkerUrl] = useState<string>(settings.workerUrl || "");
  const [apiSecret, setApiSecret] = useState<string>(settings.apiSecret || "");
  const [chatId1, setChatId1] = useState<string>(settings.chatId1 || "");
  const [chatId2, setChatId2] = useState<string>(settings.chatId2 || "");
  const [profileLabel, setProfileLabel] = useState<string>(
    settings.profileLabel || "ADYNA"
  );
  const [googleClientId, setGoogleClientId] = useState<string>(
    settings.googleClientId || ""
  );
  const [colors, setColors] = useState<ShiftColorPalette>(settings.colors);
  const [visibility, setVisibility] = useState<RosterVisibilityPrefs>(
    settings.visibility
  );
  const [savedNotice, setSavedNotice] = useState<string>("");
  const [newPassword, setNewPassword] = useState<string>("");
  const [securityNotice, setSecurityNotice] = useState<string>("");
  const [backupPassphrase, setBackupPassphrase] = useState<string>("");
  const [backupNotice, setBackupNotice] = useState<string>("");

  useEffect(() => {
    setWorkerUrl(settings.workerUrl || "");
    setApiSecret(settings.apiSecret || "");
    setChatId1(settings.chatId1 || "");
    setChatId2(settings.chatId2 || "");
    setProfileLabel(settings.profileLabel || "ADYNA");
    setGoogleClientId(settings.googleClientId || "");
    setColors(settings.colors);
    setVisibility(settings.visibility);
  }, [settings]);

  const handleSavePassword = async () => {
    const clean = newPassword.trim();
    if (clean.length < 4) {
      setSecurityNotice("Escribe una contraseña de al menos 4 caracteres.");
      return;
    }
    const { salt, hash } = await hashPasswordPbkdf2(clean);
    onUpdateSecurity({
      ...securityCfg,
      enabled: true,
      passwordSalt: salt,
      passwordHash: hash
    });
    setNewPassword("");
    setSecurityNotice("Contraseña guardada y bloqueo activado.");
  };

  const handleEnrollBiometrics = async () => {
    try {
      if (!isBiometricSupported()) {
        setSecurityNotice(
          "Este navegador no admite biometría WebAuthn; usa contraseña o cuenta Google."
        );
        return;
      }
      const credId = await enrollBiometricPasskey(settings.profileLabel || "ADYNA");
      onUpdateSecurity({
        ...securityCfg,
        enabled: true,
        passkeyCredentialId: credId
      });
      setSecurityNotice("Huella / Face ID registrada en este dispositivo.");
    } catch (err) {
      setSecurityNotice(
        err instanceof Error ? err.message : "No se pudo activar la biometría."
      );
    }
  };

  const handleLinkGoogleAccount = async () => {
    try {
      const token = await requestGoogleCalendarToken(settings.googleClientId || "");
      const cals = await listWritableGoogleCalendars(token);
      const primary = cals[0]?.summary || "Cuenta Google autorizada";
      onUpdateSecurity({
        ...securityCfg,
        googleAccountEmail: primary
      });
      setSecurityNotice(`Cuenta Google vinculada (${primary}).`);
    } catch (err) {
      setSecurityNotice(
        err instanceof Error ? err.message : "No se pudo vincular la cuenta Google."
      );
    }
  };

  const handleSaveAll = () => {
    const next: RepsolSettings = {
      ...settings,
      workerUrl: workerUrl.trim(),
      apiSecret: apiSecret.trim(),
      chatId1: chatId1.trim(),
      chatId2: chatId2.trim(),
      profileLabel: (profileLabel.trim() || "ADYNA").toUpperCase(),
      googleClientId: googleClientId.trim(),
      colors,
      visibility
    };
    onSaveSettings(next, true);
    setSavedNotice("Ajustes guardados.");
  };

  const renderColorCard = (label: string, keyName: keyof ShiftColorPalette) => (
    <div className="color-setting-card">
      <div className="color-setting-top">
        <span className="dot-sm" style={{ backgroundColor: colors[keyName] }} />
        <span>{label}</span>
      </div>
      <div className="swatch-row">
        {COLOR_SWATCHES.map(hex => (
          <button
            key={hex}
            type="button"
            aria-label={`${label} ${hex}`}
            onClick={() => setColors(prev => ({ ...prev, [keyName]: hex }))}
            style={{
              width: 24,
              height: 24,
              borderRadius: "50%",
              backgroundColor: hex,
              border:
                colors[keyName].toLowerCase() === hex.toLowerCase()
                  ? "3px solid #0f172a"
                  : "1px solid rgba(15,23,42,0.22)",
              cursor: "pointer",
              padding: 0
            }}
          />
        ))}
      </div>
    </div>
  );

  return (
    <div>
      <div className="card">
        <h2>Telegram (Worker + KV)</h2>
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
        <h2>Google Calendar y Perfil</h2>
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
              placeholder="ADYNA"
            />
          </div>
        </div>
      </div>

      <div className="card">
        <h2>Colores de destaque (solo turnos propios)</h2>
        <div className="grid-form">
          {renderColorCard("TURNO MAÑANA", "morning")}
          {renderColorCard("TURNO TARDE", "afternoon")}
          {renderColorCard("TURNO PARTIDO", "party")}
          {renderColorCard("Equipo / Cambios", "coworker")}
        </div>

        <div className="layer-pills" style={{ marginTop: 12 }}>
          <button
            type="button"
            className={`layer-btn ${visibility.showAdynaShifts ? "is-on" : ""}`}
            onClick={() =>
              setVisibility(prev => ({
                ...prev,
                showAdynaShifts: !prev.showAdynaShifts
              }))
            }
          >
            {visibility.showAdynaShifts
              ? "◉ Turnos ADYNA visibles"
              : "○ Turnos ADYNA ocultos"}
          </button>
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
              ? "◉ Destaque M/T/P visible"
              : "○ Destaque M/T/P oculto"}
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
              ? "◉ Equipo / Cambios visible"
              : "○ Equipo oculto"}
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
            Restablecer cuadrante real
          </button>
        </div>

        {savedNotice && <p className="note">{savedNotice}</p>}
      </div>


      <div className="card">
        <h2>Backup Cifrado (AES-256) · Pasar entre PC, Fold y iPhone</h2>
        <p className="card-desc">
          Exporta turnos, reglas y ajustes en un archivo cifrado con contraseña (independiente del dispositivo)
          y restáuralo en cualquier otro móvil o navegador.
        </p>
        <div className="grid-form">
          <div className="field">
            <label htmlFor="backupPassInput">Contraseña del backup</label>
            <input
              id="backupPassInput"
              type="password"
              value={backupPassphrase}
              onChange={e => setBackupPassphrase(e.target.value)}
              placeholder="Mínimo 4 caracteres"
            />
          </div>
        </div>
        <div className="actions" style={{ marginTop: 10 }}>
          {onExportEncryptedBackup && (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={async () => {
                try {
                  setBackupNotice(await onExportEncryptedBackup(backupPassphrase));
                } catch (err) {
                  setBackupNotice(err instanceof Error ? err.message : "Error al exportar backup.");
                }
              }}
            >
              Descargar backup cifrado
            </button>
          )}
          {onImportEncryptedBackup && (
            <label className="btn btn-accent btn-sm" style={{ cursor: "pointer" }}>
              Restaurar backup cifrado
              <input
                type="file"
                accept=".json,application/json"
                style={{ display: "none" }}
                onChange={async e => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const text = await file.text();
                    setBackupNotice(await onImportEncryptedBackup(text, backupPassphrase));
                  } catch (err) {
                    setBackupNotice(
                      err instanceof Error ? err.message : "Contraseña incorrecta o archivo no válido."
                    );
                  } finally {
                    e.target.value = "";
                  }
                }}
              />
            </label>
          )}
        </div>
        {backupNotice && <p className="note">{backupNotice}</p>}
      </div>

      <div className="card">
        <h2>Acceso Seguro (Huella / Face ID, Contraseña y Google)</h2>
        <p className="card-desc">
          Protege la apertura de la aplicación en este dispositivo. Los ajustes se conservan
          en claves fijas de almacenamiento local al actualizar.
        </p>

        <div className="layer-pills" style={{ marginBottom: 10 }}>
          <button
            type="button"
            className={`layer-btn ${securityCfg.enabled ? "is-on" : ""}`}
            onClick={() =>
              onUpdateSecurity({ ...securityCfg, enabled: !securityCfg.enabled })
            }
          >
            {securityCfg.enabled ? "🔒 Bloqueo al abrir ACTIVADO" : "🔓 Bloqueo desactivado"}
          </button>
        </div>

        <div className="grid-form">
          <div className="field">
            <label htmlFor="secNewPass">Establecer o cambiar contraseña</label>
            <input
              id="secNewPass"
              type="password"
              value={newPassword}
              onChange={e => setNewPassword(e.target.value)}
              placeholder="Nueva contraseña (mín. 4 caracteres)"
            />
          </div>
          <div className="field" style={{ justifyContent: "flex-end" }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={handleSavePassword}
            >
              Guardar contraseña
            </button>
          </div>
        </div>

        <div className="actions" style={{ marginTop: 10 }}>
          <button
            type="button"
            className="btn btn-sm"
            onClick={handleEnrollBiometrics}
          >
            {securityCfg.passkeyCredentialId
              ? "👆 Huella / Face ID configurada (renovar)"
              : "👆 Activar Huella / Face ID"}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={handleLinkGoogleAccount}
          >
            {securityCfg.googleAccountEmail
              ? `G Google vinculada (${securityCfg.googleAccountEmail})`
              : "G Vincular cuenta Google"}
          </button>
        </div>

        {onPullFromWorker && (
                  <div className="actions" style={{ marginTop: 8 }}>
                    <button
                      type="button"
                      className="btn btn-accent btn-sm"
                      onClick={onPullFromWorker}
                    >
                      ☁️ Traer datos desde la nube
                    </button>
                  </div>
                )}
                {securityNotice && <p className="note">{securityNotice}</p>}
      </div>

    </div>
  );
};

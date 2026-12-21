// Cuadrante Repsol PWA - Version: v0.3.10 - src/components/LockScreen.tsx
import React, { useState } from "react";
import { SecurityLockConfig } from "../services/securityAuth";

interface LockScreenProps {
  config: SecurityLockConfig;
  profileLabel: string;
  onUnlockWithPassword: (password: string) => Promise<boolean>;
  onUnlockWithBiometrics: () => Promise<boolean>;
  onUnlockWithGoogle: () => Promise<boolean>;
}

export const LockScreen: React.FC<LockScreenProps> = ({
  config,
  profileLabel,
  onUnlockWithPassword,
  onUnlockWithBiometrics,
  onUnlockWithGoogle
}) => {
  const [password, setPassword] = useState<string>("");
  const [errorMsg, setErrorMsg] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    setBusy(true);
    try {
      const ok = await onUnlockWithPassword(password);
      if (!ok) setErrorMsg("Contraseña incorrecta.");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "No se pudo verificar la contraseña."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleBio = async () => {
    setErrorMsg("");
    setBusy(true);
    try {
      const ok = await onUnlockWithBiometrics();
      if (!ok) setErrorMsg("No se pudo verificar la huella o Face ID.");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Error biométrico."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    setErrorMsg("");
    setBusy(true);
    try {
      const ok = await onUnlockWithGoogle();
      if (!ok) setErrorMsg("No se pudo autorizar con Google.");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Error con cuenta Google."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-bg" style={{ zIndex: 9999 }}>
      <div className="modal-box" style={{ maxWidth: 420 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
          <span style={{ fontSize: 22 }}>🔐</span>
          <h2 style={{ margin: 0 }}>Acceso protegido · {profileLabel || "ADYNA"}</h2>
        </div>
        <p className="card-desc">
          Elige un método de acceso para abrir Cuadrante Repsol.
        </p>

        {config.passkeyCredentialId && (
          <div style={{ marginBottom: 10 }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: "100%" }}
              disabled={busy}
              onClick={handleBio}
            >
              👆 Desbloquear con Huella / Face ID
            </button>
          </div>
        )}

        {config.googleAccountEmail && (
          <div style={{ marginBottom: 10 }}>
            <button
              type="button"
              className="btn btn-accent"
              style={{ width: "100%" }}
              disabled={busy}
              onClick={handleGoogle}
            >
              G Continuar con Google ({config.googleAccountEmail})
            </button>
          </div>
        )}

        {config.passwordHash && (
          <form onSubmit={handlePasswordSubmit}>
            <div className="field">
              <label htmlFor="lockPassInput">Contraseña de acceso</label>
              <input
                id="lockPassInput"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="Introduce tu contraseña"
                autoComplete="current-password"
              />
            </div>
            <div className="actions-inline" style={{ marginTop: 10 }}>
              <button
                type="submit"
                className="btn btn-primary"
                style={{ width: "100%" }}
                disabled={busy}
              >
                Desbloquear con contraseña
              </button>
            </div>
          </form>
        )}

        {errorMsg && (
          <p className="note" style={{ color: "var(--danger)", fontWeight: 700 }}>
            {errorMsg}
          </p>
        )}
      </div>
    </div>
  );
};

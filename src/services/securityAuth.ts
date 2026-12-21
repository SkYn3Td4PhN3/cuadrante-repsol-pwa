// Cuadrante Repsol PWA - Version: v0.3.14 - src/services/securityAuth.ts
export interface SecurityLockConfig {
  enabled: boolean;
  passwordSalt?: string;
  passwordHash?: string;
  passkeyCredentialId?: string;
  googleAccountEmail?: string;
  googleAccountName?: string;
  autoLockMinutes: number;
}

export const SECURITY_STORAGE_KEY = "repsol_pwa_security_v1";
export const SESSION_UNLOCK_KEY = "repsol_pwa_unlocked_session_v1";

const DEFAULT_SECURITY: SecurityLockConfig = {
  enabled: false,
  autoLockMinutes: 0
};

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

export function readSecurityConfig(): SecurityLockConfig {
  try {
    const raw = localStorage.getItem(SECURITY_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SECURITY };
    const parsed = JSON.parse(raw) as Partial<SecurityLockConfig>;
    return {
      ...DEFAULT_SECURITY,
      ...parsed,
      autoLockMinutes: Number(parsed.autoLockMinutes || 0)
    };
  } catch {
    return { ...DEFAULT_SECURITY };
  }
}

export function writeSecurityConfig(cfg: SecurityLockConfig): void {
  try {
    localStorage.setItem(SECURITY_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignorar errores de cuota
  }
}

export function isSessionUnlocked(): boolean {
  try {
    return sessionStorage.getItem(SESSION_UNLOCK_KEY) === "1";
  } catch {
    return false;
  }
}

export function setSessionUnlocked(unlocked: boolean): void {
  try {
    if (unlocked) {
      sessionStorage.setItem(SESSION_UNLOCK_KEY, "1");
    } else {
      sessionStorage.removeItem(SESSION_UNLOCK_KEY);
    }
  } catch {
    // Ignorar errores
  }
}

export async function hashPasswordPbkdf2(
  password: string,
  saltBase64?: string
): Promise<{ salt: string; hash: string }> {
  const saltBytes = saltBase64
    ? base64ToBytes(saltBase64)
    : crypto.getRandomValues(new Uint8Array(16));
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    "raw",
    enc.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: saltBytes as BufferSource,
      iterations: 120000,
      hash: "SHA-256"
    },
    keyMaterial,
    256
  );
  return {
    salt: bytesToBase64(saltBytes),
    hash: bytesToBase64(new Uint8Array(bits))
  };
}

export async function verifyPasswordPbkdf2(
  password: string,
  cfg: SecurityLockConfig
): Promise<boolean> {
  if (!cfg.passwordHash || !cfg.passwordSalt) return false;
  const derived = await hashPasswordPbkdf2(password, cfg.passwordSalt);
  return derived.hash === cfg.passwordHash;
}

export function isBiometricSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.PublicKeyCredential !== "undefined" &&
    Boolean(navigator.credentials && navigator.credentials.create)
  );
}

export async function enrollBiometricPasskey(
  profileLabel: string
): Promise<string> {
  if (!isBiometricSupported()) {
    throw new Error(
      "Este navegador o dispositivo no soporta huella / Face ID (WebAuthn)."
    );
  }
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const userId = crypto.getRandomValues(new Uint8Array(16));
  const rpId = window.location.hostname || "localhost";

  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge,
      rp: { name: "Cuadrante Repsol", id: rpId },
      user: {
        id: userId,
        name: `${(profileLabel || "adyna").toLowerCase()}@cuadrante-repsol`,
        displayName: profileLabel || "ADYNA"
      },
      pubKeyCredParams: [
        { alg: -7, type: "public-key" },
        { alg: -257, type: "public-key" }
      ],
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        userVerification: "required",
        residentKey: "preferred"
      },
      timeout: 60000,
      attestation: "none"
    }
  })) as PublicKeyCredential | null;

  if (!cred) {
    throw new Error("No se pudo registrar la biometría.");
  }
  return bytesToBase64(new Uint8Array(cred.rawId));
}

export async function verifyBiometricPasskey(
  credentialIdBase64: string
): Promise<boolean> {
  if (!isBiometricSupported() || !credentialIdBase64) {
    return false;
  }
  const challenge = crypto.getRandomValues(new Uint8Array(32));
  const rpId = window.location.hostname || "localhost";
  const allowId = base64ToBytes(credentialIdBase64);

  const assertion = await navigator.credentials.get({
    publicKey: {
      challenge,
      rpId,
      allowCredentials: [{ id: allowId as BufferSource, type: "public-key" }],
      userVerification: "required",
      timeout: 60000
    }
  });
  return Boolean(assertion);
}

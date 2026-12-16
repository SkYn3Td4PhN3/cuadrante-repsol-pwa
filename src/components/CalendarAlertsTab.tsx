// Cuadrante Repsol PWA - Version: v0.1.6 - src/components/CalendarAlertsTab.tsx
import React, { useEffect, useMemo, useState } from "react";
import {
  AlertChatTarget,
  AlertRuleKind,
  AlertShiftScope,
  RepsolAlertRule,
  RepsolSettings,
  RepsolShift
} from "../types/roster";
import {
  createGoogleCalendar,
  GoogleCalEntry,
  listWritableGoogleCalendars,
  pushShiftsAdditiveToGoogle,
  requestGoogleCalendarToken
} from "../services/googleCalendar";
import { syncRosterToWorker } from "../services/workerClient";
import {
  buildSingleCalendarWithDayBadgesIcs,
  formatDateEs
} from "../utils/rosterHelpers";

interface CalendarAlertsTabProps {
  shifts: RepsolShift[];
  rules: RepsolAlertRule[];
  settings: RepsolSettings;
  onUpdateRules: (nextRules: RepsolAlertRule[]) => void;
  onUpdateSettings: (nextSettings: RepsolSettings, syncNow?: boolean) => void;
}

const DEFAULT_TEMPLATE =
  "🗓️ <b>Recordatorio de turno</b>\n• <b>Cuándo:</b> {cuando} {fecha_detalle}\n• <b>Turno:</b> {turno}\n• <b>Horario:</b> {inicio} - {fin}";

function replaceTokenAll(source: string, token: string, value: string): string {
  return source.split(token).join(value);
}

export const CalendarAlertsTab: React.FC<CalendarAlertsTabProps> = ({
  shifts,
  rules,
  settings,
  onUpdateRules,
  onUpdateSettings
}) => {
  const [workerUrl, setWorkerUrl] = useState<string>(settings.workerUrl || "");
  const [apiSecret, setApiSecret] = useState<string>(settings.apiSecret || "");
  const [chatId1, setChatId1] = useState<string>(settings.chatId1 || "");
  const [chatId2, setChatId2] = useState<string>(settings.chatId2 || "");
  const [googleClientId, setGoogleClientId] = useState<string>(
    settings.googleClientId || ""
  );
  const [selectedCalId, setSelectedCalId] = useState<string>(
    settings.googleCalendarId || "primary"
  );
  const [newCalName, setNewCalName] = useState<string>("Cuadrante Repsol");

  const [googleToken, setGoogleToken] = useState<string>("");
  const [googleCalendars, setGoogleCalendars] = useState<GoogleCalEntry[]>([
    { id: "primary", summary: "Calendario principal" }
  ]);
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);

  const [ruleKind, setRuleKind] = useState<AlertRuleKind>("days_before");
  const [exactDate, setExactDate] = useState<string>("2026-12-17");
  const [daysBefore, setDaysBefore] = useState<number>(1);
  const [fixedTime, setFixedTime] = useState<string>("14:00");
  const [minutesBefore, setMinutesBefore] = useState<number>(30);
  const [shiftScope, setShiftScope] = useState<AlertShiftScope>("all");
  const [chatTarget, setChatTarget] = useState<AlertChatTarget>("both");
  const [template, setTemplate] = useState<string>(DEFAULT_TEMPLATE);

  useEffect(() => {
    setWorkerUrl(settings.workerUrl || "");
    setApiSecret(settings.apiSecret || "");
    setChatId1(settings.chatId1 || "");
    setChatId2(settings.chatId2 || "");
    setGoogleClientId(settings.googleClientId || "");
    if (settings.googleCalendarId) {
      setSelectedCalId(settings.googleCalendarId);
    }
  }, [settings]);

  const activeShifts = useMemo(
    () => shifts.filter(s => s.selected !== false),
    [shifts]
  );

  const persistConnectionSettings = (): RepsolSettings => {
    const next: RepsolSettings = {
      ...settings,
      workerUrl: workerUrl.trim(),
      apiSecret: apiSecret.trim(),
      chatId1: chatId1.trim(),
      chatId2: chatId2.trim(),
      googleClientId: googleClientId.trim(),
      googleCalendarId: selectedCalId || "primary"
    };
    onUpdateSettings(next, false);
    return next;
  };

  const handleDownloadIcs = () => {
    const list = activeShifts.length > 0 ? activeShifts : shifts;
    const icsContent = buildSingleCalendarWithDayBadgesIcs(
      "Cuadrante Repsol",
      list,
      settings.profileLabel || "REPSOL",
      settings.colors
    );
    const blob = new Blob([icsContent], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "cuadrante_repsol.ics";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setStatusMsg(`Descargado cuadrante_repsol.ics con ${list.length} turnos y marcas de día.`);
  };

  const handleConnectGoogle = async () => {
    setBusy(true);
    setStatusMsg("Conectando con Google Calendar...");
    try {
      const nextCfg = persistConnectionSettings();
      const token = await requestGoogleCalendarToken(nextCfg.googleClientId || "");
      setGoogleToken(token);
      const list = await listWritableGoogleCalendars(token);
      const combined =
        list.length > 0
          ? list
          : [{ id: "primary", summary: "Calendario principal" }];
      setGoogleCalendars(combined);

      const currentExists = combined.some(c => c.id === selectedCalId);
      const chosen = currentExists ? selectedCalId : combined[0].id;
      setSelectedCalId(chosen);
      onUpdateSettings({ ...nextCfg, googleCalendarId: chosen }, false);
      setStatusMsg(
        `Conectado. Selecciona o crea el calendario destino (${combined.length} disponibles).`
      );
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Error al conectar con Google Calendar."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCreateGoogleCalendar = async () => {
    const cleanName = newCalName.trim() || "Cuadrante Repsol";
    setBusy(true);
    setStatusMsg(`Creando calendario "${cleanName}"...`);
    try {
      let token = googleToken;
      if (!token) {
        const nextCfg = persistConnectionSettings();
        token = await requestGoogleCalendarToken(nextCfg.googleClientId || "");
        setGoogleToken(token);
      }
      const created = await createGoogleCalendar(token, cleanName);
      const updatedList = [...googleCalendars.filter(c => c.id !== created.id), created];
      setGoogleCalendars(updatedList);
      setSelectedCalId(created.id);
      onUpdateSettings(
        {
          ...settings,
          workerUrl: workerUrl.trim(),
          apiSecret: apiSecret.trim(),
          chatId1: chatId1.trim(),
          chatId2: chatId2.trim(),
          googleClientId: googleClientId.trim(),
          googleCalendarId: created.id
        },
        false
      );
      setStatusMsg(`Calendario "${created.summary}" creado y seleccionado.`);
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "No se pudo crear el calendario."
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePushAdditiveToGoogle = async () => {
    setBusy(true);
    setStatusMsg("Añadiendo eventos nuevos sin duplicar ni borrar anteriores...");
    try {
      const nextCfg = persistConnectionSettings();
      let token = googleToken;
      if (!token) {
        token = await requestGoogleCalendarToken(nextCfg.googleClientId || "");
        setGoogleToken(token);
      }
      const targetId = selectedCalId || nextCfg.googleCalendarId || "primary";
      const list = activeShifts.length > 0 ? activeShifts : shifts;
      const result = await pushShiftsAdditiveToGoogle(token, targetId, list);
      setStatusMsg(
        `Sincronizado sin duplicados: ${result.added} añadidos, ${result.skipped} ya existentes respetados.`
      );
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Error al sincronizar con Google Calendar."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSyncWorker = async (mode: "sync" | "test") => {
    setBusy(true);
    setStatusMsg(
      mode === "test"
        ? "Enviando mensaje de prueba por Telegram..."
        : "Sincronizando turnos y reglas con la nube..."
    );
    const nextCfg = persistConnectionSettings();
    const res = await syncRosterToWorker(nextCfg, shifts, rules, mode);
    setStatusMsg(res.message);
    setBusy(false);
  };

  const handleAddRule = () => {
    const created: RepsolAlertRule = {
      id: `rule-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      enabled: true,
      kind: ruleKind,
      exactDate: ruleKind === "exact_datetime" ? exactDate : undefined,
      daysBefore: ruleKind === "days_before" ? Math.max(1, Number(daysBefore || 1)) : undefined,
      fixedTime: ruleKind !== "minutes_before" ? fixedTime : undefined,
      minutesBefore:
        ruleKind === "minutes_before" ? Math.max(5, Number(minutesBefore || 30)) : undefined,
      shiftScope,
      chatTarget,
      template: (template || DEFAULT_TEMPLATE).trim()
    };
    const nextRules = [...rules, created];
    onUpdateRules(nextRules);
    setStatusMsg("Regla añadida. Pulsa 'Guardar y Sincronizar' para enviarla al bot.");
  };

  const previewHtml = useMemo(() => {
    const sample = activeShifts[0] || shifts[0];
    const whenText =
      ruleKind === "minutes_before"
        ? "Hoy"
        : ruleKind === "exact_datetime"
        ? "Hoy"
        : Number(daysBefore || 1) === 1
        ? "Mañana"
        : `En ${daysBefore} días`;
    const dateDetail =
      ruleKind === "minutes_before"
        ? ""
        : sample
        ? `${sample.dayName.toLowerCase()} ${sample.dateEs || formatDateEs(sample.date)}`
        : "jueves 17/12/2026";
    const shiftUpper = (sample?.shiftUpper || sample?.kind || "TARDE").toUpperCase();
    const startVal = sample?.startTime || "14:00";
    const endVal = sample?.endTime || "22:00";

    let output = template || DEFAULT_TEMPLATE;
    output = replaceTokenAll(output, "{cuando}", whenText);
    output = replaceTokenAll(output, "{fecha_detalle}", dateDetail);
    output = replaceTokenAll(output, "{turno}", shiftUpper);
    output = replaceTokenAll(output, "{inicio}", startVal);
    output = replaceTokenAll(output, "{fin}", endVal);
    output = replaceTokenAll(output, "{fecha}", sample?.dateEs || "17/12/2026");
    return output;
  }, [template, ruleKind, daysBefore, activeShifts, shifts]);

  return (
    <div>
      <div className="card">
        <h2>Calendario Único en Google Calendar y .ICS</h2>
        <p className="card-desc">
          Los avisos de Telegram salen directamente de tus turnos guardados, sin depender
          de varios calendarios. Selecciona o crea <strong>un calendario</strong> en Google
          Calendar o descarga el <code>.ics</code> añadiendo solo novedades sin borrar lo que
          ya tenías.
        </p>

        <div className="grid-form">
          <div className="field">
            <label htmlFor="repsolGcalClientId">Google OAuth Client ID (opcional)</label>
            <input
              id="repsolGcalClientId"
              type="text"
              value={googleClientId}
              onChange={e => setGoogleClientId(e.target.value)}
              placeholder="xxxx.apps.googleusercontent.com"
            />
          </div>
          <div className="field">
            <label htmlFor="repsolGcalSelect">Calendario de Google seleccionado</label>
            <select
              id="repsolGcalSelect"
              value={selectedCalId}
              onChange={e => {
                const val = e.target.value;
                setSelectedCalId(val);
                onUpdateSettings({ ...settings, googleCalendarId: val }, false);
              }}
            >
              {googleCalendars.map(cal => (
                <option key={cal.id} value={cal.id}>
                  {cal.summary}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="repsolNewCalName">Crear calendario nuevo</label>
            <input
              id="repsolNewCalName"
              type="text"
              value={newCalName}
              onChange={e => setNewCalName(e.target.value)}
              placeholder="Nombre del calendario"
            />
          </div>
        </div>

        <div className="actions">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={busy}
            onClick={handleConnectGoogle}
          >
            Conectar Google Calendar
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={busy}
            onClick={handleCreateGoogleCalendar}
          >
            + Crear calendario
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={busy}
            onClick={handlePushAdditiveToGoogle}
          >
            Añadir novedades sin duplicar
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={busy}
            onClick={handleDownloadIcs}
          >
            Descargar .ics
          </button>
        </div>
      </div>

      <div className="card">
        <h2>Avisos Telegram (Worker + KV)</h2>
        <p className="card-desc">
          Configura el destino y las reglas para recibir tus avisos en Telegram en zona
          horaria <code>Europe/Madrid</code>. Siempre se envía <code>{`{turno}`}</code> en
          MAYÚSCULAS.
        </p>

        <div className="grid-form">
          <div className="field">
            <label htmlFor="repsolWorkerUrl">URL del Worker</label>
            <input
              id="repsolWorkerUrl"
              type="url"
              value={workerUrl}
              onChange={e => setWorkerUrl(e.target.value)}
              placeholder="https://tu-worker.workers.dev"
            />
          </div>
          <div className="field">
            <label htmlFor="repsolApiSecret">Clave de sincronización</label>
            <input
              id="repsolApiSecret"
              type="password"
              value={apiSecret}
              onChange={e => setApiSecret(e.target.value)}
              placeholder="Clave secreta"
            />
          </div>
          <div className="field">
            <label htmlFor="repsolChat1">Chat ID 1</label>
            <input
              id="repsolChat1"
              type="text"
              value={chatId1}
              onChange={e => setChatId1(e.target.value)}
              placeholder="Ej: 123456789"
            />
          </div>
          <div className="field">
            <label htmlFor="repsolChat2">Chat ID 2 (opcional)</label>
            <input
              id="repsolChat2"
              type="text"
              value={chatId2}
              onChange={e => setChatId2(e.target.value)}
              placeholder="Opcional"
            />
          </div>
        </div>

        <div className="actions">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={busy}
            onClick={() => handleSyncWorker("sync")}
          >
            Guardar y Sincronizar con Telegram
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            disabled={busy}
            onClick={() => handleSyncWorker("test")}
          >
            Enviar prueba ahora
          </button>
        </div>

        <div style={{ marginTop: 16 }}>
          <h3>Reglas activas ({rules.length})</h3>
          {rules.map(r => (
            <div
              key={r.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
                padding: "8px 10px",
                border: "1px solid var(--border)",
                borderRadius: 10,
                marginBottom: 8,
                background: "var(--bg)"
              }}
            >
              <div style={{ fontSize: "0.84rem" }}>
                <strong>
                  {r.kind === "minutes_before"
                    ? `${r.minutesBefore} min antes`
                    : r.kind === "exact_datetime"
                    ? `${formatDateEs(r.exactDate || "")} · ${r.fixedTime}h`
                    : `${r.daysBefore || 1} día(s) antes · ${r.fixedTime}h`}
                </strong>{" "}
                · Destino: <code>{r.chatTarget}</code>
              </div>
              <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                <input
                  type="checkbox"
                  checked={r.enabled}
                  onChange={() => {
                    onUpdateRules(
                      rules.map(item =>
                        item.id === r.id ? { ...item, enabled: !item.enabled } : item
                      )
                    );
                  }}
                />
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() =>
                    onUpdateRules(rules.filter(item => item.id !== r.id))
                  }
                >
                  Quitar
                </button>
              </div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: 14 }}>
          <h3>Nueva regla de aviso</h3>
          <div className="grid-form">
            <div className="field">
              <label htmlFor="repsolRuleKind">Tipo de aviso</label>
              <select
                id="repsolRuleKind"
                value={ruleKind}
                onChange={e => setRuleKind(e.target.value as AlertRuleKind)}
              >
                <option value="days_before">X días antes a hora fija</option>
                <option value="minutes_before">Minutos antes del inicio</option>
                <option value="exact_datetime">Fecha y hora exactas</option>
              </select>
            </div>
            {ruleKind === "exact_datetime" && (
              <div className="field">
                <label htmlFor="repsolExactDate">Fecha exacta</label>
                <input
                  id="repsolExactDate"
                  type="date"
                  value={exactDate}
                  onChange={e => setExactDate(e.target.value)}
                />
              </div>
            )}
            {ruleKind === "days_before" && (
              <div className="field">
                <label htmlFor="repsolDaysBefore">Días antes</label>
                <input
                  id="repsolDaysBefore"
                  type="number"
                  min={1}
                  max={365}
                  value={daysBefore}
                  onChange={e => setDaysBefore(Number(e.target.value || 1))}
                />
              </div>
            )}
            {ruleKind !== "minutes_before" && (
              <div className="field">
                <label htmlFor="repsolFixedTime">Hora de envío</label>
                <input
                  id="repsolFixedTime"
                  type="time"
                  value={fixedTime}
                  onChange={e => setFixedTime(e.target.value)}
                />
              </div>
            )}
            {ruleKind === "minutes_before" && (
              <div className="field">
                <label htmlFor="repsolMinsBefore">Minutos antes</label>
                <input
                  id="repsolMinsBefore"
                  type="number"
                  min={5}
                  max={720}
                  step={5}
                  value={minutesBefore}
                  onChange={e => setMinutesBefore(Number(e.target.value || 30))}
                />
              </div>
            )}
            <div className="field">
              <label htmlFor="repsolShiftScope">Filtro de turnos</label>
              <select
                id="repsolShiftScope"
                value={shiftScope}
                onChange={e => setShiftScope(e.target.value as AlertShiftScope)}
              >
                <option value="all">Todos los turnos activos</option>
                <option value="morning">Solo MAÑANA</option>
                <option value="afternoon">Solo TARDE</option>
                <option value="highlighted">Solo destacados</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="repsolChatTarget">Destinatarios</label>
              <select
                id="repsolChatTarget"
                value={chatTarget}
                onChange={e => setChatTarget(e.target.value as AlertChatTarget)}
              >
                <option value="both">Chat ID 1 y Chat ID 2</option>
                <option value="chat1">Solo Chat ID 1</option>
                <option value="chat2">Solo Chat ID 2</option>
              </select>
            </div>
          </div>

          <div className="field" style={{ marginTop: 10 }}>
            <label htmlFor="repsolRuleTemplate">Mensaje de Telegram</label>
            <textarea
              id="repsolRuleTemplate"
              rows={4}
              value={template}
              onChange={e => setTemplate(e.target.value)}
            />
          </div>

          <div className="note">
            <strong>Vista previa:</strong>
            <div
              style={{
                marginTop: 6,
                padding: 10,
                borderRadius: 10,
                background: "#0b141a",
                border: "1px solid var(--border)",
                whiteSpace: "pre-line",
                color: "#ffffff"
              }}
              dangerouslySetInnerHTML={{ __html: previewHtml }}
            />
          </div>

          <div className="actions">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={handleAddRule}
            >
              + Añadir regla
            </button>
          </div>
        </div>

        {statusMsg && <p className="note">{statusMsg}</p>}
      </div>
    </div>
  );
};

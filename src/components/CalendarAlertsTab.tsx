// Cuadrante Repsol PWA - Version: v0.2.2 - src/components/CalendarAlertsTab.tsx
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
  formatDateEs,
  REPSOL_PRESET_TEMPLATES
} from "../utils/rosterHelpers";

interface CalendarAlertsTabProps {
  shifts: RepsolShift[];
  rules: RepsolAlertRule[];
  settings: RepsolSettings;
  onUpdateRules: (nextRules: RepsolAlertRule[]) => void;
  onUpdateSettings: (nextSettings: RepsolSettings, syncNow?: boolean) => void;
}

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
  const [selectedCalId, setSelectedCalId] = useState<string>(
    settings.googleCalendarId || ""
  );
  const [newCalName, setNewCalName] = useState<string>("Cuadrante Repsol");
  const [googleToken, setGoogleToken] = useState<string>("");
  const [googleCalendars, setGoogleCalendars] = useState<GoogleCalEntry[]>([]);
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);

  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleKind, setRuleKind] = useState<AlertRuleKind>("days_before");
  const [exactDate, setExactDate] = useState<string>("2026-12-17");
  const [daysBefore, setDaysBefore] = useState<number>(1);
  const [fixedTime, setFixedTime] = useState<string>("14:00");
  const [minutesBefore, setMinutesBefore] = useState<number>(30);
  const [shiftScope, setShiftScope] = useState<AlertShiftScope>("all");
  const [chatTarget, setChatTarget] = useState<AlertChatTarget>("both");
  const [template, setTemplate] = useState<string>(REPSOL_PRESET_TEMPLATES[0].html);

  useEffect(() => {
    setSelectedCalId(settings.googleCalendarId || "");
  }, [settings.googleCalendarId]);

  const activeShifts = useMemo(
    () => shifts.filter(s => s.selected !== false),
    [shifts]
  );

  const handleDownloadIcs = () => {
    const list = activeShifts.length > 0 ? activeShifts : shifts;
    const icsContent = buildSingleCalendarWithDayBadgesIcs(
      newCalName.trim() || "Cuadrante Repsol",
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
    setStatusMsg(
      `Descargado cuadrante_repsol.ics con ${list.length} turnos y marcas de día.`
    );
  };

  const ensureGoogleCalendarsLoaded = async (): Promise<{
    token: string;
    calendars: GoogleCalEntry[];
  }> => {
    let token = googleToken;
    if (!token) {
      token = await requestGoogleCalendarToken(settings.googleClientId || "");
      setGoogleToken(token);
    }
    const list = await listWritableGoogleCalendars(token);
    setGoogleCalendars(list);
    return { token, calendars: list };
  };

  const handleConnectAndSelect = async () => {
    setBusy(true);
    setStatusMsg("Conectando con Google Calendar...");
    try {
      const { calendars } = await ensureGoogleCalendarsLoaded();
      if (calendars.length === 0) {
        setStatusMsg(
          "No hay calendarios de escritura. Pulsa 'Crear calendario nuevo' para crear uno."
        );
      } else {
        const chosen = calendars.some(c => c.id === selectedCalId)
          ? selectedCalId
          : calendars[0].id;
        setSelectedCalId(chosen);
        onUpdateSettings({ ...settings, googleCalendarId: chosen }, false);
        setStatusMsg(
          `Seleccionado calendario de Google (${calendars.length} disponibles).`
        );
      }
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Error al conectar con Google Calendar."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleCreateCalendar = async () => {
    const cleanName = newCalName.trim() || "Cuadrante Repsol";
    setBusy(true);
    setStatusMsg(`Creando calendario "${cleanName}"...`);
    try {
      let token = googleToken;
      if (!token) {
        token = await requestGoogleCalendarToken(settings.googleClientId || "");
        setGoogleToken(token);
      }
      const created = await createGoogleCalendar(token, cleanName);
      const nextList = [...googleCalendars.filter(c => c.id !== created.id), created];
      setGoogleCalendars(nextList);
      setSelectedCalId(created.id);
      onUpdateSettings({ ...settings, googleCalendarId: created.id }, false);
      setStatusMsg(`Calendario "${created.summary}" creado y seleccionado.`);
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "No se pudo crear el calendario."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSyncSingleCalendarAdditive = async () => {
    setBusy(true);
    setStatusMsg("Preparando calendario único sin duplicar...");
    try {
      let token = googleToken;
      if (!token) {
        token = await requestGoogleCalendarToken(settings.googleClientId || "");
        setGoogleToken(token);
      }

      let targetId = selectedCalId || settings.googleCalendarId || "";
      if (!targetId) {
        const cleanName = newCalName.trim() || "Cuadrante Repsol";
        const created = await createGoogleCalendar(token, cleanName);
        targetId = created.id;
        setGoogleCalendars(prev => [...prev.filter(c => c.id !== created.id), created]);
        setSelectedCalId(created.id);
        onUpdateSettings({ ...settings, googleCalendarId: created.id }, false);
      }

      const list = activeShifts.length > 0 ? activeShifts : shifts;
      const result = await pushShiftsAdditiveToGoogle(token, targetId, list);
      setStatusMsg(
        `Calendario único actualizado sin duplicados: ${result.added} añadidos, ${result.skipped} ya existentes respetados.`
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
    const res = await syncRosterToWorker(settings, shifts, rules, mode);
    setStatusMsg(res.message);
    setBusy(false);
  };

  const startEditRule = (r: RepsolAlertRule) => {
    setEditingRuleId(r.id);
    setRuleKind(r.kind);
    setExactDate(r.exactDate || "2026-12-17");
    setDaysBefore(r.daysBefore || 1);
    setFixedTime(r.fixedTime || "14:00");
    setMinutesBefore(r.minutesBefore || 30);
    setShiftScope(r.shiftScope);
    setChatTarget(r.chatTarget);
    setTemplate(r.template);
  };

  const resetRuleEditor = () => {
    setEditingRuleId(null);
    setRuleKind("days_before");
    setDaysBefore(1);
    setFixedTime("14:00");
    setMinutesBefore(30);
    setShiftScope("all");
    setChatTarget("both");
    setTemplate(REPSOL_PRESET_TEMPLATES[0].html);
  };

  const handleSaveRule = () => {
    const built: RepsolAlertRule = {
      id:
        editingRuleId ||
        `rule-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      enabled: true,
      kind: ruleKind,
      exactDate: ruleKind === "exact_datetime" ? exactDate : undefined,
      daysBefore:
        ruleKind === "days_before" ? Math.max(1, Number(daysBefore || 1)) : undefined,
      fixedTime: ruleKind !== "minutes_before" ? fixedTime : undefined,
      minutesBefore:
        ruleKind === "minutes_before"
          ? Math.max(5, Number(minutesBefore || 30))
          : undefined,
      shiftScope,
      chatTarget,
      template: (template || REPSOL_PRESET_TEMPLATES[0].html).trim()
    };

    const nextRules = editingRuleId
      ? rules.map(item => (item.id === editingRuleId ? built : item))
      : [...rules, built];

    onUpdateRules(nextRules);
    setStatusMsg(
      editingRuleId
        ? "Regla editada. Pulsa 'Sincronizar con Telegram' para enviarla."
        : "Regla añadida. Pulsa 'Sincronizar con Telegram' para enviarla."
    );
    resetRuleEditor();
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
    const shiftUpper = (sample?.shiftUpper || sample?.kind || "TURNO TARDE").toUpperCase();
    const startVal = sample?.startTime || "14:00";
    const endVal = sample?.endTime || "22:00";

    let output = template || REPSOL_PRESET_TEMPLATES[0].html;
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
        <h2>Calendario Único (Seleccionar o Crear) y .ICS</h2>
        <p className="card-desc">
          O seleccionas un calendario de Google existente o creas uno nuevo. Si no hay
          ninguno seleccionado al sincronizar, se creará automáticamente y se añadirán solo
          eventos nuevos sin duplicar ni borrar eventos previos.
        </p>

        <div className="grid-form">
          <div className="field">
            <label htmlFor="repsolGcalSelect">
              1. Seleccionar calendario existente
            </label>
            <select
              id="repsolGcalSelect"
              value={selectedCalId}
              onChange={e => {
                const val = e.target.value;
                setSelectedCalId(val);
                onUpdateSettings({ ...settings, googleCalendarId: val }, false);
              }}
            >
              <option value="">
                -- Sin seleccionar (se creará uno nuevo si no eliges) --
              </option>
              {googleCalendars.map(cal => (
                <option key={cal.id} value={cal.id}>
                  {cal.summary}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label htmlFor="repsolNewCalName">
              2. O nombre para crear calendario nuevo
            </label>
            <input
              id="repsolNewCalName"
              type="text"
              value={newCalName}
              onChange={e => setNewCalName(e.target.value)}
              placeholder="Cuadrante Repsol"
            />
          </div>
        </div>

        <div className="actions">
          <button
            type="button"
            className="btn btn-sm"
            disabled={busy}
            onClick={handleConnectAndSelect}
          >
            Conectar y listar calendarios
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={busy}
            onClick={handleCreateCalendar}
          >
            + Crear calendario nuevo
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={busy}
            onClick={handleSyncSingleCalendarAdditive}
          >
            Sincronizar calendario único sin duplicados
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={busy}
            onClick={handleDownloadIcs}
          >
            Descargar .ics
          </button>
        </div>
      </div>

      <div className="card">
        <h2>Avisos Telegram (Reglas Editables y Plantillas)</h2>
        <p className="card-desc">
          Los avisos de Telegram salen directamente de tus turnos guardados en zona{" "}
          <code>Europe/Madrid</code>, enviando siempre <code>{`{turno}`}</code> en
          MAYÚSCULAS.
        </p>

        <div className="actions" style={{ marginTop: 0, marginBottom: 14 }}>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={busy}
            onClick={() => handleSyncWorker("sync")}
          >
            Sincronizar con Telegram
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={busy}
            onClick={() => handleSyncWorker("test")}
          >
            Enviar prueba ahora
          </button>
        </div>

        <h3>Reglas configuradas ({rules.length})</h3>
        {rules.map(r => (
          <div
            key={r.id}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
              padding: "8px 10px",
              border: "1px solid var(--border)",
              borderRadius: 10,
              marginBottom: 8,
              background: "var(--surface-soft)"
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
              · Filtro: <code>{r.shiftScope}</code> · Destino: <code>{r.chatTarget}</code>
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
                className="btn btn-sm"
                onClick={() => startEditRule(r)}
              >
                Editar
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  if (editingRuleId === r.id) resetRuleEditor();
                  onUpdateRules(rules.filter(item => item.id !== r.id));
                }}
              >
                Quitar
              </button>
            </div>
          </div>
        ))}

        <div style={{ marginTop: 14 }}>
          <h3>{editingRuleId ? "Editando regla seleccionada" : "Nueva regla de aviso"}</h3>

          <div className="field" style={{ marginBottom: 10 }}>
            <label htmlFor="repsolPresetSelect">
              Cargar plantilla de mensaje (de vuestra aplicación)
            </label>
            <select
              id="repsolPresetSelect"
              value=""
              onChange={e => {
                const chosen = REPSOL_PRESET_TEMPLATES.find(
                  p => p.id === e.target.value
                );
                if (chosen) setTemplate(chosen.html);
              }}
            >
              <option value="">-- Elegir plantilla predefinida --</option>
              {REPSOL_PRESET_TEMPLATES.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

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
            <label htmlFor="repsolRuleTemplate">Mensaje HTML de Telegram</label>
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
              onClick={handleSaveRule}
            >
              {editingRuleId ? "Guardar cambios de regla" : "+ Añadir regla"}
            </button>
            {editingRuleId && (
              <button
                type="button"
                className="btn btn-sm"
                onClick={resetRuleEditor}
              >
                Cancelar edición
              </button>
            )}
          </div>
        </div>

        {statusMsg && <p className="note">{statusMsg}</p>}
      </div>
    </div>
  );
};

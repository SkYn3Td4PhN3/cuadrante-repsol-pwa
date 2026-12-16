// Cuadrante Repsol PWA - Version: v0.2.5 - src/components/AlertsTab.tsx
import React, { useMemo, useState } from "react";
import {
  AlertChatTarget,
  AlertRuleKind,
  AlertShiftScope,
  RepsolAlertRule,
  RepsolSettings,
  RepsolShift
} from "../types/roster";
import { syncRosterToWorker } from "../services/workerClient";
import { formatDateEs, REPSOL_PRESET_TEMPLATES } from "../utils/rosterHelpers";

interface AlertsTabProps {
  shifts: RepsolShift[];
  rules: RepsolAlertRule[];
  settings: RepsolSettings;
  onUpdateRules: (nextRules: RepsolAlertRule[]) => void;
}

function replaceTokenAll(source: string, token: string, value: string): string {
  return source.split(token).join(value);
}

export const AlertsTab: React.FC<AlertsTabProps> = ({
  shifts,
  rules,
  settings,
  onUpdateRules
}) => {
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [busy, setBusy] = useState<boolean>(false);

  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [ruleKind, setRuleKind] = useState<AlertRuleKind>("days_before");
  const [exactDate, setExactDate] = useState<string>("2026-12-18");
  const [daysBefore, setDaysBefore] = useState<number>(1);
  const [fixedTime, setFixedTime] = useState<string>("14:00");
  const [minutesBefore, setMinutesBefore] = useState<number>(30);
  const [shiftScope, setShiftScope] = useState<AlertShiftScope>("all");
  const [chatTarget, setChatTarget] = useState<AlertChatTarget>("both");
  const [template, setTemplate] = useState<string>(REPSOL_PRESET_TEMPLATES[0].html);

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
    setExactDate(r.exactDate || "2026-12-18");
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
    const sample = shifts.find(
      s =>
        s.selected !== false &&
        String(s.ownerLabel || "").trim().toUpperCase() ===
          String(settings.profileLabel || "ADYNA").trim().toUpperCase()
    ) || shifts[0];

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
        : "viernes 18/12/2026";
    const shiftUpper = (sample?.shiftUpper || sample?.kind || "TURNO MAÑANA").toUpperCase();
    const startVal = sample?.startTime || "06:30";
    const endVal = sample?.endTime || "14:30";

    let output = template || REPSOL_PRESET_TEMPLATES[0].html;
    output = replaceTokenAll(output, "{cuando}", whenText);
    output = replaceTokenAll(output, "{fecha_detalle}", dateDetail);
    output = replaceTokenAll(output, "{turno}", shiftUpper);
    output = replaceTokenAll(output, "{inicio}", startVal);
    output = replaceTokenAll(output, "{fin}", endVal);
    output = replaceTokenAll(output, "{fecha}", sample?.dateEs || "18/12/2026");
    return output;
  }, [template, ruleKind, daysBefore, shifts, settings.profileLabel]);

  return (
    <div className="card">
      <h2>Avisos Telegram (Reglas y Plantillas)</h2>
      <p className="card-desc">
        Los avisos salen directamente de tus turnos guardados en <code>Europe/Madrid</code>,
        enviando siempre <code>{`{turno}`}</code> en MAYÚSCULAS.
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
            padding: "9px 11px",
            border: "1px solid var(--border)",
            borderRadius: 10,
            marginBottom: 8,
            background: "var(--surface-soft)"
          }}
        >
          <div style={{ fontSize: "0.85rem" }}>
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
        <h3>{editingRuleId ? "Editando regla" : "Nueva regla de aviso"}</h3>

        <div className="field" style={{ marginBottom: 10 }}>
          <label htmlFor="repsolPresetSelect">
            Plantillas de mensaje (✨ Tarjeta clara / ⚡ Aviso rápido / 📌 Destacado)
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
            <option value="">-- Elegir plantilla de mensaje --</option>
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
            <button type="button" className="btn btn-sm" onClick={resetRuleEditor}>
              Cancelar edición
            </button>
          )}
        </div>
      </div>

      {statusMsg && <p className="note">{statusMsg}</p>}
    </div>
  );
};

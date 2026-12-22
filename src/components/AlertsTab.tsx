// Cuadrante Repsol PWA - Version: v0.3.20 - src/components/AlertsTab.tsx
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
import {
  formatDateEs,
  getMadridNow,
  isShiftPastInMadrid,
  REPSOL_PRESET_TEMPLATES
} from "../utils/rosterHelpers";

interface AlertsTabProps {
  shifts: RepsolShift[];
  rules: RepsolAlertRule[];
  settings: RepsolSettings;
  onUpdateRules: (nextRules: RepsolAlertRule[]) => void;
  onPullFromWorker?: () => void;
}

const VARIABLE_TOKENS = [
  "{cuando}",
  "{fecha_detalle}",
  "{turno}",
  "{inicio}",
  "{fin}",
  "{fecha}"
];

const FORMAT_SNIPPETS: Array<{ label: string; snippet: string }> = [
  { label: "B Negrita", snippet: "<b>texto</b>" },
  { label: "I Cursiva", snippet: "<i>texto</i>" },
  { label: "U Subrayado", snippet: "<u>texto</u>" },
  { label: "S Tachado", snippet: "<s>texto</s>" },
  { label: "Código", snippet: "<code>texto</code>" },
  { label: "• Viñeta", snippet: "• " },
  { label: "▸ Viñeta 2", snippet: "▸ " },
  { label: "🗓️", snippet: "🗓️" },
  { label: "🕒", snippet: "🕒" },
  { label: "⚡", snippet: "⚡" },
  { label: "📌", snippet: "📌" },
  { label: "✅", snippet: "✅" }
];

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
  const [ruleKind, setRuleKind] = useState<AlertRuleKind>("exact_datetime");
  const [exactDate, setExactDate] = useState<string>("2026-12-01");
  const [daysBefore, setDaysBefore] = useState<number>(1);
  const [fixedTime, setFixedTime] = useState<string>("14:00");
  const [minutesBefore, setMinutesBefore] = useState<number>(30);
  const [shiftScope, setShiftScope] = useState<AlertShiftScope>("all");
  const [chatTarget, setChatTarget] = useState<AlertChatTarget>("both");
  const [repeatMode, setRepeatMode] = useState<string>(
    "Cada vez que haya turno seleccionado"
  );
  const [bubbleStyle, setBubbleStyle] = useState<"blue" | "dark">("blue");
  const [template, setTemplate] = useState<string>(REPSOL_PRESET_TEMPLATES[0].html);

  const activeUpcomingShifts = useMemo(() => {
    const nowInfo = getMadridNow();
    const targetOwner = String(settings.profileLabel || "ADYNA")
      .trim()
      .toUpperCase();
    return shifts
      .filter(
        s =>
          s.selected !== false &&
          !s.struck &&
          s.status !== "baja" &&
          !isShiftPastInMadrid(s, nowInfo) &&
          String(s.ownerLabel || "")
            .trim()
            .toUpperCase() === targetOwner
      )
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [shifts, settings.profileLabel]);

  const insertIntoTemplate = (textToInsert: string) => {
    setTemplate(prev => {
      const needsSpace =
        prev.length > 0 && !prev.endsWith(" ") && !prev.endsWith("\n");
      return `${prev}${needsSpace ? " " : ""}${textToInsert}`;
    });
  };

  const handleSyncWorker = async (mode: "sync" | "test") => {
    setBusy(true);
    setStatusMsg(
      mode === "test"
        ? "Enviando mensaje de prueba por Telegram..."
        : "Sincronizando turnos y reglas con la nube..."
    );
    const activeShiftsForCloud = shifts.filter(s => !s.struck && s.status !== "baja");
    const res = await syncRosterToWorker(settings, activeShiftsForCloud, rules, mode);
    setStatusMsg(res.message);
    setBusy(false);
  };

  const startEditRule = (r: RepsolAlertRule) => {
    setEditingRuleId(r.id);
    setRuleKind(r.kind);
    setExactDate(r.exactDate || "2026-12-01");
    setDaysBefore(r.daysBefore || 1);
    setFixedTime(r.fixedTime || "14:00");
    setMinutesBefore(r.minutesBefore || 30);
    setShiftScope(r.shiftScope);
    setChatTarget(r.chatTarget);
    setTemplate(r.template);
  };

  const resetRuleEditor = () => {
    setEditingRuleId(null);
    setRuleKind("exact_datetime");
    setExactDate("2026-12-01");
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
    setStatusMsg(editingRuleId ? "Regla actualizada." : "Regla añadida.");
    resetRuleEditor();
  };

  const previewHtml = useMemo(() => {
    const whenText =
      ruleKind === "minutes_before"
        ? "Hoy"
        : ruleKind === "exact_datetime"
        ? "Hoy"
        : Number(daysBefore || 1) === 1
        ? "Mañana"
        : `En ${daysBefore} días`;
    const dateDetail = ruleKind === "minutes_before" ? "" : "lunes 30/11/2026";
    const shiftUpper = "TARDE";
    const startVal = "14:30";
    const endVal = "22:30";

    let output = template || REPSOL_PRESET_TEMPLATES[0].html;
    output = replaceTokenAll(output, "{cuando}", whenText);
    output = replaceTokenAll(output, "{fecha_detalle}", dateDetail);
    output = replaceTokenAll(output, "{turno}", shiftUpper);
    output = replaceTokenAll(output, "{inicio}", startVal);
    output = replaceTokenAll(output, "{fin}", endVal);
    output = replaceTokenAll(output, "{fecha}", "30/11/2026");
    return output;
  }, [template, ruleKind, daysBefore]);

  return (
    <div>
      <div className="card">
        <div className="toolbar-row">
          <h2>Añadir o editar regla de aviso</h2>
          <div className="actions-inline">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busy}
              onClick={() => handleSyncWorker("sync")}
            >
              Sincronizar nube
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={busy}
              onClick={() => handleSyncWorker("test")}
            >
              Enviar prueba
            </button>
          </div>
        </div>

        <div className="grid-form">
          <div className="field">
            <label htmlFor="repsolRuleKind">Tipo de regla</label>
            <select
              id="repsolRuleKind"
              value={ruleKind}
              onChange={e => setRuleKind(e.target.value as AlertRuleKind)}
            >
              <option value="exact_datetime">Fecha y hora exactas</option>
              <option value="days_before">X días antes a hora fija</option>
              <option value="minutes_before">Minutos antes del inicio</option>
            </select>
          </div>

          {ruleKind === "exact_datetime" && (
            <div className="field">
              <label htmlFor="repsolExactDate">Fecha exacta del aviso</label>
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
              <label htmlFor="repsolFixedTime">
                Hora exacta de envío (Europe/Madrid)
              </label>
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
              <label htmlFor="repsolMinsBefore">Minutos antes del inicio</label>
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
            <label htmlFor="repsolShiftScope">
              Turnos de {settings.profileLabel} a los que aplica
            </label>
            <select
              id="repsolShiftScope"
              value={shiftScope}
              onChange={e => setShiftScope(e.target.value as AlertShiftScope)}
            >
              <option value="all">Todos los turnos seleccionados</option>
              <option value="morning">Solo turnos de MAÑANA</option>
              <option value="afternoon">Solo turnos de TARDE</option>
              <option value="highlighted">Solo turnos destacados</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="repsolChatTarget">Destinatarios Telegram de esta regla</label>
            <select
              id="repsolChatTarget"
              value={chatTarget}
              onChange={e => setChatTarget(e.target.value as AlertChatTarget)}
            >
              <option value="both">Chat ID1 y Chat ID2</option>
              <option value="chat1">Solo Chat ID 1</option>
              <option value="chat2">Solo Chat ID 2</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="repsolRepeatMode">Repetición</label>
            <select
              id="repsolRepeatMode"
              value={repeatMode}
              onChange={e => setRepeatMode(e.target.value)}
            >
              <option value="Cada vez que haya turno seleccionado">
                Cada vez que haya turno seleccionado
              </option>
              <option value="Solo para el próximo turno">Solo para el próximo turno</option>
            </select>
          </div>
        </div>

        <div className="field" style={{ marginTop: 8 }}>
          <label>Variables disponibles (pulsa para insertar)</label>
          <div className="chip-toolbar">
            {VARIABLE_TOKENS.map(tok => (
              <button
                key={tok}
                type="button"
                className="insert-chip"
                onClick={() => insertIntoTemplate(tok)}
              >
                {tok}
              </button>
            ))}
          </div>
        </div>

        <div className="field" style={{ marginTop: 8 }}>
          <label>Formato de texto, viñetas y emojis compatibles con Telegram</label>
          <div className="chip-toolbar">
            {FORMAT_SNIPPETS.map(fmt => (
              <button
                key={fmt.label}
                type="button"
                className="insert-chip"
                onClick={() => insertIntoTemplate(fmt.snippet)}
              >
                {fmt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field" style={{ marginTop: 8 }}>
          <label>Plantillas rápidas</label>
          <div className="chip-toolbar">
            {REPSOL_PRESET_TEMPLATES.map(p => (
              <button
                key={p.id}
                type="button"
                className={`insert-chip ${template === p.html ? "preset-active" : ""}`}
                onClick={() => setTemplate(p.html)}
              >
                {p.name}
              </button>
            ))}
            <button
              type="button"
              className="insert-chip"
              onClick={() => setTemplate("")}
            >
              Nueva regla limpia
            </button>
          </div>
        </div>

        <div className="field" style={{ marginTop: 8 }}>
          <label htmlFor="repsolRuleTemplate">Plantilla del mensaje</label>
          <textarea
            id="repsolRuleTemplate"
            rows={4}
            value={template}
            onChange={e => setTemplate(e.target.value)}
          />
        </div>

        <div className="tg-preview-panel">
          <div className="toolbar-row" style={{ marginBottom: 6 }}>
            <span style={{ color: "#e2e8f0", fontSize: "0.78rem", fontWeight: 700 }}>
              Vista previa en Telegram:
            </span>
            <select
              value={bubbleStyle}
              onChange={e =>
                setBubbleStyle(e.target.value === "dark" ? "dark" : "blue")
              }
              style={{
                width: "auto",
                minHeight: 28,
                padding: "2px 8px",
                fontSize: "0.74rem"
              }}
            >
              <option value="blue">Burbuja Telegram estándar</option>
              <option value="dark">Burbuja oscura</option>
            </select>
          </div>
          <div
            className={`tg-bubble ${bubbleStyle === "dark" ? "bubble-dark" : ""}`}
            dangerouslySetInnerHTML={{ __html: previewHtml }}
          />
        </div>

        <div className="actions-inline" style={{ marginTop: 10 }}>
          <button
            type="button"
            className="btn btn-accent btn-sm"
            onClick={handleSaveRule}
          >
            {editingRuleId ? "Guardar cambios de regla" : "+ Añadir regla"}
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => {
              onUpdateRules(rules);
              setStatusMsg("Reglas restauradas (14:00, 20:00 y -30 min).");
            }}
          >
            Restaurar reglas (14:00, 20:00 y -30 min)
          </button>
        </div>

        <div style={{ marginTop: 12 }}>
          <h3>Reglas activas ({rules.length})</h3>
          {rules.map(r => (
            <div key={r.id} className="day-detail-item">
              <div>
                <strong>
                  {r.kind === "minutes_before"
                    ? `${r.minutesBefore} min antes`
                    : r.kind === "exact_datetime"
                    ? `${formatDateEs(r.exactDate || "")} · ${r.fixedTime}h`
                    : `${r.daysBefore || 1} día(s) antes · ${r.fixedTime}h`}
                </strong>{" "}
                · <code>{r.shiftScope}</code> · <code>{r.chatTarget}</code>
              </div>
              <div className="actions-inline">
                <input
                  type="checkbox"
                  checked={r.enabled}
                  onChange={() =>
                    onUpdateRules(
                      rules.map(item =>
                        item.id === r.id ? { ...item, enabled: !item.enabled } : item
                      )
                    )
                  }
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

        <div style={{ marginTop: 12 }}>
          <h3>
            Turnos activos de {settings.profileLabel} ({activeUpcomingShifts.length})
          </h3>
          {activeUpcomingShifts.slice(0, 8).map(s => (
            <div key={s.id} className="day-detail-item">
              <span>
                <strong>{s.dateEs || formatDateEs(s.date)}</strong> ({s.dayName}) ·{" "}
                <strong>{(s.shiftUpper || s.kind).toUpperCase()}</strong> ({s.startTime}-
                {s.endTime})
              </span>
            </div>
          ))}
        </div>

        {statusMsg && <p className="note">{statusMsg}</p>}
      </div>
    </div>
  );
};

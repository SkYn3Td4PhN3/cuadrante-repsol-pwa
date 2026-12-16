// Cuadrante Repsol PWA - Version: v0.1.5 - src/components/ShiftsTab.tsx
import React, { useMemo, useState } from "react";
import {
  RepsolShift,
  RosterVisibilityPrefs,
  ShiftColorPalette,
  ShiftKind
} from "../types/roster";
import {
  buildDailySummaryItems,
  formatDateEs,
  getMadridNow,
  getShiftColorHex,
  getWeekdayNameEs,
  isOwnShift,
  isShiftPastInMadrid,
  normalizeIsoDate,
  normalizeShiftKind,
  parseCsvOrJsonToShifts,
  parseIcsToShifts,
  sortUpcomingFirst
} from "../utils/rosterHelpers";

interface ShiftsTabProps {
  shifts: RepsolShift[];
  profileLabel: string;
  colors: ShiftColorPalette;
  visibility: RosterVisibilityPrefs;
  onUpdateColors: (nextColors: ShiftColorPalette) => void;
  onUpdateVisibility: (nextVis: RosterVisibilityPrefs) => void;
  onSaveShifts: (nextShifts: RepsolShift[], shouldSyncCloud: boolean) => void;
  onImportShifts: (imported: RepsolShift[]) => void;
}

const SHIFT_KINDS: ShiftKind[] = [
  "Mañana",
  "Tarde",
  "Noche",
  "Partido",
  "Libre",
  "Otro"
];

const COLOR_SWATCHES = [
  "#22c55e",
  "#38bdf8",
  "#f59e0b",
  "#a855f7",
  "#ec4899",
  "#ef4444",
  "#14b8a6",
  "#eab308"
];

export const ShiftsTab: React.FC<ShiftsTabProps> = ({
  shifts,
  profileLabel,
  colors,
  visibility,
  onUpdateColors,
  onUpdateVisibility,
  onSaveShifts,
  onImportShifts
}) => {
  const [editingShift, setEditingShift] = useState<RepsolShift | null>(null);
  const [isNewModal, setIsNewModal] = useState<boolean>(false);

  const [dateInput, setDateInput] = useState<string>("");
  const [kindInput, setKindInput] = useState<ShiftKind>("Mañana");
  const [shiftUpperInput, setShiftUpperInput] = useState<string>("MAÑANA");
  const [startInput, setStartInput] = useState<string>("06:00");
  const [endInput, setEndInput] = useState<string>("14:00");
  const [ownerInput, setOwnerInput] = useState<string>("REPSOL");
  const [notesInput, setNotesInput] = useState<string>("");
  const [swapTargetId, setSwapTargetId] = useState<string>("");
  const [importStatus, setImportStatus] = useState<string>("");

  const filteredByRole = useMemo(() => {
    if (visibility.showCoworkers) return shifts;
    return shifts.filter(s => isOwnShift(s, profileLabel));
  }, [shifts, visibility.showCoworkers, profileLabel]);

  const { upcoming, past } = useMemo(
    () => sortUpcomingFirst(filteredByRole),
    [filteredByRole]
  );
  const nextShiftId = upcoming[0]?.id || null;
  const visibleRows = visibility.hidePast ? upcoming : [...upcoming, ...past];

  const daySummaries = useMemo(() => {
    const items = buildDailySummaryItems(shifts, profileLabel, colors);
    const nowInfo = getMadridNow();
    if (!visibility.hidePast) return items;
    return items.filter(it => it.date >= nowInfo.isoDate);
  }, [shifts, profileLabel, colors, visibility.hidePast]);

  const upcomingSwapCandidates = useMemo(() => {
    const nowInfo = getMadridNow();
    return shifts
      .filter(s => s.id !== editingShift?.id && !isShiftPastInMadrid(s, nowInfo))
      .sort((a, b) => {
        const dCmp = normalizeIsoDate(a.date).localeCompare(normalizeIsoDate(b.date));
        if (dCmp !== 0) return dCmp;
        return String(a.startTime || "").localeCompare(String(b.startTime || ""));
      });
  }, [shifts, editingShift]);

  const openEditModal = (shift: RepsolShift) => {
    setIsNewModal(false);
    setEditingShift(shift);
    setDateInput(normalizeIsoDate(shift.date));
    setKindInput(shift.kind);
    setShiftUpperInput((shift.shiftUpper || shift.kind).toUpperCase());
    setStartInput(shift.startTime || "06:00");
    setEndInput(shift.endTime || "14:00");
    setOwnerInput((shift.ownerLabel || profileLabel || "REPSOL").toUpperCase());
    setNotesInput(shift.notes || "");
    setSwapTargetId("");
  };

  const openNewModal = () => {
    const todayIso = getMadridNow().isoDate;
    setIsNewModal(true);
    setEditingShift(null);
    setDateInput(todayIso);
    setKindInput("Mañana");
    setShiftUpperInput("MAÑANA");
    setStartInput("06:00");
    setEndInput("14:00");
    setOwnerInput((profileLabel || "REPSOL").toUpperCase());
    setNotesInput("");
    setSwapTargetId("");
  };

  const closeModal = () => {
    setEditingShift(null);
    setIsNewModal(false);
    setSwapTargetId("");
  };

  const handleSaveModal = () => {
    const cleanDate = normalizeIsoDate(dateInput);
    if (!cleanDate) return;

    const upperShift = (shiftUpperInput || kindInput).trim().toUpperCase();
    const resolvedKind = normalizeShiftKind(kindInput, upperShift);
    const cleanOwner = (ownerInput || profileLabel || "REPSOL").trim().toUpperCase();

    if (isNewModal) {
      const created: RepsolShift = {
        id: `repsol-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: cleanDate,
        dateEs: formatDateEs(cleanDate),
        dayName: getWeekdayNameEs(cleanDate),
        kind: resolvedKind,
        shiftUpper: upperShift,
        startTime: startInput || "06:00",
        endTime: endInput || "14:00",
        ownerLabel: cleanOwner,
        notes: notesInput.trim() || undefined,
        selected: true,
        highlighted: false
      };
      onSaveShifts([...shifts, created], true);
      closeModal();
      return;
    }

    if (!editingShift) return;

    const updatedList = shifts.map(item => {
      if (item.id !== editingShift.id) return item;
      if (swapTargetId) {
        const partner = shifts.find(s => s.id === swapTargetId);
        if (partner) {
          const partnerOwner = (partner.ownerLabel || "COMPAÑERA").toUpperCase();
          return {
            ...item,
            ownerLabel: partnerOwner,
            notes: notesInput.trim() || `Cambio con ${cleanOwner}`
          };
        }
      }
      return {
        ...item,
        date: cleanDate,
        dateEs: formatDateEs(cleanDate),
        dayName: getWeekdayNameEs(cleanDate),
        kind: resolvedKind,
        shiftUpper: upperShift,
        startTime: startInput || item.startTime,
        endTime: endInput || item.endTime,
        ownerLabel: cleanOwner,
        notes: notesInput.trim() || undefined
      };
    });

    const finalList = swapTargetId
      ? updatedList.map(item => {
          if (item.id !== swapTargetId) return item;
          return {
            ...item,
            ownerLabel: cleanOwner,
            notes:
              notesInput.trim() ||
              `Cambio con ${editingShift.dateEs || formatDateEs(editingShift.date)}`,
            selected: true
          };
        })
      : updatedList;

    onSaveShifts(finalList, true);
    closeModal();
  };

  const handleDeleteShift = (id: string) => {
    const filtered = shifts.filter(s => s.id !== id);
    onSaveShifts(filtered, true);
    closeModal();
  };

  const toggleShiftSelected = (id: string) => {
    const next = shifts.map(s => (s.id === id ? { ...s, selected: !s.selected } : s));
    onSaveShifts(next, false);
  };

  const handleFileChange = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const content = await file.text();
    const ownerDefault = (profileLabel || "REPSOL").toUpperCase();
    const parsed = file.name.toLowerCase().endsWith(".ics")
      ? parseIcsToShifts(content, ownerDefault)
      : parseCsvOrJsonToShifts(content, file.name, ownerDefault);

    if (parsed.length === 0) {
      setImportStatus("No se encontraron turnos válidos en el archivo seleccionado.");
      return;
    }

    onImportShifts(parsed);
    setImportStatus(`Cargados ${parsed.length} turnos desde ${file.name}.`);
    ev.target.value = "";
  };

  const renderColorRow = (
    label: string,
    keyName: keyof ShiftColorPalette
  ) => (
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        gap: 8,
        padding: "8px 10px",
        borderRadius: 10,
        border: "1px solid var(--border)",
        background: "var(--bg)"
      }}
    >
      <span style={{ fontSize: "0.84rem", fontWeight: 600 }}>
        <span
          style={{
            display: "inline-block",
            width: 11,
            height: 11,
            borderRadius: "50%",
            backgroundColor: colors[keyName],
            marginRight: 8
          }}
        />
        {label}
      </span>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
        {COLOR_SWATCHES.map(hex => (
          <button
            key={hex}
            type="button"
            aria-label={`${label} color ${hex}`}
            onClick={() => onUpdateColors({ ...colors, [keyName]: hex })}
            style={{
              width: 22,
              height: 22,
              borderRadius: "50%",
              backgroundColor: hex,
              border:
                colors[keyName].toLowerCase() === hex.toLowerCase()
                  ? "2px solid #ffffff"
                  : "1px solid rgba(255,255,255,0.25)",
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
        <h2>Vista del Cuadrante, Filtros y Colores</h2>
        <p className="card-desc">
          Elige qué elementos quieres ver en pantalla en cada momento y asigna un color
          rápido para distinguir <strong>TURNO MAÑANA</strong>, <strong>TURNO TARDE</strong>,{" "}
          <strong>TURNO PARTIDO</strong> y turnos de compañeras.
        </p>

        <div className="actions" style={{ marginTop: 4 }}>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              onUpdateVisibility({ ...visibility, hidePast: !visibility.hidePast })
            }
          >
            {visibility.hidePast
              ? `Mostrar pasados (${past.length})`
              : "Ocultar pasados"}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              onUpdateVisibility({
                ...visibility,
                showDaySummary: !visibility.showDaySummary
              })
            }
          >
            {visibility.showDaySummary
              ? "Ocultar resumen día (MAÑANA / TARDE / PARTIDO)"
              : "Mostrar resumen día (MAÑANA / TARDE / PARTIDO)"}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() =>
              onUpdateVisibility({
                ...visibility,
                showCoworkers: !visibility.showCoworkers
              })
            }
          >
            {visibility.showCoworkers
              ? "Ocultar turnos compañeras"
              : "Mostrar turnos compañeras"}
          </button>
        </div>

        <div className="grid-form" style={{ marginTop: 12 }}>
          {renderColorRow("TURNO MAÑANA", "morning")}
          {renderColorRow("TURNO TARDE", "afternoon")}
          {renderColorRow("TURNO PARTIDO", "party")}
          {renderColorRow("Compañeras / Cambio", "coworker")}
        </div>
      </div>

      {visibility.showDaySummary && (
        <div className="card">
          <h3>Resumen del Día (TURNO MAÑANA · TURNO TARDE · TURNO PARTIDO)</h3>
          <p className="card-desc">
            Identificación rápida de los días que le corresponden según los turnos activos.
          </p>
          {daySummaries.length === 0 ? (
            <p className="note">No hay días con turnos activos para mostrar.</p>
          ) : (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {daySummaries.map(item => (
                <div
                  key={item.date}
                  style={{
                    padding: "8px 12px",
                    borderRadius: 10,
                    border: `1px solid ${item.color}`,
                    background: "var(--bg)",
                    fontSize: "0.82rem"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: "50%",
                        backgroundColor: item.color,
                        display: "inline-block"
                      }}
                    />
                    <strong>{item.badgeType}</strong>
                    <span style={{ color: "var(--muted)" }}>
                      · {item.dayName} {item.dateEs}
                    </span>
                  </div>
                  <div className="note" style={{ marginTop: 4 }}>
                    {item.detail}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="card">
        <h2>Cuadrante Principal</h2>
        <p className="card-desc">
          Consulta los turnos, edítalos o haz un cambio con un turno próximo. Cada fila
          muestra su color configurado para una lectura rápida.
        </p>

        <div className="actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={openNewModal}>
            + Nuevo turno
          </button>
        </div>

        <div className="table-wrap" style={{ marginTop: 12 }}>
          <table>
            <thead>
              <tr>
                <th>Aviso</th>
                <th>Fecha</th>
                <th>Día</th>
                <th>Turno</th>
                <th>Horario</th>
                <th>Asignado</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    No hay turnos visibles con el filtro actual. Pulsa{" "}
                    <strong>+ Nuevo turno</strong> o carga un archivo <code>.ics</code>,{" "}
                    <code>.csv</code> o <code>.json</code>.
                  </td>
                </tr>
              ) : (
                visibleRows.map(s => {
                  const isPast = past.some(p => p.id === s.id);
                  const isNext = s.id === nextShiftId;
                  const rowColor = getShiftColorHex(s, profileLabel, colors);
                  const rowClass = `${isPast ? "past-row" : ""} ${isNext ? "next-row" : ""}`.trim();
                  return (
                    <tr
                      key={s.id}
                      className={rowClass}
                      style={{ boxShadow: `inset 4px 0 0 ${rowColor}` }}
                    >
                      <td>
                        <input
                          type="checkbox"
                          checked={s.selected !== false}
                          onChange={() => toggleShiftSelected(s.id)}
                        />
                      </td>
                      <td>
                        {s.dateEs || formatDateEs(s.date)}
                        {isNext && <span className="badge-next">Siguiente</span>}
                      </td>
                      <td>{s.dayName || getWeekdayNameEs(s.date)}</td>
                      <td>
                        <span
                          style={{
                            display: "inline-block",
                            width: 9,
                            height: 9,
                            borderRadius: "50%",
                            backgroundColor: rowColor,
                            marginRight: 6
                          }}
                        />
                        <strong>{(s.shiftUpper || s.kind).toUpperCase()}</strong>
                      </td>
                      <td>
                        {s.startTime} - {s.endTime}
                      </td>
                      <td>{s.ownerLabel || profileLabel || "REPSOL"}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openEditModal(s)}
                        >
                          Editar / Cambio
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card">
        <h3>Cargar desde Archivo (.ics, CSV o JSON)</h3>
        <p className="card-desc">
          Importa turnos desde un archivo <code>.ics</code> o desde un <code>.csv</code> /{" "}
          <code>.json</code> de Excel sin tocar código.
        </p>
        <input type="file" accept=".ics,.csv,.json" onChange={handleFileChange} />
        {importStatus && <p className="note">{importStatus}</p>}
      </div>

      {(editingShift || isNewModal) && (
        <div className="modal-bg">
          <div className="modal-box">
            <h3>{isNewModal ? "Nuevo turno" : "Editar turno o hacer cambio"}</h3>
            <div className="grid-form">
              <div className="field">
                <label htmlFor="repsolModalDate">Fecha</label>
                <input
                  id="repsolModalDate"
                  type="date"
                  value={dateInput}
                  onChange={e => setDateInput(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="repsolModalKind">Tipo de turno</label>
                <select
                  id="repsolModalKind"
                  value={kindInput}
                  onChange={e => {
                    const nextKind = e.target.value as ShiftKind;
                    setKindInput(nextKind);
                    setShiftUpperInput(nextKind.toUpperCase());
                  }}
                >
                  {SHIFT_KINDS.map(k => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="repsolModalUpper">Texto del turno (MAYÚSCULAS)</label>
                <input
                  id="repsolModalUpper"
                  type="text"
                  value={shiftUpperInput}
                  onChange={e => setShiftUpperInput(e.target.value.toUpperCase())}
                />
              </div>
              <div className="field">
                <label htmlFor="repsolModalOwner">Etiqueta / Persona</label>
                <input
                  id="repsolModalOwner"
                  type="text"
                  value={ownerInput}
                  onChange={e => setOwnerInput(e.target.value.toUpperCase())}
                />
              </div>
              <div className="field">
                <label htmlFor="repsolModalStart">Hora inicio</label>
                <input
                  id="repsolModalStart"
                  type="time"
                  value={startInput}
                  onChange={e => setStartInput(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="repsolModalEnd">Hora fin</label>
                <input
                  id="repsolModalEnd"
                  type="time"
                  value={endInput}
                  onChange={e => setEndInput(e.target.value)}
                />
              </div>
            </div>

            <div className="field" style={{ marginTop: 10 }}>
              <label htmlFor="repsolModalNotes">Observaciones</label>
              <input
                id="repsolModalNotes"
                type="text"
                value={notesInput}
                onChange={e => setNotesInput(e.target.value)}
                placeholder="Motivo del cambio o nota..."
              />
            </div>

            {!isNewModal && editingShift && (
              <div className="field" style={{ marginTop: 10 }}>
                <label htmlFor="repsolSwapSelect">
                  Intercambiar con un turno próximo (opcional)
                </label>
                <select
                  id="repsolSwapSelect"
                  value={swapTargetId}
                  onChange={e => setSwapTargetId(e.target.value)}
                >
                  <option value="">-- Solo guardar cambios de este turno --</option>
                  {upcomingSwapCandidates.map(cand => (
                    <option key={cand.id} value={cand.id}>
                      {cand.dateEs || formatDateEs(cand.date)} ({cand.dayName}) ·{" "}
                      {(cand.shiftUpper || cand.kind).toUpperCase()} ({cand.startTime}-
                      {cand.endTime}) · {cand.ownerLabel}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="actions" style={{ justifyContent: "flex-end" }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={closeModal}>
                Cancelar
              </button>
              {!isNewModal && editingShift && (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => handleDeleteShift(editingShift.id)}
                >
                  Eliminar
                </button>
              )}
              <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveModal}>
                Guardar y actualizar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

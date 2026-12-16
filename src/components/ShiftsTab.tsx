// Cuadrante Repsol PWA - Version: v0.1.3 - src/components/ShiftsTab.tsx
import React, { useMemo, useState } from "react";
import { RepsolShift, ShiftKind } from "../types/roster";
import {
  formatDateEs,
  getMadridNow,
  getWeekdayNameEs,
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

export const ShiftsTab: React.FC<ShiftsTabProps> = ({
  shifts,
  profileLabel,
  onSaveShifts,
  onImportShifts
}) => {
  const [hidePast, setHidePast] = useState<boolean>(true);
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

  const { upcoming, past } = useMemo(() => sortUpcomingFirst(shifts), [shifts]);
  const nextShiftId = upcoming[0]?.id || null;
  const visibleRows = hidePast ? upcoming : [...upcoming, ...past];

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

  return (
    <div>
      <div className="card">
        <h2>Mis Próximos Turnos</h2>
        <p className="card-desc">
          Consulta tus próximos turnos ordenados por fecha, edítalos o haz un cambio con
          un turno próximo. Los turnos pasados quedan ocultos por defecto para ir al grano.
        </p>

        <div className="actions">
          <button type="button" className="btn btn-primary btn-sm" onClick={openNewModal}>
            + Nuevo turno
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => setHidePast(prev => !prev)}
          >
            {hidePast ? `Mostrar pasados (${past.length})` : "Ocultar pasados"}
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
                    No hay turnos próximos registrados. Pulsa <strong>+ Nuevo turno</strong> o
                    carga un archivo <code>.ics</code>, <code>.csv</code> o <code>.json</code>.
                  </td>
                </tr>
              ) : (
                visibleRows.map(s => {
                  const isPast = past.some(p => p.id === s.id);
                  const isNext = s.id === nextShiftId;
                  const rowClass = `${isPast ? "past-row" : ""} ${isNext ? "next-row" : ""}`.trim();
                  return (
                    <tr key={s.id} className={rowClass}>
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
          Importa turnos desde un archivo <code>.ics</code> (por ejemplo, generado o exportado)
          o desde un <code>.csv</code> / <code>.json</code> de Excel sin tocar código.
        </p>
        <input
          type="file"
          accept=".ics,.csv,.json"
          onChange={handleFileChange}
        />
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

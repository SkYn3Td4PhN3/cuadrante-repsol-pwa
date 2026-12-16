// Cuadrante Repsol PWA - Version: v0.2.5 - src/components/ShiftsTab.tsx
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
  parseIcsToShifts
} from "../utils/rosterHelpers";

interface ShiftsTabProps {
  shifts: RepsolShift[];
  profileLabel: string;
  colors: ShiftColorPalette;
  visibility: RosterVisibilityPrefs;
  onUpdateVisibility: (nextVis: RosterVisibilityPrefs) => void;
  onSaveShifts: (nextShifts: RepsolShift[], shouldSyncCloud: boolean) => void;
  onImportShifts: (imported: RepsolShift[]) => void;
  onLoadSampleData: () => void;
}

type ViewFilterMode = "all" | "mine" | "morning" | "afternoon";

const SHIFT_KINDS: ShiftKind[] = [
  "Mañana",
  "Tarde",
  "Noche",
  "Partido",
  "Libre",
  "Otro"
];

const MONTHS_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre"
];

export const ShiftsTab: React.FC<ShiftsTabProps> = ({
  shifts,
  profileLabel,
  colors,
  visibility,
  onUpdateVisibility,
  onSaveShifts,
  onImportShifts,
  onLoadSampleData
}) => {
  const nowInfo = useMemo(() => getMadridNow(), []);
  const [initialYear, initialMonth] = useMemo(() => {
    const firstUpcoming = shifts
      .filter(s => !isShiftPastInMadrid(s, nowInfo))
      .sort((a, b) => normalizeIsoDate(a.date).localeCompare(normalizeIsoDate(b.date)))[0];
    const baseIso = normalizeIsoDate(firstUpcoming?.date || nowInfo.isoDate);
    const parts = baseIso.split("-");
    return [Number(parts[0]) || 2026, (Number(parts[1]) || 12) - 1];
  }, [shifts, nowInfo]);

  const [year, setYear] = useState<number>(initialYear);
  const [month, setMonth] = useState<number>(initialMonth);
  const [viewFilter, setViewFilter] = useState<ViewFilterMode>("all");
  const [showImportBox, setShowImportBox] = useState<boolean>(false);

  const [editingShift, setEditingShift] = useState<RepsolShift | null>(null);
  const [isNewModal, setIsNewModal] = useState<boolean>(false);
  const [dateInput, setDateInput] = useState<string>("");
  const [kindInput, setKindInput] = useState<ShiftKind>("Mañana");
  const [shiftUpperInput, setShiftUpperInput] = useState<string>("TURNO MAÑANA");
  const [startInput, setStartInput] = useState<string>("06:30");
  const [endInput, setEndInput] = useState<string>("14:30");
  const [ownerInput, setOwnerInput] = useState<string>("ADYNA");
  const [notesInput, setNotesInput] = useState<string>("");
  const [swapTargetId, setSwapTargetId] = useState<string>("");
  const [importStatus, setImportStatus] = useState<string>("");

  const daySummaries = useMemo(
    () => buildDailySummaryItems(shifts, profileLabel, colors),
    [shifts, profileLabel, colors]
  );

  const summaryByDate = useMemo(() => {
    const map = new Map<string, (typeof daySummaries)[number]>();
    for (const item of daySummaries) {
      map.set(item.date, item);
    }
    return map;
  }, [daySummaries]);

  const filteredShifts = useMemo(() => {
    return shifts.filter(s => {
      if (visibility.hidePast && isShiftPastInMadrid(s, nowInfo)) {
        return false;
      }
      if (!visibility.showCoworkers && !isOwnShift(s, profileLabel)) {
        return false;
      }
      if (viewFilter === "mine") {
        return isOwnShift(s, profileLabel);
      }
      if (viewFilter === "morning") {
        return (
          s.kind === "Mañana" ||
          String(s.shiftUpper || "").toUpperCase().includes("MAÑANA")
        );
      }
      if (viewFilter === "afternoon") {
        return (
          s.kind === "Tarde" ||
          String(s.shiftUpper || "").toUpperCase().includes("TARDE")
        );
      }
      return true;
    });
  }, [shifts, visibility, profileLabel, nowInfo, viewFilter]);

  const upcomingShiftsList = useMemo(() => {
    return shifts
      .filter(s => !isShiftPastInMadrid(s, nowInfo))
      .sort((a, b) => {
        const dCmp = normalizeIsoDate(a.date).localeCompare(normalizeIsoDate(b.date));
        if (dCmp !== 0) return dCmp;
        return String(a.startTime || "").localeCompare(String(b.startTime || ""));
      });
  }, [shifts, nowInfo]);

  const shiftsByDate = useMemo(() => {
    const map = new Map<string, RepsolShift[]>();
    for (const s of filteredShifts) {
      const iso = normalizeIsoDate(s.date);
      if (!iso) continue;
      const list = map.get(iso) || [];
      list.push(s);
      map.set(iso, list);
    }
    return map;
  }, [filteredShifts]);

  const monthDays = useMemo(() => {
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const list: Array<{
      isoDate: string;
      dayNum: number;
      isToday: boolean;
      isPast: boolean;
    }> = [];
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(
        2,
        "0"
      )}`;
      list.push({
        isoDate: iso,
        dayNum: d,
        isToday: iso === nowInfo.isoDate,
        isPast: iso < nowInfo.isoDate
      });
    }
    return list;
  }, [year, month, nowInfo]);

  const calendarCells = useMemo(() => {
    const firstDayUtc = new Date(Date.UTC(year, month, 1));
    const mondayOffset = (firstDayUtc.getUTCDay() + 6) % 7;
    const cells: Array<{
      isoDate: string | null;
      dayNum: number | null;
      isToday: boolean;
      isPast: boolean;
    }> = [];

    for (let i = 0; i < mondayOffset; i++) {
      cells.push({ isoDate: null, dayNum: null, isToday: false, isPast: false });
    }
    for (const mDay of monthDays) {
      cells.push(mDay);
    }
    while (cells.length % 7 !== 0) {
      cells.push({ isoDate: null, dayNum: null, isToday: false, isPast: false });
    }
    return cells;
  }, [year, month, monthDays]);

  const upcomingSwapCandidates = useMemo(() => {
    return upcomingShiftsList.filter(s => s.id !== editingShift?.id);
  }, [upcomingShiftsList, editingShift]);

  const goPrevMonth = () => {
    if (month === 0) {
      setMonth(11);
      setYear(y => y - 1);
    } else {
      setMonth(m => m - 1);
    }
  };

  const goNextMonth = () => {
    if (month === 11) {
      setMonth(0);
      setYear(y => y + 1);
    } else {
      setMonth(m => m + 1);
    }
  };

  const goToday = () => {
    const parts = nowInfo.isoDate.split("-");
    setYear(Number(parts[0]) || year);
    setMonth((Number(parts[1]) || 1) - 1);
  };

  const openEditModal = (shift: RepsolShift, focusSwap: boolean = false) => {
    setIsNewModal(false);
    setEditingShift(shift);
    setDateInput(normalizeIsoDate(shift.date));
    setKindInput(shift.kind);
    setShiftUpperInput((shift.shiftUpper || shift.kind).toUpperCase());
    setStartInput(shift.startTime || "06:30");
    setEndInput(shift.endTime || "14:30");
    setOwnerInput((shift.ownerLabel || profileLabel || "ADYNA").toUpperCase());
    setNotesInput(shift.notes || "");
    if (focusSwap) {
      const firstCand = upcomingShiftsList.find(c => c.id !== shift.id);
      setSwapTargetId(firstCand ? firstCand.id : "");
    } else {
      setSwapTargetId("");
    }
  };

  const openNewModal = (presetDate?: string) => {
    setIsNewModal(true);
    setEditingShift(null);
    setDateInput(normalizeIsoDate(presetDate || nowInfo.isoDate));
    setKindInput("Mañana");
    setShiftUpperInput("TURNO MAÑANA");
    setStartInput("06:30");
    setEndInput("14:30");
    setOwnerInput((profileLabel || "ADYNA").toUpperCase());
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
    const cleanOwner = (ownerInput || profileLabel || "ADYNA").trim().toUpperCase();

    if (isNewModal) {
      const created: RepsolShift = {
        id: `repsol-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: cleanDate,
        dateEs: formatDateEs(cleanDate),
        dayName: getWeekdayNameEs(cleanDate),
        kind: resolvedKind,
        shiftUpper: upperShift,
        startTime: startInput || "06:30",
        endTime: endInput || "14:30",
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
    onSaveShifts(
      shifts.filter(s => s.id !== id),
      true
    );
    closeModal();
  };

  const handleFileChange = async (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const ownerDefault = (profileLabel || "ADYNA").toUpperCase();
    const parsed = file.name.toLowerCase().endsWith(".ics")
      ? parseIcsToShifts(text, ownerDefault)
      : parseCsvOrJsonToShifts(text, file.name, ownerDefault);

    if (parsed.length === 0) {
      setImportStatus("No se encontraron turnos válidos en el archivo.");
      return;
    }
    onImportShifts(parsed);
    setImportStatus(`Cargados ${parsed.length} turnos desde ${file.name}.`);
    ev.target.value = "";
  };

  const activeMobileDays = useMemo(() => {
    return monthDays.filter(d => {
      if (visibility.hidePast && d.isPast) return false;
      const dayShifts = shiftsByDate.get(d.isoDate) || [];
      const dayBadge = visibility.showDaySummary
        ? summaryByDate.get(d.isoDate)
        : undefined;
      return dayShifts.length > 0 || Boolean(dayBadge);
    });
  }, [monthDays, visibility, shiftsByDate, summaryByDate]);

  return (
    <div>
      <div className="card">
        <div className="month-bar">
          <div className="month-nav">
            <button
              type="button"
              className="btn btn-sm"
              onClick={goPrevMonth}
              aria-label="Mes anterior"
            >
              &lt;
            </button>
            <div className="month-selects">
              <select
                value={month}
                onChange={e => setMonth(Number(e.target.value))}
                aria-label="Mes"
              >
                {MONTHS_ES.map((mName, idx) => (
                  <option key={mName} value={idx}>
                    {mName}
                  </option>
                ))}
              </select>
              <select
                value={year}
                onChange={e => setYear(Number(e.target.value))}
                aria-label="Año"
              >
                {[2026, 2027, 2028].map(yr => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={goNextMonth}
              aria-label="Mes siguiente"
            >
              &gt;
            </button>
            <button type="button" className="btn btn-sm" onClick={goToday}>
              Hoy
            </button>
          </div>

          <div className="actions" style={{ marginTop: 0 }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => openNewModal()}
            >
              + Nuevo turno
            </button>
            {upcomingShiftsList.length >= 2 && (
              <button
                type="button"
                className="btn btn-accent btn-sm"
                onClick={() => openEditModal(upcomingShiftsList[0], true)}
              >
                ⇄ Hacer cambio próximo
              </button>
            )}
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowImportBox(prev => !prev)}
            >
              Importar .ics / Excel
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onLoadSampleData}
            >
              Restablecer cuadrante real
            </button>
          </div>
        </div>

        {/* Vista de escritorio: cuadrícula mensual */}
        <div className="desktop-cal-wrap">
          <div className="cal-weekdays">
            <div>L</div>
            <div>M</div>
            <div>X</div>
            <div>J</div>
            <div>V</div>
            <div>S</div>
            <div>D</div>
          </div>

          <div className="cal-month-grid">
            {calendarCells.map((cell, idx) => {
              if (!cell.isoDate || cell.dayNum === null) {
                return (
                  <div key={`empty-${idx}`} className="cal-day-cell empty-cell" />
                );
              }

              const dayShifts = shiftsByDate.get(cell.isoDate) || [];
              const dayBadge = visibility.showDaySummary
                ? summaryByDate.get(cell.isoDate)
                : undefined;

              return (
                <div
                  key={cell.isoDate}
                  className={`cal-day-cell ${cell.isToday ? "today-cell" : ""} ${
                    cell.isPast ? "past-cell" : ""
                  }`.trim()}
                >
                  <div className="cal-day-top">
                    <span className="cal-day-num">
                      {String(cell.dayNum).padStart(2, "0")}
                    </span>
                    {cell.isToday && <span className="today-tag">HOY</span>}
                  </div>

                  {dayBadge && (
                    <div
                      className="day-badge-pill"
                      style={{ backgroundColor: dayBadge.color }}
                      title={`${dayBadge.badgeType}: ${dayBadge.detail}`}
                    >
                      {dayBadge.badgeType}
                    </div>
                  )}

                  {dayShifts.map(sh => {
                    const chipColor = getShiftColorHex(sh, profileLabel, colors);
                    return (
                      <div
                        key={sh.id}
                        className="shift-chip"
                        style={{ borderLeft: `3px solid ${chipColor}` }}
                      >
                        <div className="shift-chip-row">
                          <span
                            className="dot-sm"
                            style={{ backgroundColor: chipColor }}
                          />
                          <span>
                            {(sh.shiftUpper || sh.kind).toUpperCase()} · {sh.startTime}
                          </span>
                        </div>
                        <span style={{ color: "var(--muted)", fontSize: "0.72rem" }}>
                          {sh.ownerLabel}
                        </span>
                        {visibility.showNotes && sh.notes && (
                          <span style={{ color: "#334155", fontSize: "0.7rem" }}>
                            {sh.notes}
                          </span>
                        )}
                        <button
                          type="button"
                          className="swap-link-btn"
                          onClick={() => openEditModal(sh, true)}
                        >
                          ⇄ Cambiar / Editar
                        </button>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>

        {/* Vista móvil: tarjetas legibles por día sin columnas diminutas */}
        <div className="mobile-day-list">
          {activeMobileDays.length === 0 ? (
            <p className="note">
              No hay turnos visibles en este mes con los filtros actuales.
            </p>
          ) : (
            activeMobileDays.map(d => {
              const dayShifts = shiftsByDate.get(d.isoDate) || [];
              const dayBadge = visibility.showDaySummary
                ? summaryByDate.get(d.isoDate)
                : undefined;
              const weekday = getWeekdayNameEs(d.isoDate);

              return (
                <div
                  key={d.isoDate}
                  className={`mobile-day-card ${d.isToday ? "is-today" : ""}`}
                >
                  <div className="mobile-day-header">
                    <div>
                      <strong>
                        {weekday} {formatDateEs(d.isoDate)}
                      </strong>
                      {d.isToday && (
                        <span className="today-tag" style={{ marginLeft: 6 }}>
                          HOY
                        </span>
                      )}
                    </div>
                    {dayBadge && (
                      <span
                        className="day-badge-pill"
                        style={{ backgroundColor: dayBadge.color }}
                      >
                        {dayBadge.badgeType}
                      </span>
                    )}
                  </div>

                  {dayShifts.map(sh => {
                    const chipColor = getShiftColorHex(sh, profileLabel, colors);
                    return (
                      <div
                        key={sh.id}
                        className="mobile-shift-item"
                        style={{ borderLeft: `4px solid ${chipColor}` }}
                      >
                        <div>
                          <div style={{ fontWeight: 700, fontSize: "0.88rem" }}>
                            {sh.ownerLabel} · {(sh.shiftUpper || sh.kind).toUpperCase()}
                          </div>
                          <div style={{ fontSize: "0.8rem", color: "var(--muted)" }}>
                            {sh.startTime} - {sh.endTime}
                          </div>
                          {visibility.showNotes && sh.notes && (
                            <div style={{ fontSize: "0.78rem", color: "#334155" }}>
                              {sh.notes}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => openEditModal(sh, true)}
                        >
                          ⇄ Cambio
                        </button>
                      </div>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="card">
        <h3>Filtrar vista</h3>
        <div className="segmented-bar" style={{ marginBottom: 12 }}>
          <button
            type="button"
            className={`seg-btn ${viewFilter === "all" ? "active" : ""}`}
            onClick={() => setViewFilter("all")}
          >
            Todos
          </button>
          <button
            type="button"
            className={`seg-btn ${viewFilter === "mine" ? "active" : ""}`}
            onClick={() => setViewFilter("mine")}
          >
            Mis turnos ({profileLabel})
          </button>
          <button
            type="button"
            className={`seg-btn ${viewFilter === "morning" ? "active" : ""}`}
            onClick={() => setViewFilter("morning")}
          >
            Mañana
          </button>
          <button
            type="button"
            className={`seg-btn ${viewFilter === "afternoon" ? "active" : ""}`}
            onClick={() => setViewFilter("afternoon")}
          >
            Tarde
          </button>
        </div>

        <h3>Capas visibles</h3>
        <div className="layer-pills">
          <button
            type="button"
            className={`layer-btn ${visibility.showDaySummary ? "is-on" : ""}`}
            onClick={() =>
              onUpdateVisibility({
                ...visibility,
                showDaySummary: !visibility.showDaySummary
              })
            }
          >
            {visibility.showDaySummary
              ? "◉ Destaque ADYNA (M/T/P)"
              : "○ Destaque ADYNA oculto"}
          </button>
          <button
            type="button"
            className={`layer-btn ${visibility.showCoworkers ? "is-on" : ""}`}
            onClick={() =>
              onUpdateVisibility({
                ...visibility,
                showCoworkers: !visibility.showCoworkers
              })
            }
          >
            {visibility.showCoworkers ? "◉ Equipo / Cambios" : "○ Equipo oculto"}
          </button>
          <button
            type="button"
            className={`layer-btn ${!visibility.hidePast ? "is-on" : ""}`}
            onClick={() =>
              onUpdateVisibility({
                ...visibility,
                hidePast: !visibility.hidePast
              })
            }
          >
            {visibility.hidePast ? "○ Pasados ocultos" : "◉ Pasados visibles"}
          </button>
          <button
            type="button"
            className={`layer-btn ${visibility.showNotes ? "is-on" : ""}`}
            onClick={() =>
              onUpdateVisibility({
                ...visibility,
                showNotes: !visibility.showNotes
              })
            }
          >
            {visibility.showNotes ? "◉ Notas visibles" : "○ Notas ocultas"}
          </button>
        </div>
      </div>

      {showImportBox && (
        <div className="card">
          <h3>Importar cuadrante desde .ics, CSV o JSON</h3>
          <p className="card-desc">
            Carga un archivo <code>.ics</code> o un <code>.csv</code> / <code>.json</code>{" "}
            para rellenar o actualizar el calendario.
          </p>
          <input type="file" accept=".ics,.csv,.json" onChange={handleFileChange} />
          {importStatus && <p className="note">{importStatus}</p>}
        </div>
      )}

      {(editingShift || isNewModal) && (
        <div className="modal-bg">
          <div className="modal-box">
            <h3>{isNewModal ? "Nuevo turno" : "Cambio o edición de turno"}</h3>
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
                    setShiftUpperInput(`TURNO ${nextKind.toUpperCase()}`);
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
              <label htmlFor="repsolModalNotes">Observaciones / Motivo del cambio</label>
              <input
                id="repsolModalNotes"
                type="text"
                value={notesInput}
                onChange={e => setNotesInput(e.target.value)}
                placeholder="Ej: Cambio de turno..."
              />
            </div>

            {!isNewModal && editingShift && (
              <div className="field" style={{ marginTop: 10 }}>
                <label htmlFor="repsolSwapSelect">
                  Intercambiar con turno próximo (solo próximos)
                </label>
                <select
                  id="repsolSwapSelect"
                  value={swapTargetId}
                  onChange={e => setSwapTargetId(e.target.value)}
                >
                  <option value="">-- Sin intercambio (solo guardar edición) --</option>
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
              <button type="button" className="btn btn-sm" onClick={closeModal}>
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
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleSaveModal}
              >
                Guardar y actualizar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

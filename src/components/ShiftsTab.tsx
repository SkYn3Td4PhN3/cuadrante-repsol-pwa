// Cuadrante Repsol PWA - Version: v0.3.2 - src/components/ShiftsTab.tsx
import React, { useMemo, useState } from "react";
import {
  RepsolShift,
  RosterVisibilityPrefs,
  ShiftColorPalette,
  ShiftKind,
  ShiftStatus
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
  canUndo?: boolean;
  lastChangedIds?: string[];
  onUndoShifts?: () => void;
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
  canUndo = false,
  lastChangedIds = [],
  onUndoShifts,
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
  const [selectedDayIso, setSelectedDayIso] = useState<string>(nowInfo.isoDate);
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
  const [targetNotesInput, setTargetNotesInput] = useState<string>("");
  const [statusInput, setStatusInput] = useState<"activo" | "baja" | "incidencia" | "cobertura">("activo");
  const [coverWithAdyna, setCoverWithAdyna] = useState<boolean>(false);
  const [swapTargetId, setSwapTargetId] = useState<string>("");
  const [confirmUndoOpen, setConfirmUndoOpen] = useState<boolean>(false);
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
      const own = isOwnShift(s, profileLabel);
      if (!visibility.showAdynaShifts && own) {
        return false;
      }
      if (!visibility.showCoworkers && !own) {
        return false;
      }
      if (viewFilter === "mine") {
        return own;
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
    const rank = (k: string) =>
      k === "Mañana" ? 1 : k === "Partido" ? 2 : k === "Tarde" ? 3 : 4;
    for (const [, list] of map.entries()) {
      list.sort((a, b) => rank(a.kind) - rank(b.kind) || String(a.startTime).localeCompare(String(b.startTime)));
    }
    return map;
  }, [filteredShifts]);

  const calendarCells = useMemo(() => {
    const firstDayUtc = new Date(Date.UTC(year, month, 1));
    const mondayOffset = (firstDayUtc.getUTCDay() + 6) % 7;
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

    const cells: Array<{
      isoDate: string | null;
      dayNum: number | null;
      isToday: boolean;
      isPast: boolean;
    }> = [];

    for (let i = 0; i < mondayOffset; i++) {
      cells.push({ isoDate: null, dayNum: null, isToday: false, isPast: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(
        2,
        "0"
      )}`;
      cells.push({
        isoDate: iso,
        dayNum: d,
        isToday: iso === nowInfo.isoDate,
        isPast: iso < nowInfo.isoDate
      });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ isoDate: null, dayNum: null, isToday: false, isPast: false });
    }
    return cells;
  }, [year, month, nowInfo]);

  const upcomingSwapCandidates = useMemo(() => {
    return upcomingShiftsList.filter(s => s.id !== editingShift?.id);
  }, [upcomingShiftsList, editingShift]);

  const selectedDayShifts = useMemo(() => {
    return shiftsByDate.get(selectedDayIso) || [];
  }, [shiftsByDate, selectedDayIso]);

  const selectedDayBadge = visibility.showDaySummary
    ? summaryByDate.get(selectedDayIso)
    : undefined;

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
    setSelectedDayIso(nowInfo.isoDate);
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
    setTargetNotesInput("");
    setStatusInput(shift.struck ? "baja" : (shift.status || "activo"));
    setCoverWithAdyna(false);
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
    setDateInput(normalizeIsoDate(presetDate || selectedDayIso || nowInfo.isoDate));
    setKindInput("Mañana");
    setShiftUpperInput("TURNO MAÑANA");
    setStartInput("06:30");
    setEndInput("14:30");
    setOwnerInput((profileLabel || "ADYNA").toUpperCase());
    setNotesInput("");
    setTargetNotesInput("");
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

    const targetSwapShift = swapTargetId
      ? shifts.find(s => s.id === swapTargetId)
      : undefined;

    // Modo cobertura unilateral y cambios:
    // - Turno original (ej. día 24): usa notesInput si se rellena, o "Cambiado por DD/MM/YYYY" por defecto.
    // - Turno destino/compañera (ej. día 22): usa targetNotesInput si se rellena, o "No puede ir ..." por defecto.
    // - Turno nuevo de cobertura de ADYNA: usa targetNotesInput o notesInput / estado para reflejar la incidencia.
    const isCoverUnilateral = coverWithAdyna && Boolean(targetSwapShift);
    const origNoteText = notesInput.trim();
    const targetNoteText = targetNotesInput.trim();

    const updatedList = shifts.map(item => {
      if (item.id === editingShift.id) {
        if (isCoverUnilateral && targetSwapShift) {
          const targetDateEs =
            targetSwapShift.dateEs || formatDateEs(targetSwapShift.date);
          return {
            ...item,
            struck: true,
            status: "baja" as ShiftStatus,
            notes: origNoteText || `Cambiado por ${targetDateEs}`
          };
        }

        if (swapTargetId && targetSwapShift) {
          const partnerOwner = (targetSwapShift.ownerLabel || "COMPAÑERA").toUpperCase();
          return {
            ...item,
            ownerLabel: partnerOwner,
            status: "cobertura" as ShiftStatus,
            notes: origNoteText || `Cambio con ${cleanOwner}`
          };
        }

        if (coverWithAdyna) {
          const origOwner = (item.ownerLabel || "COMPAÑERA").toUpperCase();
          return {
            ...item,
            struck: true,
            status: (statusInput === "incidencia" ? "incidencia" : "baja") as ShiftStatus,
            notes: origNoteText || `Baja/Incidencia ${origOwner} · Cubre ${cleanOwner}`
          };
        }

        const isStruckStatus = statusInput === "baja";
        return {
          ...item,
          date: cleanDate,
          dateEs: formatDateEs(cleanDate),
          dayName: getWeekdayNameEs(cleanDate),
          kind: resolvedKind,
          shiftUpper: upperShift,
          startTime: startInput || item.startTime,
          endTime: endInput || item.endTime,
          ownerLabel: isStruckStatus ? (item.ownerLabel || cleanOwner) : cleanOwner,
          status: statusInput,
          struck: statusInput === "baja",
          notes: origNoteText || undefined
        };
      }

      if (targetSwapShift && item.id === targetSwapShift.id) {
        if (isCoverUnilateral) {
          const origOwner = (item.ownerLabel || "COMPAÑERA").toUpperCase();
          return {
            ...item,
            struck: true,
            status: "baja" as ShiftStatus,
            notes: targetNoteText || `No puede ir ${origOwner}`
          };
        }

        return {
          ...item,
          ownerLabel: cleanOwner,
          status: "cobertura" as ShiftStatus,
          notes:
            targetNoteText ||
            origNoteText ||
            `Cambio con ${editingShift.dateEs || formatDateEs(editingShift.date)}`,
          selected: true
        };
      }

      return item;
    });

    let finalList = updatedList;

    if (coverWithAdyna && targetSwapShift) {
      const statusNote =
        statusInput === "incidencia"
          ? "Incidencia"
          : statusInput === "baja"
          ? "Baja"
          : "Cobertura";
      const coverNotes = targetNoteText
        ? `${statusNote} · ${targetNoteText}`
        : origNoteText
        ? `${statusNote} · ${origNoteText}`
        : statusNote;

      const coverShift: RepsolShift = {
        id: `repsol-cov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: targetSwapShift.date,
        dateEs: targetSwapShift.dateEs || formatDateEs(targetSwapShift.date),
        dayName: targetSwapShift.dayName || getWeekdayNameEs(targetSwapShift.date),
        kind: targetSwapShift.kind,
        shiftUpper: (
          targetSwapShift.shiftUpper || `TURNO ${targetSwapShift.kind.toUpperCase()}`
        ).toUpperCase(),
        startTime: targetSwapShift.startTime,
        endTime: targetSwapShift.endTime,
        ownerLabel: cleanOwner,
        status: "cobertura" as ShiftStatus,
        struck: false,
        notes: coverNotes,
        selected: true,
        highlighted: false
      };
      finalList = [...finalList, coverShift];
    } else if (coverWithAdyna && !targetSwapShift) {
      const coverShift: RepsolShift = {
        id: `repsol-cov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        date: cleanDate,
        dateEs: formatDateEs(cleanDate),
        dayName: getWeekdayNameEs(cleanDate),
        kind: resolvedKind,
        shiftUpper: upperShift,
        startTime: startInput || (resolvedKind === "Mañana" ? "06:30" : "14:30"),
        endTime: endInput || (resolvedKind === "Mañana" ? "14:30" : "22:30"),
        ownerLabel: cleanOwner,
        status: "cobertura" as ShiftStatus,
        struck: false,
        notes:
          targetNoteText ||
          origNoteText ||
          `Cubre a ${editingShift.ownerLabel} (${editingShift.shiftUpper || editingShift.kind})`,
        selected: true,
        highlighted: false
      };
      finalList = [...finalList, coverShift];
    }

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

  return (
    <div>
      <div className="card">
        <div className="toolbar-row">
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

          <div className="actions-inline">
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => openNewModal()}
            >
              + Nuevo
            </button>
            {upcomingShiftsList.length >= 2 && (
              <button
                type="button"
                className="btn btn-accent btn-sm"
                onClick={() => openEditModal(upcomingShiftsList[0], true)}
              >
                ⇄ Cambio
              </button>
            )}

            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowImportBox(prev => !prev)}
            >
              .ics / Excel
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={onLoadSampleData}
            >
              Restaurar real
            </button>
          </div>
        </div>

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
            const isSelected = cell.isoDate === selectedDayIso;

            return (
              <div
                key={cell.isoDate}
                onClick={() => setSelectedDayIso(cell.isoDate!)}
                className={`cal-day-cell ${cell.isToday ? "today-cell" : ""} ${
                  cell.isPast ? "past-cell" : ""
                }`.trim()}
                style={
                  isSelected && !cell.isToday
                    ? { backgroundColor: "#eff6ff", outline: "2px solid #2563eb" }
                    : undefined
                }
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

                {/* Cover screen compact pills (no clipping/wrapping mess) */}
                {dayShifts.length > 0 && (
                  <div className="cover-dots-row">
                    {dayShifts.map(sh => {
                      const chipColor = getShiftColorHex(sh, profileLabel, colors);
                      const initial = (sh.ownerLabel || "?").slice(0, 1);
                      const mt = sh.kind === "Mañana" ? "M" : "T";
                      return (
                        <span
                          key={sh.id}
                          className={`cover-dot-pill ${sh.struck || sh.status === "baja" ? "is-struck" : ""}`}
                          style={{ borderColor: chipColor }}
                          title={`${sh.ownerLabel} · ${sh.shiftUpper}`}
                        >
                          <span
                            className="dot-sm"
                            style={{ backgroundColor: chipColor }}
                          />
                          {mt}:{initial}
                        </span>
                      );
                    })}
                  </div>
                )}

                {/* Unfolded Z Fold 7 / wide view uniform pill chips */}
                {dayShifts.length > 0 && (
                  <div className="unfolded-shifts-list">
                    {dayShifts.map(sh => {
                      const chipColor = getShiftColorHex(sh, profileLabel, colors);
                      const shortTag =
                        sh.kind === "Mañana"
                          ? "M"
                          : sh.kind === "Tarde"
                          ? "T"
                          : (sh.shiftUpper || sh.kind).slice(0, 1);
                      return (
                        <span
                          key={sh.id}
                          className={`shift-pill-inline ${sh.struck || sh.status === "baja" ? "is-struck" : ""}`}
                          style={{ borderLeftColor: chipColor }}
                          title={`${sh.ownerLabel} · ${sh.shiftUpper} (${sh.startTime}-${sh.endTime})`}
                        >
                          <span
                            className="dot-sm"
                            style={{ backgroundColor: chipColor }}
                          />
                          {shortTag}:{sh.ownerLabel}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Detalle del día seleccionado para leer y cambiar cómodamente */}
        <div className="day-detail-strip">
          <div className="toolbar-row" style={{ marginBottom: 4 }}>
            <div style={{ fontSize: "0.8rem", fontWeight: 700 }}>
              {getWeekdayNameEs(selectedDayIso)} {formatDateEs(selectedDayIso)}
              {selectedDayBadge && (
                <span
                  className="day-badge-pill"
                  style={{ backgroundColor: selectedDayBadge.color, marginLeft: 6 }}
                >
                  {selectedDayBadge.badgeType}
                </span>
              )}
            </div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => openNewModal(selectedDayIso)}
            >
              + Turno este día
            </button>
          </div>

          {selectedDayShifts.length === 0 ? (
            <div className="note" style={{ marginTop: 2 }}>
              Sin turnos visibles para este día con el filtro actual.
            </div>
          ) : (
            selectedDayShifts.map(sh => {
              const chipColor = getShiftColorHex(sh, profileLabel, colors);
              const isStruck = Boolean(sh.struck || sh.status === "baja");
              return (
                <div
                  key={sh.id}
                  className={`day-detail-item ${isStruck ? "is-struck" : ""}`.trim()}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                    <span
                      className="dot-sm"
                      style={{ backgroundColor: chipColor, width: 8, height: 8 }}
                    />
                    <div style={{ minWidth: 0 }}>
                      <strong>{sh.ownerLabel}</strong> ·{" "}
                      <span>{(sh.shiftUpper || sh.kind).toUpperCase()}</span>{" "}
                      <span style={{ color: "var(--muted)" }}>
                        ({sh.startTime}-{sh.endTime})
                      </span>
                      {visibility.showNotes && sh.notes && (
                        <div style={{ fontSize: "0.72rem", color: "var(--muted)" }}>
                          {sh.notes}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="actions-inline">
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => openEditModal(sh, true)}
                    >
                      ⇄ Cambio
                    </button>
                    {canUndo &&
                      onUndoShifts &&
                      (lastChangedIds.includes(sh.id) ||
                        Boolean(sh.struck) ||
                        sh.status === "baja" ||
                        sh.status === "incidencia" ||
                        sh.status === "cobertura") && (
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setConfirmUndoOpen(true)}
                          title="Deshacer el último cambio"
                        >
                          ↩ Deshacer
                        </button>
                      )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      <div className="card">
        <div className="segmented-bar" style={{ marginBottom: 8 }}>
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
            {profileLabel}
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

        <div className="layer-pills">
          <button
            type="button"
            className={`layer-btn ${visibility.showAdynaShifts ? "is-on" : ""}`}
            onClick={() =>
              onUpdateVisibility({
                ...visibility,
                showAdynaShifts: !visibility.showAdynaShifts
              })
            }
          >
            {visibility.showAdynaShifts ? "◉ Turnos ADYNA" : "○ Turnos ADYNA"}
          </button>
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
            {visibility.showDaySummary ? "◉ Destaque M/T/P" : "○ Destaque M/T/P"}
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
            {visibility.showCoworkers ? "◉ Equipo" : "○ Equipo"}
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
            {visibility.hidePast ? "○ Pasados" : "◉ Pasados"}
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
            {visibility.showNotes ? "◉ Notas" : "○ Notas"}
          </button>
        </div>
      </div>

      {showImportBox && (
        <div className="card">
          <h3>Importar .ics, CSV o JSON</h3>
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
                    if (nextKind === "Mañana") {
                      setStartInput("06:30");
                      setEndInput("14:30");
                    } else if (nextKind === "Tarde") {
                      setStartInput("14:30");
                      setEndInput("22:30");
                    } else if (nextKind === "Partido") {
                      setStartInput("08:00");
                      setEndInput("14:00");
                    } else if (nextKind === "Especial") {
                      setStartInput("14:30");
                      setEndInput("20:00");
                    } else if (nextKind === "Noche") {
                      setStartInput("22:00");
                      setEndInput("06:30");
                    }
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

            <div className="grid-form" style={{ marginTop: 8 }}>
              <div className="field">
                <label htmlFor="repsolModalStatus">Estado / Constancia</label>
                <select
                  id="repsolModalStatus"
                  value={statusInput}
                  onChange={e =>
                    setStatusInput(
                      e.target.value as "activo" | "baja" | "incidencia" | "cobertura"
                    )
                  }
                >
                  <option value="activo">Activo</option>
                  <option value="cobertura">Cobertura</option>
                  <option value="incidencia">Incidencia (constancia)</option>
                  <option value="baja">Baja / Tachado (constancia)</option>
                </select>
              </div>
              <div className="field">
                <label htmlFor="repsolModalNotes">Observaciones / Motivo</label>
                <input
                  id="repsolModalNotes"
                  type="text"
                  value={notesInput}
                  onChange={e => setNotesInput(e.target.value)}
                  placeholder="Ej: Baja Elena · Cubre Adyna..."
                />
              </div>
            </div>

            {!isNewModal && editingShift && (
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  marginTop: 8,
                  fontSize: "0.82rem",
                  fontWeight: 600,
                  cursor: "pointer"
                }}
              >
                <input
                  type="checkbox"
                  checked={coverWithAdyna}
                  onChange={e => setCoverWithAdyna(e.target.checked)}
                />
                Cobertura sin intercambio real: si eliges un turno abajo, tacha ambos como constancia/descubierto y añade a {ownerInput || "ADYNA"} cubriendo ese turno
              </label>
            )}

            {!isNewModal && editingShift && (
              <div className="field" style={{ marginTop: 8 }}>
                <label htmlFor="repsolSwapSelect">
                  Intercambiar con turno próximo (solo próximos)
                </label>
                <select
                  id="repsolSwapSelect"
                  value={swapTargetId}
                  onChange={e => setSwapTargetId(e.target.value)}
                >
                  <option value="">-- Sin intercambio (solo editar) --</option>
                  {upcomingSwapCandidates.map(cand => (
                    <option key={cand.id} value={cand.id}>
                      {cand.dateEs || formatDateEs(cand.date)} ({cand.dayName}) ·{" "}
                      {(cand.shiftUpper || cand.kind).toUpperCase()} ({cand.startTime}-
                      {cand.endTime}) · {cand.ownerLabel}
                    </option>
                  ))}
                </select>
                {swapTargetId && (
                  <div className="field" style={{ marginTop: 8 }}>
                    <label htmlFor="repsolTargetNotes">
                      Incidencia / Observación del turno cambiado o cobertura
                    </label>
                    <input
                      id="repsolTargetNotes"
                      type="text"
                      value={targetNotesInput}
                      onChange={e => setTargetNotesInput(e.target.value)}
                      placeholder="Ej: Incidencia Elena · Cubre Adyna..."
                    />
                  </div>
                )}
              </div>
            )}

            <div className="actions-inline" style={{ justifyContent: "flex-end", marginTop: 12 }}>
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
              {canUndo && onUndoShifts && (
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setConfirmUndoOpen(true)}
                >
                  ↩ Deshacer último
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleSaveModal}
              >
                Guardar
              </button>
            </div>
          </div>
        </div>
      )}

      {confirmUndoOpen && onUndoShifts && (
        <div className="modal-bg">
          <div className="modal-box" style={{ maxWidth: 400 }}>
            <h3>Confirmar deshacer cambio</h3>
            <p className="card-desc" style={{ marginTop: 6 }}>
              ¿Seguro que quieres deshacer el último cambio o cobertura realizado en el cuadrante?
            </p>
            <div className="actions-inline" style={{ justifyContent: "flex-end" }}>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setConfirmUndoOpen(false)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  onUndoShifts();
                  setConfirmUndoOpen(false);
                  closeModal();
                }}
              >
                Sí, deshacer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

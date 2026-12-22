// Cuadrante Repsol PWA - Version: v0.3.19 - src/components/CalendarTab.tsx
import React, { useEffect, useMemo, useState } from "react";
import { RepsolSettings, RepsolShift } from "../types/roster";
import {
  createGoogleCalendar,
  GoogleCalEntry,
  listWritableGoogleCalendars,
  pushDayBadgeAdditiveToGoogle,
  pushShiftsAdditiveToGoogle,
  requestGoogleCalendarToken
} from "../services/googleCalendar";
import {
  buildDailySummaryItems,
  buildSingleCalendarWithDayBadgesIcs
} from "../utils/rosterHelpers";

interface CalendarTabProps {
  shifts: RepsolShift[];
  settings: RepsolSettings;
  onUpdateSettings: (nextSettings: RepsolSettings, syncNow?: boolean) => void;
}

export const CalendarTab: React.FC<CalendarTabProps> = ({
  shifts,
  settings,
  onUpdateSettings
}) => {
  const [selectedCalId, setSelectedCalId] = useState<string>(
    settings.googleCalendarId || ""
  );
  const [newCalName, setNewCalName] = useState<string>("Cuadrante Repsol");
  const [googleToken, setGoogleToken] = useState<string>("");
  const [googleCalendars, setGoogleCalendars] = useState<GoogleCalEntry[]>([]);
  const [statusMsg, setStatusMsg] = useState<string>("");
  const [syncMode, setSyncMode] = useState<"single" | "five">("five");
  const [busy, setBusy] = useState<boolean>(false);

  useEffect(() => {
    setSelectedCalId(settings.googleCalendarId || "");
  }, [settings.googleCalendarId]);

  const activeShifts = useMemo(
    () => shifts.filter(s => s.selected !== false),
    [shifts]
  );


  const handleDisconnectGoogle = () => {
    setGoogleToken("");
    setGoogleCalendars([]);
    setSelectedCalId("");
    onUpdateSettings(
      {
        ...settings,
        googleCalendarId: ""
      },
      false
    );
    setStatusMsg(
      "Sesión de Google desconectada en esta app. Ya puede conectar Adyna con su cuenta."
    );
  };

  const handleDownloadIcs = () => {
    const list = activeShifts.length > 0 ? activeShifts : shifts;
    const icsContent = buildSingleCalendarWithDayBadgesIcs(
      newCalName.trim() || "Cuadrante Repsol",
      list,
      settings.profileLabel || "ADYNA",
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

  const handleConnectAndList = async () => {
    setBusy(true);
    setStatusMsg("Conectando con Google Calendar...");
    try {
      let token = googleToken;
      if (!token) {
        token = await requestGoogleCalendarToken(settings.googleClientId || "");
        setGoogleToken(token);
      }
      const list = await listWritableGoogleCalendars(token);
      setGoogleCalendars(list);
      if (list.length === 0) {
        setStatusMsg(
          "No hay calendarios con escritura. Pulsa 'Crear calendario nuevo' para crearlo."
        );
      } else {
        const chosen = list.some(c => c.id === selectedCalId)
          ? selectedCalId
          : list[0].id;
        setSelectedCalId(chosen);
        onUpdateSettings({ ...settings, googleCalendarId: chosen }, false);
        setStatusMsg(`Conectado (${list.length} calendarios disponibles).`);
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
      setGoogleCalendars(prev => [...prev.filter(c => c.id !== created.id), created]);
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


  const handleSyncFiveCalendars = async () => {
    setBusy(true);
    setStatusMsg("Preparando los 5 calendarios en Google Calendar...");
    try {
      let token = googleToken;
      if (!token) {
        token = await requestGoogleCalendarToken(settings.googleClientId || "");
        setGoogleToken(token);
      }
      const existingList =
        googleCalendars.length > 0
          ? googleCalendars
          : await listWritableGoogleCalendars(token);
      setGoogleCalendars(existingList);

      const profile = (settings.profileLabel || "ADYNA").trim().toUpperCase();
      const baseList = (activeShifts.length > 0 ? activeShifts : shifts).filter(
        s => !s.struck && s.status !== "baja"
      );

      const buckets: { key: string; title: string; items: RepsolShift[] }[] = [
        {
          key: "adyna",
          title: `Repsol · ${profile}`,
          items: baseList.filter(s => String(s.ownerLabel || "").trim().toUpperCase() === profile)
        },
        {
          key: "morning",
          title: "Repsol · Turno Mañana",
          items: baseList.filter(s => String(s.kind || "").toLowerCase().includes("mañana"))
        },
        {
          key: "afternoon",
          title: "Repsol · Turno Tarde",
          items: baseList.filter(s => String(s.kind || "").toLowerCase().includes("tarde"))
        },
        {
          key: "split",
          title: "Repsol · Turno Partido",
          items: baseList.filter(s => String(s.kind || "").toLowerCase().includes("partido"))
        },
        {
          key: "team",
          title: "Repsol · Equipo / Cambios",
          items: baseList.filter(s => String(s.ownerLabel || "").trim().toUpperCase() !== profile)
        }
      ];

      let totalAdded = 0;
      let totalSkipped = 0;
      for (const b of buckets) {
        let cal = existingList.find(
          c => c.summary.trim().toLowerCase() === b.title.toLowerCase()
        );
        if (!cal) {
          cal = await createGoogleCalendar(token, b.title);
          existingList.push(cal);
        }
        const res = await pushShiftsAdditiveToGoogle(token, cal.id, b.items, profile);
        totalAdded += res.added;
        totalSkipped += res.skipped;
      }
      setGoogleCalendars(existingList);
      setStatusMsg(
        `5 calendarios sincronizados con colores (${totalAdded} añadidos, ${totalSkipped} omitidos por duplicado).`
      );
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Error al sincronizar los 5 calendarios."
      );
    } finally {
      setBusy(false);
    }
  };

  const handleSyncSingleCalendar = async () => {
    setBusy(true);
    setStatusMsg("Sincronizando calendario único sin duplicados...");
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
      const dayBadges = buildDailySummaryItems(
        list,
        settings.profileLabel || "ADYNA",
        settings.colors
      );
      let badgesAdded = 0;
      for (const b of dayBadges) {
        const ok = await pushDayBadgeAdditiveToGoogle(
          token,
          targetId,
          b.date,
          b.badgeType,
          b.detail
        );
        if (ok) badgesAdded += 1;
      }
      setStatusMsg(
        `Listo sin duplicados: ${result.added} turnos añadidos (${result.skipped} ya existentes) y ${badgesAdded} marcas diarias (MAÑANA/TARDE/PARTIDO).`
      );
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : "Error al sincronizar con Google Calendar."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card">
      <h2>Calendario Único (Seleccionar o Crear) y .ICS</h2>
      <p className="card-desc">
        Elige un calendario existente o crea uno nuevo. Si no hay ninguno seleccionado al
        sincronizar, se creará uno automáticamente y se añadirán solo eventos nuevos sin
        duplicar ni borrar eventos previos.
      </p>

      <div className="grid-form">
        <div className="field">
          <label htmlFor="repsolGcalSelect">1. Seleccionar calendario existente</label>
          <select
            id="repsolGcalSelect"
            value={selectedCalId}
            onChange={e => {
              const val = e.target.value;
              setSelectedCalId(val);
              onUpdateSettings({ ...settings, googleCalendarId: val }, false);
            }}
          >
            <option value="">-- Sin seleccionar (se creará uno nuevo) --</option>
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

      <div className="layer-pills" style={{ marginBottom: 10 }}>
        <button
          type="button"
          className={`layer-btn ${syncMode === "five" ? "is-on" : ""}`}
          onClick={() => setSyncMode("five")}
        >
          5 calendarios (destaca ADYNA + colores)
        </button>
        <button
          type="button"
          className={`layer-btn ${syncMode === "single" ? "is-on" : ""}`}
          onClick={() => setSyncMode("single")}
        >
          1 calendario (con colores)
        </button>
      </div>
      <div className="actions">
        <button
          type="button"
          className="btn btn-sm"
          disabled={busy}
          onClick={handleConnectAndList}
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
        {syncMode === "five" ? (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={busy}
            onClick={handleSyncFiveCalendars}
          >
            Sincronizar 5 calendarios
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={busy}
            onClick={handleSyncSingleCalendar}
          >
            Sincronizar sin duplicados
          </button>
        )}
        <button
          type="button"
          className="btn btn-sm"
          disabled={busy}
          onClick={handleDownloadIcs}
        >
          Descargar .ics
        </button>
        <button
          type="button"
          className="btn btn-sm"
          disabled={busy}
          onClick={handleDisconnectGoogle}
        >
          Desconectar Google
        </button>
      </div>

      {statusMsg && <p className="note">{statusMsg}</p>}
    </div>
  );
};

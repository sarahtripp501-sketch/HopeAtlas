"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Plus, X, Pencil, Trash2, Calendar as CalendarIcon } from "lucide-react";
import { supabase, getOrCreateSessionId } from "../../lib/supabase";
import { syncReminders } from "../../lib/nativeReminders";
import { theme, skyGradient, fonts } from "../../lib/theme";

// Today's date as YYYY-MM-DD in the phone's own time zone. (toISOString uses
// UTC, which gives tomorrow's date for people in the evening on the West Coast.)
function localDateString(d) {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return d.getFullYear() + "-" + mm + "-" + dd;
}

// appt_time is stored as a raw 24-hour string (e.g. "18:14") from an HTML
// time input — this converts it to normal 12-hour AM/PM format for display.
function formatTime12hr(timeStr) {
  if (!timeStr) return "";
  const [hourStr, minuteStr] = timeStr.split(":");
  const hour = parseInt(hourStr, 10);
  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${minuteStr} ${period}`;
}

// appt_date is stored as "2026-08-13" — this makes it read naturally instead
// of showing the raw ISO date.
function formatDateReadable(dateStr) {
  if (!dateStr) return "";
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}

export default function AppointmentsPage() {
  const router = useRouter();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    loadAppointments();
  }, []);

  async function loadAppointments() {
    const sessionId = await getOrCreateSessionId();
    const { data, error } = await supabase
      .from("appointments")
      .select("*")
      .eq("session_id", sessionId)
      .order("appt_date", { ascending: true })
      .order("appt_time", { ascending: true });

    if (error) {
      console.error(error);
    } else {
      setAppointments(data || []);
    }
    setLoading(false);
  }

  function openNewForm() {
    setEditingId(null);
    setTitle("");
    setDate(localDateString(new Date()));
    setTime("");
    setError("");
    setShowForm(true);
  }

  function openEditForm(appt) {
    setEditingId(appt.id);
    setTitle(appt.title);
    setDate(appt.appt_date);
    setTime(appt.appt_time || "");
    setError("");
    setShowForm(true);
  }

  async function handleSave() {
    if (!title.trim() || !date) {
      setError("Please add a title and a date.");
      return;
    }
    setError("");

    const sessionId = await getOrCreateSessionId();

    if (editingId) {
      const { error } = await supabase
        .from("appointments")
        .update({ title: title.trim(), appt_date: date, appt_time: time || null })
        .eq("id", editingId)
        .eq("session_id", sessionId);

      if (error) {
        console.error(error);
        setError("Couldn't save. Please try again.");
        return;
      }
    } else {
      const { error } = await supabase.from("appointments").insert({
        session_id: sessionId,
        title: title.trim(),
        appt_date: date,
        appt_time: time || null,
      });

      if (error) {
        console.error(error);
        setError("Couldn't save. Please try again.");
        return;
      }
    }

    setShowForm(false);
    setEditingId(null);
    setTitle("");
    setDate("");
    setTime("");
    await loadAppointments();

    // Schedule the day-before and hour-before reminders on this phone. If
    // this is the first one, the iPhone asks for permission here.
    await syncReminders(sessionId, { ask: true });
    router.push("/");
  }

  async function handleDelete(id) {
    const confirmed = window.confirm("Delete this appointment? This can't be undone.");
    if (!confirmed) return;

    const sessionId = await getOrCreateSessionId();
    const { error } = await supabase
      .from("appointments")
      .delete()
      .eq("id", id)
      .eq("session_id", sessionId);

    if (error) {
      console.error(error);
      return;
    }

    await loadAppointments();
    await syncReminders(sessionId);
  }

  return (
    <div style={styles.page}>
      <style>{`
        .ha-field::-webkit-date-and-time-value { text-align: left; min-height: 20px; }
        .ha-field::-webkit-datetime-edit { padding: 0; }
      `}</style>
      <div style={styles.header}>
        <h1 style={styles.heading}>Appointment Organizer</h1>
        <button style={styles.addButton} onClick={openNewForm} aria-label="Add appointment">
          <Plus size={20} />
        </button>
      </div>

      {showForm && (
        <div style={styles.formOverlay}>
          <div style={styles.formCard} role="dialog" aria-modal="true" aria-labelledby="appt-form-title">
            <div style={styles.formHeader}>
              <span id="appt-form-title" style={styles.formTitle}>
                {editingId ? "Edit Appointment" : "New Appointment"}
              </span>
              <button
                style={styles.closeButton}
                onClick={() => setShowForm(false)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <label htmlFor="appt-title" style={styles.label}>Title</label>
            <input
              id="appt-title"
              style={styles.input}
              placeholder="e.g. Oncology follow-up"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError("");
              }}
            />
            <label htmlFor="appt-date" style={styles.label}>Date</label>
            <input
              id="appt-date"
              className="ha-field"
              style={styles.input}
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setError("");
              }}
            />
            <label htmlFor="appt-time" style={styles.label}>Time (optional)</label>
            <input
              id="appt-time"
              className="ha-field"
              style={styles.input}
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
            />

            {error && (
              <p role="alert" style={styles.error}>{error}</p>
            )}

            <button style={styles.saveButton} onClick={handleSave}>
              Save
            </button>
          </div>
        </div>
      )}

      <div style={styles.list}>
        {loading && <p style={styles.empty}>Loading...</p>}
        {!loading && appointments.length === 0 && (
          <p style={styles.empty}>No appointments yet. Tap + to add one.</p>
        )}
        {appointments.map((appt) => (
          <AppointmentItem
            key={appt.id}
            appt={appt}
            onEdit={() => openEditForm(appt)}
            onDelete={() => handleDelete(appt.id)}
          />
        ))}
      </div>
    </div>
  );
}

function AppointmentItem({ appt, onEdit, onDelete }) {
  // No time entered = an all-day calendar event; otherwise default to 1 hour.
  const allDay = !appt.appt_time;
  const startDate = buildDate(appt.appt_date, appt.appt_time || "00:00");
  const endDate = new Date(
    startDate.getTime() + (allDay ? 24 * 60 * 60 * 1000 : 60 * 60 * 1000)
  );

  const googleUrl = buildGoogleCalendarUrl(appt.title, startDate, endDate, allDay);

  function downloadIcs() {
    const ics = buildIcs(appt.title, startDate, endDate, allDay);
    const blob = new Blob([ics], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${appt.title.replace(/\s+/g, "_")}.ics`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div style={styles.item}>
      <div style={styles.itemTop}>
        <div>
          <div style={styles.itemTitle}>{appt.title}</div>
          <div style={styles.itemMeta}>
            {formatDateReadable(appt.appt_date)}
            {appt.appt_time ? ` at ${formatTime12hr(appt.appt_time)}` : ""}
          </div>
        </div>
        <div style={{ display: "flex", gap: "6px" }}>
          <button style={styles.iconButton} onClick={onEdit}>
            <Pencil size={16} />
          </button>
          <button style={styles.iconButton} onClick={onDelete}>
            <Trash2 size={16} />
          </button>
        </div>
      </div>

     <div style={styles.calendarRow}>
<a
          href={googleUrl}
          target="_blank"
          rel="noopener noreferrer"
          style={styles.calendarLink}
        >
          <CalendarIcon size={14} style={{ marginRight: "5px" }} />
          Add to Google Calendar
        </a>
        <button style={styles.calendarLink} onClick={downloadIcs}>
          <CalendarIcon size={14} style={{ marginRight: "5px" }} />
          Add to Apple Calendar
        </button>
      </div>
    </div>
  );
}

function buildDate(dateStr, timeStr) {
  // dateStr: "YYYY-MM-DD", timeStr: "HH:MM"
  return new Date(`${dateStr}T${timeStr}`);
}

function pad(n) {
  return String(n).padStart(2, "0");
}

function toUtcStamp(d) {
  return (
    d.getUTCFullYear() +
    pad(d.getUTCMonth() + 1) +
    pad(d.getUTCDate()) +
    "T" +
    pad(d.getUTCHours()) +
    pad(d.getUTCMinutes()) +
    pad(d.getUTCSeconds()) +
    "Z"
  );
}

function toLocalDateStamp(d) {
  return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
}

function buildGoogleCalendarUrl(title, start, end, allDay) {
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: allDay
      ? `${toLocalDateStamp(start)}/${toLocalDateStamp(end)}`
      : `${toUtcStamp(start)}/${toUtcStamp(end)}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function buildIcs(title, start, end, allDay) {
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Hope Atlas//appointments//EN",
    "BEGIN:VEVENT",
    `UID:${Date.now()}@hopeatlas.co`,
    `DTSTAMP:${toUtcStamp(new Date())}`,
    allDay ? `DTSTART;VALUE=DATE:${toLocalDateStamp(start)}` : `DTSTART:${toUtcStamp(start)}`,
    allDay ? `DTEND;VALUE=DATE:${toLocalDateStamp(end)}` : `DTEND:${toUtcStamp(end)}`,
    `SUMMARY:${title}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
const styles = {
  page: {
    minHeight: "100vh",
    background: skyGradient,
    backgroundAttachment: "fixed",
    padding: "20px 16px",
    paddingBottom: "120px", // clears the fixed tab bar
    maxWidth: "600px",
    margin: "0 auto",
    fontFamily: fonts.body,
    color: theme.navy,
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "18px",
  },
  heading: {
    fontFamily: fonts.heading,
    fontSize: "28px",
    fontWeight: 600,
    color: theme.navy,
    margin: 0,
  },
  addButton: {
    background: theme.navy,
    border: "none",
    borderRadius: "14px",
    width: "44px",
    height: "44px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    color: theme.gold,
    flexShrink: 0,
  },
  formOverlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(28,43,72,0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 50,
    padding: "20px",
  },
  formCard: {
    background: "#EEF3F8",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "20px",
    width: "100%",
    maxWidth: "360px",
  },
  formHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "14px",
  },
  formTitle: {
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "20px",
    color: theme.navy,
  },
  closeButton: {
    background: "none",
    border: "none",
    cursor: "pointer",
    color: theme.navy,
    width: "44px",
    height: "44px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    display: "block",
    fontSize: "14px",
    fontWeight: 600,
    color: theme.navy,
    marginBottom: "4px",
  },
  // Same height and width for text, date and time fields; appearance:none and
  // minWidth:0 stop iPhone date/time inputs from overflowing the card.
  input: {
    display: "block",
    width: "100%",
    minWidth: 0,
    minHeight: "48px",
    padding: "13px 12px",
    lineHeight: "20px",
    marginBottom: "12px",
    borderRadius: "10px",
    border: `1px solid ${theme.mountain}`,
    fontSize: "16px",
    fontFamily: "inherit",
    textAlign: "left",
    background: "#FFFFFF",
    color: theme.navy,
    boxSizing: "border-box",
    WebkitAppearance: "none",
    appearance: "none",
  },
  error: {
    margin: "0 0 10px",
    fontSize: "14px",
    color: "#9B2C2C",
    fontWeight: 600,
  },
  saveButton: {
    width: "100%",
    minHeight: "48px",
    padding: "12px",
    borderRadius: "12px",
    border: "none",
    background: theme.navy,
    color: "#FFFFFF",
    fontWeight: 600,
    fontSize: "16px",
    cursor: "pointer",
  },
  list: { display: "flex", flexDirection: "column", gap: "12px" },
  empty: {
    color: theme.muted,
    fontSize: "14px",
    textAlign: "center",
    marginTop: "40px",
  },
  item: {
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "14px 16px",
  },
  itemTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  itemTitle: {
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "18px",
    color: theme.navy,
  },
  itemMeta: { fontSize: "13px", color: theme.muted, marginTop: "4px" },
  iconButton: {
    background: "#FFFFFF",
    border: `1px solid ${theme.mountain}`,
    borderRadius: "10px",
    width: "44px",
    height: "44px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    color: theme.navy,
  },
  calendarRow: {
    display: "flex",
    gap: "16px",
    marginTop: "12px",
    flexWrap: "wrap",
  },
  calendarLink: {
    display: "flex",
    alignItems: "center",
    fontSize: "13px",
    color: theme.slate,
    fontWeight: 600,
    textDecoration: "none",
    background: "none",
    border: "none",
    cursor: "pointer",
    padding: 0,
    minHeight: "32px",
    fontFamily: "inherit",
  },
};
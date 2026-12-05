"use client";

import { useState, useEffect } from "react";
import { Plus, X, Pencil, Trash2 } from "lucide-react";
import { supabase, getOrCreateSessionId } from "../../lib/supabase";
import { theme, skyGradient, fonts } from "../../lib/theme";

export default function DiagnosisPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [title, setTitle] = useState("");
  const [details, setDetails] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventType, setEventType] = useState("milestone");

  useEffect(() => {
    loadEvents();
  }, []);

  async function loadEvents() {
    const sessionId = await getOrCreateSessionId();
    const { data, error } = await supabase
      .from("diagnosis_events")
      .select("*")
      .eq("session_id", sessionId)
      .order("event_date", { ascending: true });

    if (!error) setEvents(data || []);
    setLoading(false);
  }

  function openNewForm() {
    setEditingId(null);
    setTitle("");
    setDetails("");
    setEventDate("");
    setEventType("milestone");
    setShowForm(true);
  }

  function openEditForm(ev) {
    setEditingId(ev.id);
    setTitle(ev.title);
    setDetails(ev.details || "");
    setEventDate(ev.event_date);
    setEventType(ev.event_type || "milestone");
    setShowForm(true);
  }

  async function handleSave() {
    if (!title || !eventDate) return;

    const sessionId = await getOrCreateSessionId();

    if (editingId) {
      const { error } = await supabase
        .from("diagnosis_events")
        .update({
          title,
          details,
          event_date: eventDate,
          event_type: eventType,
        })
        .eq("id", editingId)
        .eq("session_id", sessionId);

      if (error) {
        console.error(error);
        return;
      }
    } else {
      const { error } = await supabase.from("diagnosis_events").insert({
        session_id: sessionId,
        title,
        details,
        event_date: eventDate,
        event_type: eventType,
      });

      if (error) {
        console.error(error);
        return;
      }
    }

    setShowForm(false);
    setEditingId(null);
    setTitle("");
    setDetails("");
    setEventDate("");
    setEventType("milestone");
    await loadEvents();
  }

  async function handleDelete(id) {
    const confirmed = window.confirm("Delete this event? This can't be undone.");
    if (!confirmed) return;

    const sessionId = await getOrCreateSessionId();
    const { error } = await supabase
      .from("diagnosis_events")
      .delete()
      .eq("id", id)
      .eq("session_id", sessionId);

    if (error) {
      console.error(error);
      return;
    }

    await loadEvents();
  }

  const current = events.length > 0 ? events[events.length - 1] : null;

  return (
    <div style={styles.page}>
      <div style={styles.wrap}>
        <div style={styles.header}>
          <div>
            <span style={styles.eyebrow}>My Journey</span>
            <h1 style={styles.heading}>My Diagnosis</h1>
            <p style={styles.subheading}>
              A record of key moments in your diagnosis — new findings, staging changes,
              progression. Keeping this updated builds a clear picture over time, both for
              yourself and to share with your care team through the printable Care Summary.
            </p>
          </div>
          <button style={styles.addButton} onClick={openNewForm}>
            <Plus size={20} />
          </button>
        </div>

        {current && (
          <div style={styles.currentCard}>
            <div style={styles.currentLabel}>Current status</div>
            <div style={styles.currentTitle}>
              {current.details || current.title}
            </div>
          </div>
        )}

        {showForm && (
          <div style={styles.formOverlay}>
            <div style={styles.formCard}>
              <div style={styles.formHeader}>
                <span style={styles.formTitle}>
                  {editingId ? "Edit event" : "Add event"}
                </span>
                <button
                  style={styles.closeButton}
                  onClick={() => setShowForm(false)}
                >
                  <X size={20} />
                </button>
              </div>

              <input
                style={styles.input}
                placeholder="Title (e.g. Restaging scan)"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <input
                style={styles.input}
                placeholder="Details (e.g. Progressed to stage 4)"
                value={details}
                onChange={(e) => setDetails(e.target.value)}
              />
              <input
                style={styles.input}
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
              />
              <select
                style={styles.input}
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
              >
                <option value="milestone">Milestone</option>
                <option value="progression">Progression</option>
              </select>

              <button style={styles.saveButton} onClick={handleSave}>
                Save
              </button>
            </div>
          </div>
        )}

        {loading && <p style={styles.empty}>Loading...</p>}
        {!loading && events.length === 0 && (
          <p style={styles.empty}>No diagnosis history yet. Tap + to add the first event.</p>
        )}

        {!loading && events.length > 0 && (
          <div style={styles.timeline}>
            <div style={styles.timelineLine} />
            {events.map((ev) => (
              <div key={ev.id} style={styles.timelineItem}>
                <div
                  style={{
                    ...styles.dot,
                                       background: ev.event_type === "progression" ? "#B5502B" : theme.slate,
                  }}
                />
                <div style={styles.itemTop}>
                  <div>
                    <div style={styles.eventDate}>{ev.event_date}</div>
                    <div style={styles.eventTitle}>{ev.title}</div>
                    {ev.details && <div style={styles.eventDetails}>{ev.details}</div>}
                  </div>
                  <div style={styles.itemActions}>
                    <button style={styles.iconButton} onClick={() => openEditForm(ev)}>
                      <Pencil size={14} />
                    </button>
                    <button style={styles.iconButton} onClick={() => handleDelete(ev.id)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
const styles = {
  page: { minHeight: "100vh", background: skyGradient, backgroundAttachment: "fixed" },
  wrap: {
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
    alignItems: "flex-start",
    marginBottom: "18px",
    gap: "12px",
  },
  eyebrow: {
    fontSize: "12px",
    fontWeight: 600,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    color: theme.slate,
    display: "block",
    marginBottom: "4px",
  },
  heading: {
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "28px",
    color: theme.navy,
    margin: 0,
  },
  subheading: {
    fontSize: "13.5px",
    color: theme.muted,
    marginTop: "6px",
    lineHeight: 1.5,
    maxWidth: "440px",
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
  currentCard: {
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "16px",
    marginBottom: "22px",
  },
  currentLabel: {
    fontSize: "12px",
    fontWeight: 600,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: theme.slate,
    marginBottom: "4px",
  },
  currentTitle: {
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "19px",
    color: theme.navy,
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
  closeButton: { background: "none", border: "none", cursor: "pointer", color: theme.navy },
  input: {
    width: "100%",
    padding: "11px",
    marginBottom: "10px",
    borderRadius: "10px",
    border: `1px solid ${theme.mountain}`,
    fontSize: "14px",
    background: "#FFFFFF",
    color: theme.navy,
    fontFamily: "inherit",
    boxSizing: "border-box",
  },
  saveButton: {
    width: "100%",
    padding: "12px",
    borderRadius: "12px",
    border: "none",
    background: theme.navy,
    color: "#FFFFFF",
    fontWeight: 600,
    fontSize: "14px",
    cursor: "pointer",
  },
  empty: { color: theme.muted, fontSize: "14px", textAlign: "center", marginTop: "40px" },
  timeline: { position: "relative", paddingLeft: "28px" },
  timelineLine: {
    position: "absolute",
    left: "7px",
    top: "6px",
    bottom: "6px",
    width: "2px",
    background: theme.navy,
    opacity: 0.35,
  },
  timelineItem: {
    position: "relative",
    marginBottom: "14px",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "16px",
    padding: "12px 14px",
  },
  dot: {
    position: "absolute",
    left: "-28px",
    top: "16px",
    width: "14px",
    height: "14px",
    borderRadius: "50%",
    border: `2px solid ${theme.navy}`,
    boxSizing: "border-box",
  },
  itemTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  itemActions: {
    display: "flex",
    gap: "6px",
    flexShrink: 0,
  },
  eventDate: { fontSize: "12.5px", color: theme.muted, marginBottom: "2px" },
  eventTitle: {
    fontFamily: fonts.heading,
    fontSize: "17px",
    fontWeight: 600,
    color: theme.navy,
  },
  eventDetails: { fontSize: "13.5px", color: theme.muted, marginTop: "2px" },
  iconButton: {
    background: "#FFFFFF",
    border: `1px solid ${theme.mountain}`,
    borderRadius: "10px",
    width: "36px",
    height: "36px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    color: theme.navy,
  },
};
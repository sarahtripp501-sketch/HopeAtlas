"use client";

import { useState, useEffect } from "react";
import { Plus, X, Pencil, Trash2, Pill, Clock } from "lucide-react";
import { supabase, getOrCreateSessionId } from "../../lib/supabase";
import { isNativeApp, syncReminders } from "../../lib/nativeReminders";
import { theme, skyGradient, fonts } from "../../lib/theme";

const STATUS_OPTIONS = ["Active", "Paused", "Discontinued"];

export default function MedicationsPage() {
  const [medications, setMedications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [dosage, setDosage] = useState("");
  const [frequency, setFrequency] = useState("");
  const [status, setStatus] = useState(STATUS_OPTIONS[0]);
  const [notes, setNotes] = useState("");
  const [reminderTimes, setReminderTimes] = useState([]);
  const [error, setError] = useState("");
  const [inApp, setInApp] = useState(false);

  useEffect(() => {
    loadMedications();
    setInApp(isNativeApp());
  }, []);

  async function loadMedications() {
    const sessionId = await getOrCreateSessionId();
    const { data, error } = await supabase
      .from("medications")
      .select("*")
      .eq("session_id", sessionId)
      .order("id", { ascending: true });

    if (!error) setMedications(data || []);
    setLoading(false);
  }

  function openNewForm() {
    setEditingId(null);
    setName("");
    setDosage("");
    setFrequency("");
    setStatus(STATUS_OPTIONS[0]);
    setNotes("");
    setReminderTimes([]);
    setError("");
    setShowForm(true);
  }

  function openEditForm(m) {
    setEditingId(m.id);
    setName(m.name);
    setDosage(m.dosage || "");
    setFrequency(m.frequency || "");
    setStatus(m.status || STATUS_OPTIONS[0]);
    setNotes(m.notes || "");
    setReminderTimes(m.reminder_times || []);
    setError("");
    setShowForm(true);
  }

  function addReminderTime() {
    if (reminderTimes.length >= 3) return;
    setReminderTimes((prev) => [...prev, "08:00"]);
  }

  function updateReminderTime(index, value) {
    setReminderTimes((prev) => prev.map((t, i) => (i === index ? value : t)));
  }

  function removeReminderTime(index) {
    setReminderTimes((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSave() {
    if (!name.trim()) {
      setError("Please add the medication name.");
      return;
    }
    setError("");
    const sessionId = await getOrCreateSessionId();

    if (editingId) {
      const { error } = await supabase
        .from("medications")
        .update({ name: name.trim(), dosage, frequency, status, notes, reminder_times: reminderTimes })
        .eq("id", editingId)
        .eq("session_id", sessionId);
      if (error) {
        console.error(error);
        setError("Couldn't save. Please try again.");
        return;
      }
    } else {
      const { error } = await supabase.from("medications").insert({
        session_id: sessionId,
        name: name.trim(),
        dosage,
        frequency,
        status,
        notes,
        reminder_times: reminderTimes,
      });
      if (error) {
        console.error(error);
        setError("Couldn't save. Please try again.");
        return;
      }
    }

    setShowForm(false);
    setEditingId(null);
    await loadMedications();

    // Put the reminder times on this phone. If this is the first reminder,
    // this is also when the iPhone asks for notification permission.
    await syncReminders(sessionId, { ask: reminderTimes.length > 0 });
  }

  async function handleDelete(id) {
    const confirmed = window.confirm("Delete this medication? This can't be undone.");
    if (!confirmed) return;

    const sessionId = await getOrCreateSessionId();
    const { error } = await supabase
      .from("medications")
      .delete()
      .eq("id", id)
      .eq("session_id", sessionId);

    if (error) return console.error(error);
    await loadMedications();
    await syncReminders(sessionId);
  }

  const active = medications.filter((m) => m.status === "Active");
  const other = medications.filter((m) => m.status !== "Active");

  return (
    <div style={styles.page}>
      <style>{`
        .ha-field::-webkit-date-and-time-value { text-align: left; min-height: 20px; }
        .ha-field::-webkit-datetime-edit { padding: 0; }
      `}</style>
      <div style={styles.header}>
        <div>
          <h1 style={styles.heading}>Medication Tracker</h1>
          <p style={styles.subheading}>
            Keep track of what you're taking, and optionally set reminder times so you get a
            nudge when it's time for a dose.
          </p>
        </div>
        <button style={styles.addButton} onClick={openNewForm} aria-label="Add medication">
          <Plus size={20} />
        </button>
      </div>

      {showForm && (
        <div style={styles.formOverlay}>
          <div style={styles.formCard} role="dialog" aria-modal="true" aria-labelledby="med-form-title">
            <div style={styles.formHeader}>
              <span id="med-form-title" style={styles.formTitle}>
                {editingId ? "Edit medication" : "Add medication"}
              </span>
              <button
                style={styles.closeButton}
                onClick={() => setShowForm(false)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </div>

            <label htmlFor="med-name" style={styles.fieldLabel}>Medication name</label>
            <input
              id="med-name"
              style={styles.input}
              placeholder="e.g. Tamoxifen"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <label htmlFor="med-dosage" style={styles.fieldLabel}>Dosage</label>
            <input
              id="med-dosage"
              style={styles.input}
              placeholder="e.g. 20 mg"
              value={dosage}
              onChange={(e) => setDosage(e.target.value)}
            />
            <label htmlFor="med-frequency" style={styles.fieldLabel}>Frequency</label>
            <input
              id="med-frequency"
              style={styles.input}
              placeholder="e.g. Twice daily"
              value={frequency}
              onChange={(e) => setFrequency(e.target.value)}
            />
            <label htmlFor="med-status" style={styles.fieldLabel}>Status</label>
            <select
              id="med-status"
              style={styles.select}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <label htmlFor="med-notes" style={styles.fieldLabel}>Notes (optional)</label>
            <textarea
              id="med-notes"
              style={{ ...styles.input, height: "auto", minHeight: "72px", padding: "12px" }}
              placeholder="Anything to remember"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />

            <div style={styles.fieldLabel}>Reminder times (optional)</div>
            {reminderTimes.map((t, i) => (
              <div key={i} style={styles.reminderRow}>
                <input
                  className="ha-field"
                  style={{ ...styles.input, marginBottom: 0, flex: 1 }}
                  type="time"
                  value={t}
                  aria-label={`Reminder time ${i + 1}`}
                  onChange={(e) => updateReminderTime(i, e.target.value)}
                />
                <button
                  type="button"
                  style={styles.removeTimeButton}
                  onClick={() => removeReminderTime(i)}
                  aria-label={`Remove reminder time ${i + 1}`}
                >
                  <X size={16} />
                </button>
              </div>
            ))}
            {reminderTimes.length < 3 && (
              <button type="button" style={styles.addTimeButton} onClick={addReminderTime}>
                <Clock size={14} style={{ marginRight: "6px" }} />
                Add a reminder time
              </button>
            )}
            {inApp && reminderTimes.length > 0 && (
              <p style={styles.reminderHint}>
                You'll get a notification on this phone at these times. The text never
                includes your medication name, so it stays private on your lock screen.
                We'll ask for notification permission when you save.
              </p>
            )}

            {error && (
              <p role="alert" style={styles.error}>{error}</p>
            )}

            <button style={styles.saveButton} onClick={handleSave}>
              Save
            </button>
          </div>
        </div>
      )}

      {loading && <p style={styles.empty}>Loading...</p>}
      {!loading && medications.length === 0 && (
        <p style={styles.empty}>No medications tracked yet. Tap + to add one.</p>
      )}

      {!loading && active.length > 0 && (
        <>
          <div style={styles.sectionLabel}>Active</div>
          <div style={styles.list}>
            {active.map((m) => (
              <MedCard key={m.id} m={m} onEdit={() => openEditForm(m)} onDelete={() => handleDelete(m.id)} />
            ))}
          </div>
        </>
      )}

      {!loading && other.length > 0 && (
        <>
          <div style={{ ...styles.sectionLabel, marginTop: "20px" }}>Paused / Discontinued</div>
          <div style={styles.list}>
            {other.map((m) => (
              <MedCard key={m.id} m={m} onEdit={() => openEditForm(m)} onDelete={() => handleDelete(m.id)} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function formatTime12hr(timeStr) {
  if (!timeStr) return "";
  const [hourStr, minuteStr] = timeStr.split(":");
  const hour = parseInt(hourStr, 10);
  const period = hour >= 12 ? "PM" : "AM";
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  return `${displayHour}:${minuteStr} ${period}`;
}

function MedCard({ m, onEdit, onDelete }) {
  const reminderTimes = m.reminder_times || [];
  return (
    <div style={styles.card}>
      <div style={styles.iconBox}>
        <Pill size={16} />
      </div>
      <div style={{ flex: 1 }}>
        <div style={styles.cardTitle}>{m.name}</div>
        <div style={styles.cardSubtitle}>
          {[m.dosage, m.frequency].filter(Boolean).join(" · ")}
        </div>
        {reminderTimes.length > 0 && (
          <div style={styles.reminderChipRow}>
            {reminderTimes.map((t, i) => (
              <span key={i} style={styles.reminderChip}>
                <Clock size={11} style={{ marginRight: "4px" }} />
                {formatTime12hr(t)}
              </span>
            ))}
          </div>
        )}
        {m.notes && <div style={styles.cardNotes}>{m.notes}</div>}
      </div>
      <div style={styles.cardActions}>
        <button style={styles.iconButton} onClick={onEdit} aria-label={`Edit ${m.name}`}>
          <Pencil size={16} />
        </button>
        <button style={styles.iconButton} onClick={onDelete} aria-label={`Delete ${m.name}`}>
          <Trash2 size={16} />
        </button>
      </div>
    </div>
  );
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
    alignItems: "flex-start",
    gap: "12px",
    marginBottom: "18px",
  },
  heading: {
    fontFamily: fonts.heading,
    fontSize: "28px",
    fontWeight: 600,
    color: theme.navy,
    margin: 0,
  },
  subheading: { fontSize: "13.5px", color: theme.muted, marginTop: "6px", lineHeight: 1.5 },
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
    maxHeight: "88vh",
    overflowY: "auto",
  },
  formHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" },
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
  fieldLabel: { fontSize: "14px", fontWeight: 600, color: theme.navy, display: "block", marginBottom: "4px", marginTop: "2px" },
  // Same height and width for every field; minWidth:0 and appearance:none keep
  // iPhone time inputs inside the card.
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
  select: {
    display: "block",
    width: "100%",
    minWidth: 0,
    height: "48px",
    padding: "0 12px",
    marginBottom: "12px",
    borderRadius: "10px",
    border: `1px solid ${theme.mountain}`,
    fontSize: "16px",
    fontFamily: "inherit",
    background: "#FFFFFF",
    color: theme.navy,
    boxSizing: "border-box",
  },
  error: { margin: "0 0 10px", fontSize: "14px", color: "#9B2C2C", fontWeight: 600 },
  reminderRow: { display: "flex", gap: "8px", alignItems: "center", marginBottom: "8px" },
  removeTimeButton: {
    background: "#FFFFFF",
    border: `1px solid ${theme.mountain}`,
    borderRadius: "10px",
    width: "48px",
    height: "48px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    flexShrink: 0,
    color: theme.navy,
  },
  reminderHint: {
    fontSize: "12px",
    color: theme.muted,
    lineHeight: 1.6,
    margin: "0 0 12px",
  },
  addTimeButton: {
    display: "flex",
    alignItems: "center",
    background: "none",
    border: `1.5px dashed ${theme.mountain}`,
    borderRadius: "10px",
    minHeight: "48px",
    padding: "0 14px",
    fontSize: "14px",
    fontWeight: 600,
    color: theme.slate,
    cursor: "pointer",
    marginBottom: "12px",
    fontFamily: "inherit",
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
  empty: { color: theme.muted, fontSize: "14px", textAlign: "center", marginTop: "40px" },
  sectionLabel: {
    fontSize: "12px",
    fontWeight: 600,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: theme.slate,
    marginBottom: "8px",
  },
  list: { display: "flex", flexDirection: "column", gap: "12px" },
  card: {
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "14px 16px",
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    background: "#FFFFFF",
  },
  iconBox: {
    width: "40px",
    height: "40px",
    borderRadius: "50%",
    background: theme.goldSoft,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: theme.navy,
    flexShrink: 0,
  },
  cardTitle: {
    fontFamily: fonts.heading,
    fontSize: "18px",
    fontWeight: 600,
    color: theme.navy,
  },
  cardSubtitle: { fontSize: "13px", color: theme.muted, marginTop: "2px" },
  reminderChipRow: { display: "flex", flexWrap: "wrap", gap: "6px", marginTop: "8px" },
  reminderChip: {
    display: "flex",
    alignItems: "center",
    fontSize: "12px",
    fontWeight: 600,
    color: theme.navy,
    background: theme.paleBlue,
    padding: "4px 10px",
    borderRadius: "999px",
  },
  cardNotes: { fontSize: "12.5px", color: theme.muted, marginTop: "6px" },
  cardActions: { display: "flex", gap: "6px", flexShrink: 0 },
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
};
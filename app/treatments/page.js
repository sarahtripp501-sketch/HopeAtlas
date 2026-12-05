"use client";

import { useState, useEffect } from "react";
import { Plus, X, Pencil, Trash2, ArrowLeft, Loader2 } from "lucide-react";
import { supabase, getOrCreateSessionId, getProfile } from "../../lib/supabase";
import { theme, skyGradient, fonts } from "../../lib/theme";

const TREATMENT_OPTIONS = [
  "Surgery",
  "Chemotherapy",
  "Radiation",
  "Immunotherapy",
  "Targeted Therapy",
  "Hormone Therapy",
  "Stem Cell / Bone Marrow Transplant",
  "Clinical Trial Treatment",
  "Palliative / Supportive Care",
  "Active Surveillance / Watchful Waiting",
];

export default function TreatmentsPage() {
  const [treatments, setTreatments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [treatmentType, setTreatmentType] = useState("");
  const [treatmentStage, setTreatmentStage] = useState("Ongoing");
  const [status, setStatus] = useState("");
  const [notes, setNotes] = useState("");
  const [startDate, setStartDate] = useState("");
  const [selected, setSelected] = useState(null);

  useEffect(() => {
    loadTreatments();
  }, []);

  async function loadTreatments() {
    const sessionId = await getOrCreateSessionId();
    const { data, error } = await supabase
      .from("treatments")
      .select("*")
      .eq("session_id", sessionId)
      .order("id", { ascending: true });

    if (!error) setTreatments(data || []);
    setLoading(false);
  }

  function openNewForm() {
    setEditingId(null);
    setName("");
    setTreatmentType("");
    setTreatmentStage("Ongoing");
    setStatus("");
    setNotes("");
    setStartDate("");
    setShowForm(true);
  }

  function openEditForm(t) {
    setEditingId(t.id);
    setName(t.name);
    setTreatmentType(t.treatment_type || "");
    setTreatmentStage(t.treatment_stage || "Ongoing");
    setStatus(t.status || "");
    setNotes(t.notes || "");
    setStartDate(t.start_date || "");
    setShowForm(true);
  }

  async function handleSave() {
    if (!name) return;
    const sessionId = await getOrCreateSessionId();

    if (editingId) {
      const { error } = await supabase
        .from("treatments")
        .update({ name, treatment_type: treatmentType, treatment_stage: treatmentStage, status, notes, start_date: startDate || null })
        .eq("id", editingId)
        .eq("session_id", sessionId);
      if (error) {
        console.error(error);
        return;
      }
    } else {
      const { error } = await supabase.from("treatments").insert({
        session_id: sessionId,
        name,
        treatment_type: treatmentType,
        treatment_stage: treatmentStage,
        status,
        notes,
        start_date: startDate || null,
      });
      if (error) {
        console.error(error);
        return;
      }
    }

    setShowForm(false);
    setEditingId(null);
    await loadTreatments();
    await syncProfileTreatmentSummary(sessionId);
  }

  // Keeps profiles.current_treatment / past_treatment automatically accurate
  // based on real Treatments entries, instead of being separately typed on
  // the Profile page — "fill it once, it shows everywhere."
  async function syncProfileTreatmentSummary(sessionId) {
    const { data } = await supabase
      .from("treatments")
      .select("name, treatment_stage")
      .eq("session_id", sessionId);

    const rows = data || [];
    const current = rows.filter((r) => r.treatment_stage !== "Completed").map((r) => r.name).join(", ");
    const past = rows.filter((r) => r.treatment_stage === "Completed").map((r) => r.name).join(", ");

    await supabase
      .from("profiles")
      .update({ current_treatment: current, past_treatment: past })
      .eq("session_id", sessionId);
  }

  async function handleDelete(id) {
    const confirmed = window.confirm("Delete this treatment? This can't be undone.");
    if (!confirmed) return;

    const sessionId = await getOrCreateSessionId();
    const { error } = await supabase
      .from("treatments")
      .delete()
      .eq("id", id)
      .eq("session_id", sessionId);

    if (error) {
      console.error(error);
      return;
    }
    if (selected && selected.id === id) setSelected(null);
    await loadTreatments();
    await syncProfileTreatmentSummary(sessionId);
  }

  if (selected) {
    return (
      <TreatmentDetail
        treatment={selected}
        onBack={() => setSelected(null)}
      />
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h1 style={styles.heading}>Treatments</h1>
        <button style={styles.addButton} onClick={openNewForm}>
          <Plus size={20} />
        </button>
      </div>

      {showForm && (
        <div style={styles.formOverlay}>
          <div style={styles.formCard}>
            <div style={styles.formHeader}>
              <span style={styles.formTitle}>
                {editingId ? "Edit treatment" : "Add treatment"}
              </span>
              <button style={styles.closeButton} onClick={() => setShowForm(false)}>
                <X size={20} />
              </button>
            </div>

            <input
              style={styles.input}
              placeholder="Name (e.g. Keytruda / Pembrolizumab)"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />

            <label style={styles.label}>Type</label>
            <div style={styles.chipWrap}>
              {TREATMENT_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  style={{
                    ...styles.chip,
                    ...(treatmentType === option ? styles.chipOn : {}),
                  }}
                  onClick={() => setTreatmentType(treatmentType === option ? "" : option)}
                >
                  {option}
                </button>
              ))}
            </div>

            <label style={styles.label}>Status</label>
            <div style={styles.stageToggleRow}>
              <button
                type="button"
                style={{
                  ...styles.stageToggle,
                  ...(treatmentStage === "Ongoing" ? styles.stageToggleOn : {}),
                }}
                onClick={() => setTreatmentStage("Ongoing")}
              >
                Ongoing
              </button>
              <button
                type="button"
                style={{
                  ...styles.stageToggle,
                  ...(treatmentStage === "Completed" ? styles.stageToggleOn : {}),
                }}
                onClick={() => setTreatmentStage("Completed")}
              >
                Completed
              </button>
            </div>

            <input
              style={styles.input}
              placeholder="Details (e.g. Receiving every 3 weeks)"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            />
            <label style={styles.label}>Start date</label>
            <input
              style={styles.input}
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
            <textarea
              style={{ ...styles.input, minHeight: "70px" }}
              placeholder="Notes (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />

            <button style={styles.saveButton} onClick={handleSave}>
              Save
            </button>
          </div>
        </div>
      )}

      {loading && <p style={styles.empty}>Loading...</p>}
      {!loading && treatments.length === 0 && (
        <p style={styles.empty}>No treatments tracked yet. Tap + to add one.</p>
      )}

      <div style={styles.list}>
        {treatments.map((t) => (
          <div key={t.id} style={styles.card}>
            <div onClick={() => setSelected(t)} style={{ cursor: "pointer" }}>
              <div style={styles.cardTitle}>{t.name}</div>
              <div style={{ display: "flex", gap: "8px", alignItems: "center", marginTop: "2px" }}>
                {t.treatment_type && <div style={styles.cardType}>{t.treatment_type}</div>}
                <span
                  style={{
                    ...styles.stageBadge,
                    ...(t.treatment_stage === "Completed" ? styles.stageBadgeCompleted : styles.stageBadgeOngoing),
                  }}
                >
                  {t.treatment_stage === "Completed" ? "Completed" : "Ongoing"}
                </span>
              </div>
              {t.status && <div style={styles.cardStatus}>{t.status}</div>}
              {t.start_date && <div style={styles.cardDate}>Started {t.start_date}</div>}
            </div>
            <div style={styles.cardActions}>
              <button style={styles.iconButton} onClick={() => openEditForm(t)}>
                <Pencil size={14} />
              </button>
              <button style={styles.iconButton} onClick={() => handleDelete(t.id)}>
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function TreatmentDetail({ treatment, onBack }) {
  const [info, setInfo] = useState(null);
  const [infoLoading, setInfoLoading] = useState(true);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    loadInfo();
  }, []);

  async function loadInfo() {
    setInfoLoading(true);
    try {
      const sessionId = await getOrCreateSessionId();
      const profile = await getProfile(sessionId).catch(() => null);

      const res = await fetch("/api/treatment-info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          treatmentName: treatment.name,
          treatmentType: treatment.treatment_type,
          cancerType: (profile && profile.diagnosis) || "",
        }),
      });
      const data = await res.json();
      setInfo(data);
    } catch (err) {
      console.error(err);
      setInfo({ mechanism: "", side_effects: [], why_prescribed: "", alternatives: [] });
    }
    setInfoLoading(false);
  }

  async function handleAsk() {
    if (!question.trim()) return;
    setAsking(true);
    setAnswer("");
    try {
      const res = await fetch("/api/treatment-ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ treatmentName: treatment.name, question }),
      });
      const data = await res.json();
      setAnswer(data.answer || "");
    } catch (err) {
      console.error(err);
      setAnswer("Sorry, something went wrong. Please try again.");
    }
    setAsking(false);
  }

  const exampleQuestions = [
    "Why am I receiving this medication?",
    "What side effects should I watch for?",
    "What questions should I ask my oncologist?",
    "How successful is this treatment for my cancer?",
    "Are there clinical trials if this stops working?",
  ];

  return (
    <div style={styles.page}>
      <button style={styles.backButton} onClick={onBack}>
        <ArrowLeft size={16} style={{ marginRight: "6px" }} />
        Back to treatments
      </button>

      <h1 style={styles.heading}>{treatment.name}</h1>
      {treatment.treatment_type && (
        <div style={styles.cardType}>{treatment.treatment_type}</div>
      )}
      {treatment.status && (
        <div style={styles.cardStatus}>Status: {treatment.status}</div>
      )}
      {treatment.start_date && (
        <div style={styles.cardDate}>Started {treatment.start_date}</div>
      )}
      {treatment.notes && (
        <p style={styles.notes}>{treatment.notes}</p>
      )}

      <div style={styles.sectionLabel}>About this treatment</div>

      {infoLoading && (
        <div style={styles.loadingRow}>
          <Loader2 size={14} className="spin" style={{ marginRight: "6px" }} />
          Loading information…
        </div>
      )}

      {!infoLoading && info && (
        <div style={styles.infoCard}>
          {info.mechanism && (
            <div style={styles.infoBlock}>
              <div style={styles.infoLabel}>How it works</div>
              <p style={styles.infoText}>{info.mechanism}</p>
            </div>
          )}

          {info.why_prescribed && (
            <div style={styles.infoBlock}>
              <div style={styles.infoLabel}>Why it's often prescribed</div>
              <p style={styles.infoText}>{info.why_prescribed}</p>
            </div>
          )}

          {info.side_effects && info.side_effects.length > 0 && (
            <div style={styles.infoBlock}>
              <div style={styles.infoLabel}>Common side effects</div>
              <ul style={styles.bulletList}>
                {info.side_effects.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </div>
          )}

          {info.alternatives && info.alternatives.length > 0 && (
            <div style={styles.infoBlock}>
              <div style={styles.infoLabel}>Other FDA-approved options</div>
              <ul style={styles.bulletList}>
                {info.alternatives.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ul>
            </div>
          )}

          <p style={styles.disclaimer}>
            This is general educational information, not medical advice. Talk to your
            oncologist about your specific situation.
          </p>
        </div>
      )}

      <div style={styles.sectionLabel}>Ask AI about this treatment</div>

      <div style={styles.askCard}>
        <textarea
          style={{ ...styles.input, minHeight: "60px" }}
          placeholder="Ask anything about this treatment..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button style={styles.saveButton} onClick={handleAsk} disabled={asking}>
          {asking ? "Thinking..." : "Ask"}
        </button>

        {!answer && (
          <div style={styles.examples}>
            {exampleQuestions.map((q) => (
              <button
                key={q}
                style={styles.exampleChip}
                onClick={() => setQuestion(q)}
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {answer && <p style={styles.answerText}>{answer}</p>}
      </div>
    </div>
  );
}
const styles = {
  chipWrap: {
    display: "flex",
    flexWrap: "wrap",
    gap: "6px",
    marginBottom: "10px",
  },
  chip: {
    padding: "7px 12px",
    borderRadius: "999px",
    border: `1.5px solid ${theme.navy}`,
    background: "#FFFFFF",
    color: theme.navy,
    fontSize: "12.5px",
    fontWeight: 600,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  chipOn: {
    background: theme.navy,
    borderColor: theme.navy,
    color: "#FFFFFF",
  },
  stageToggleRow: {
    display: "flex",
    gap: "8px",
    marginBottom: "10px",
  },
  stageToggle: {
    flex: 1,
    padding: "10px",
    borderRadius: "10px",
    border: `1.5px solid ${theme.navy}`,
    background: "#FFFFFF",
    color: theme.navy,
    fontSize: "13.5px",
    fontWeight: 600,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  stageToggleOn: {
    background: theme.navy,
    border: `1.5px solid ${theme.navy}`,
    color: "#FFFFFF",
  },
  stageBadge: {
    fontSize: "11.5px",
    fontWeight: 700,
    padding: "3px 10px",
    borderRadius: "999px",
    textTransform: "uppercase",
    letterSpacing: "0.03em",
  },
  stageBadgeOngoing: {
    background: theme.goldSoft,
    color: theme.navy,
  },
  stageBadgeCompleted: {
    background: theme.paleBlue,
    color: theme.muted,
  },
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
    margin: "0 0 4px",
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
  backButton: {
    display: "flex",
    alignItems: "center",
    background: "none",
    border: "none",
    color: theme.slate,
    fontWeight: 600,
    fontSize: "14px",
    cursor: "pointer",
    padding: 0,
    marginBottom: "16px",
    minHeight: "44px",
    fontFamily: "inherit",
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
  label: { fontSize: "12.5px", fontWeight: 600, color: theme.slate, marginBottom: "6px", display: "block" },
  input: {
    width: "100%",
    padding: "11px",
    marginBottom: "10px",
    borderRadius: "10px",
    border: `1px solid ${theme.mountain}`,
    fontSize: "14px",
    fontFamily: "inherit",
    background: "#FFFFFF",
    color: theme.navy,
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
  list: { display: "flex", flexDirection: "column", gap: "12px" },
  card: {
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "14px 16px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  cardTitle: {
    fontFamily: fonts.heading,
    fontSize: "18px",
    fontWeight: 600,
    color: theme.navy,
  },
  cardType: { fontSize: "13px", color: theme.slate, fontWeight: 600, marginTop: "2px" },
  cardStatus: { fontSize: "13px", color: theme.muted, marginTop: "4px" },
  cardDate: { fontSize: "12.5px", color: theme.muted, marginTop: "2px" },
  cardActions: { display: "flex", gap: "6px", flexShrink: 0 },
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
  notes: { fontSize: "13.5px", color: theme.muted, marginTop: "8px" },
  sectionLabel: {
    fontSize: "12px",
    fontWeight: 600,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: theme.slate,
    margin: "24px 0 8px",
  },
  loadingRow: {
    display: "flex",
    alignItems: "center",
    fontSize: "13.5px",
    color: theme.muted,
  },
  infoCard: {
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "16px",
  },
  infoBlock: { marginBottom: "14px" },
  infoLabel: {
    fontFamily: fonts.heading,
    fontSize: "16px",
    fontWeight: 600,
    color: theme.navy,
    marginBottom: "4px",
  },
  infoText: { fontSize: "14px", color: theme.navy, lineHeight: 1.6, margin: 0 },
  bulletList: { margin: "0", paddingLeft: "18px", fontSize: "14px", color: theme.navy, lineHeight: 1.6 },
  disclaimer: { fontSize: "12.5px", color: theme.muted, marginTop: "10px", marginBottom: 0 },
  askCard: {
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "16px",
  },
  examples: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    marginTop: "12px",
  },
  exampleChip: {
    textAlign: "left",
    background: "#FFFFFF",
    border: `1px solid ${theme.mountain}`,
    borderRadius: "12px",
    padding: "10px 12px",
    fontSize: "13px",
    color: theme.navy,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  answerText: {
    fontSize: "14px",
    color: theme.navy,
    lineHeight: 1.6,
    marginTop: "12px",
    whiteSpace: "pre-wrap",
  },
};
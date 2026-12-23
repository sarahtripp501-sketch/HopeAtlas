"use client";

import { useState, useEffect } from "react";
import { Plus, X, Pencil, Trash2, TrendingUp } from "lucide-react";
import { supabase, getOrCreateSessionId } from "../../lib/supabase";
import { theme, skyGradient, fonts } from "../../lib/theme";

// Today's date on the person's own clock (YYYY-MM-DD). toISOString() uses UTC,
// which is already "tomorrow" for US evenings and filed check-ins under the wrong day.
function localDateString(d = new Date()) {
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}

const SYMPTOM_OPTIONS = [
  "Fatigue",
  "Nausea",
  "Pain",
  "Appetite loss",
  "Trouble sleeping",
  "Anxiety / Mood",
  "Brain fog",
  "Shortness of breath",
  "Numbness / Tingling",
  "Fever",
];

const SEVERITY_LEVELS = [
  { level: 1, emoji: "😊", label: "Mild" },
  { level: 2, emoji: "🙂", label: "Noticeable" },
  { level: 3, emoji: "😐", label: "Moderate" },
  { level: 4, emoji: "😟", label: "Significant" },
  { level: 5, emoji: "😣", label: "Severe" },
];

// Self-contained SVG line chart — no charting library needed for something
// this simple. Shows one symptom's severity over time, with a gentle
// "log a bit more" message rather than a broken/empty chart when there's
// not enough data yet.
function TrendChart({ data }) {
  const [activeIndex, setActiveIndex] = useState(null);

  if (data.length < 2) {
    return (
      <p style={styles.trendEmpty}>
        Log a few more check-ins with this symptom to see a trend over time.
      </p>
    );
  }

  const width = 320;
  const height = 150;
  const paddingLeft = 32;
  const paddingRight = 10;
  const paddingTop = 10;
  const paddingBottom = 26;
  const plotWidth = width - paddingLeft - paddingRight;
  const plotHeight = height - paddingTop - paddingBottom;

  const xStep = data.length > 1 ? plotWidth / (data.length - 1) : 0;
  const yForSeverity = (sev) => paddingTop + plotHeight - ((sev - 1) / 4) * plotHeight;

  const points = data.map((d, i) => ({
    x: paddingLeft + i * xStep,
    y: yForSeverity(d.severity),
    ...d,
  }));

  const pathD = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`).join(" ");
  const labelEvery = data.length > 8 ? Math.ceil(data.length / 6) : 1;

  return (
    <div>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: "100%", height: "auto" }}>
        {SEVERITY_LEVELS.map((sv) => {
          const y = yForSeverity(sv.level);
          return (
            <g key={sv.level}>
              <line x1={paddingLeft} y1={y} x2={width - paddingRight} y2={y} stroke={theme.track} strokeWidth="1" />
              <text x={paddingLeft - 6} y={y + 4} fontSize="12" textAnchor="end" fill={theme.muted}>
                {sv.emoji}
              </text>
            </g>
          );
        })}

        <path d={pathD} fill="none" stroke={theme.slate} strokeWidth="2" />

        {points.map((p, i) => (
          <circle
            key={i}
            cx={p.x}
            cy={p.y}
            r={activeIndex === i ? 5 : 3.5}
            fill={theme.slate}
            stroke="#FFFFFF"
            strokeWidth="1.5"
            style={{ cursor: "pointer" }}
            onClick={() => setActiveIndex(activeIndex === i ? null : i)}
          />
        ))}

        {points.map((p, i) => {
          if (i % labelEvery !== 0 && i !== points.length - 1) return null;
          const d = new Date(p.date + "T00:00:00");
          const label = d.toLocaleDateString("en-US", { month: "numeric", day: "numeric" });
          return (
            <text key={i} x={p.x} y={height - 6} fontSize="12" textAnchor="middle" fill={theme.muted}>
              {label}
            </text>
          );
        })}
      </svg>

      {activeIndex !== null && (
        <p style={styles.trendActiveCaption}>
          {new Date(points[activeIndex].date + "T00:00:00").toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
          : {SEVERITY_LEVELS.find((s) => s.level === points[activeIndex].severity)?.emoji}{" "}
          {SEVERITY_LEVELS.find((s) => s.level === points[activeIndex].severity)?.label}
        </p>
      )}
    </div>
  );
}

export default function SymptomsPage() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  const [selectedSymptoms, setSelectedSymptoms] = useState({}); // { "Fatigue": 3, ... }
  const [customInput, setCustomInput] = useState("");
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [note, setNote] = useState("");
  const [logDate, setLogDate] = useState(() => localDateString());

  const [showTrends, setShowTrends] = useState(false);
  const [selectedTrendSymptom, setSelectedTrendSymptom] = useState("");

  useEffect(() => {
    loadLogs();
  }, []);

  async function loadLogs() {
    const sessionId = await getOrCreateSessionId();
    const { data, error } = await supabase
      .from("symptom_logs")
      .select("*")
      .eq("session_id", sessionId)
      .order("log_date", { ascending: false });

    if (!error) setLogs(data || []);
    setLoading(false);
  }

  function openNewForm() {
    setEditingId(null);
    setSelectedSymptoms({});
    setNote("");
    setLogDate(localDateString());
    setShowForm(true);
  }

  function openEditForm(log) {
    setEditingId(log.id);
    const map = {};
    (log.entries || []).forEach((e) => {
      map[e.symptom] = e.severity;
    });
    setSelectedSymptoms(map);
    setNote(log.note || "");
    setLogDate(log.log_date);
    setShowForm(true);
  }

  function toggleSymptom(symptom) {
    setSelectedSymptoms((prev) => {
      const next = { ...prev };
      if (symptom in next) {
        delete next[symptom];
      } else {
        next[symptom] = 3; // default to Moderate when first selected
      }
      return next;
    });
  }

  function setSeverity(symptom, level) {
    setSelectedSymptoms((prev) => ({ ...prev, [symptom]: level }));
  }

  function addCustomSymptom() {
    const trimmed = customInput.trim();
    if (!trimmed) {
      setShowCustomInput(false);
      return;
    }
    setSelectedSymptoms((prev) => ({ ...prev, [trimmed]: 3 }));
    setCustomInput("");
    setShowCustomInput(false);
  }

  async function handleSave() {
    const entries = Object.entries(selectedSymptoms).map(([symptom, severity]) => ({
      symptom,
      severity,
    }));
    if (entries.length === 0 && !note.trim()) return;

    const sessionId = await getOrCreateSessionId();

    if (editingId) {
      const { error } = await supabase
        .from("symptom_logs")
        .update({ log_date: logDate, entries, note })
        .eq("id", editingId)
        .eq("session_id", sessionId);
      if (error) return console.error(error);
    } else {
      const { error } = await supabase.from("symptom_logs").insert({
        session_id: sessionId,
        log_date: logDate,
        entries,
        note,
      });
      if (error) return console.error(error);
    }

    setShowForm(false);
    setEditingId(null);
    await loadLogs();
  }

  async function handleDelete(id) {
    const confirmed = window.confirm("Delete this check-in? This can't be undone.");
    if (!confirmed) return;

    const sessionId = await getOrCreateSessionId();
    const { error } = await supabase
      .from("symptom_logs")
      .delete()
      .eq("id", id)
      .eq("session_id", sessionId);

    if (error) return console.error(error);
    await loadLogs();
  }

  function severityInfo(level) {
    return SEVERITY_LEVELS.find((s) => s.level === level) || SEVERITY_LEVELS[2];
  }

  const customSymptoms = Object.keys(selectedSymptoms).filter((s) => !SYMPTOM_OPTIONS.includes(s));

  // Every distinct symptom name ever logged, for the trend picker
  const distinctSymptoms = Array.from(
    new Set(logs.flatMap((log) => (log.entries || []).map((e) => e.symptom)))
  );

  // Chronological (oldest first) data for the selected symptom's trend line
  const trendData = [...logs]
    .filter((log) => (log.entries || []).some((e) => e.symptom === selectedTrendSymptom))
    .sort((a, b) => new Date(a.log_date) - new Date(b.log_date))
    .map((log) => ({
      date: log.log_date,
      severity: log.entries.find((e) => e.symptom === selectedTrendSymptom).severity,
    }));

  return (
    <div style={styles.page}>
      <style>{`
        .ha-field::-webkit-date-and-time-value { text-align: left; min-height: 20px; }
        .ha-field::-webkit-datetime-edit { padding: 0; }
      `}</style>
      <div style={styles.wrap}>
        <div style={styles.header}>
          <div>
      
            <h1 style={styles.heading}>Symptom Tracker</h1>
            <p style={styles.subheading}>
              A quick daily check-in on how you're feeling — this builds a real record to bring
              to appointments, and rolls into your printable Care Summary automatically.
            </p>
          </div>
                    <button style={styles.addButton} onClick={openNewForm} aria-label="Add check-in">
            <Plus size={20} />
          </button>
        </div>

        {showForm && (
          <div style={styles.formOverlay}>
            <div style={styles.formCard}>
              <div style={styles.formHeader}>
                <span style={styles.formTitle}>{editingId ? "Edit check-in" : "Today's check-in"}</span>
                <button style={styles.closeButton} onClick={() => setShowForm(false)}>
                  <X size={20} />
                </button>
              </div>

              <label style={styles.fieldLabel}>Date</label>
              <input
                className="ha-field"
                style={styles.input}
                type="date"
                value={logDate}
                onChange={(e) => setLogDate(e.target.value)}
              />

              <label style={styles.fieldLabel}>What are you noticing today?</label>
              <div style={styles.chipWrap}>
                {SYMPTOM_OPTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    style={{ ...styles.chip, ...(s in selectedSymptoms ? styles.chipOn : {}) }}
                    onClick={() => toggleSymptom(s)}
                  >
                    {s}
                  </button>
                ))}
                {customSymptoms.map((s) => (
                  <button
                    key={s}
                    type="button"
                    style={{ ...styles.chip, ...styles.chipOn }}
                    onClick={() => toggleSymptom(s)}
                  >
                    {s} ✕
                  </button>
                ))}
                {showCustomInput ? (
                  <span style={styles.customInputRow}>
                    <input
                      autoFocus
                      style={styles.customInput}
                      value={customInput}
                      onChange={(e) => setCustomInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addCustomSymptom();
                        }
                      }}
                      placeholder="Type your own"
                    />
                    <button type="button" style={styles.customInputConfirm} onClick={addCustomSymptom}>
                      Add
                    </button>
                  </span>
                ) : (
                  <button type="button" style={styles.chipAdd} onClick={() => setShowCustomInput(true)}>
                    + Add your own
                  </button>
                )}
              </div>

              {Object.keys(selectedSymptoms).length > 0 && (
                <div style={styles.severitySection}>
                  {Object.keys(selectedSymptoms).map((symptom) => (
                    <div key={symptom} style={styles.severityRow}>
                      <div style={styles.severityRowLabel}>{symptom}</div>
                      <div style={styles.severityScale}>
                        {SEVERITY_LEVELS.map((sv) => (
                          <button
                            key={sv.level}
                            type="button"
                                                        title={sv.label}
                            aria-label={sv.label}
                            onClick={() => setSeverity(symptom, sv.level)}
                            style={{
                              ...styles.severityButton,
                              ...(selectedSymptoms[symptom] === sv.level ? styles.severityButtonOn : {}),
                            }}
                          >
                            <div style={{ fontSize: "18px" }}>{sv.emoji}</div>
                          </button>
                        ))}
                      </div>
                      <div style={styles.severityCurrentLabel}>
                        {severityInfo(selectedSymptoms[symptom]).label}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <label style={styles.fieldLabel}>Anything else to note today? (optional)</label>
              <textarea
                style={{ ...styles.input, minHeight: "60px" }}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Free text..."
              />

              <button style={styles.saveButton} onClick={handleSave}>
                Save check-in
              </button>
            </div>
          </div>
        )}

        {!loading && distinctSymptoms.length > 0 && (
          <>
            <button
              style={styles.trendToggle}
              onClick={() => {
                setShowTrends((s) => !s);
                if (!selectedTrendSymptom) setSelectedTrendSymptom(distinctSymptoms[0]);
              }}
            >
              <span style={{ display: "flex", alignItems: "center" }}>
                <TrendingUp size={15} style={{ marginRight: "8px" }} />
                {showTrends ? "Hide" : "Show"} trends over time
              </span>
            </button>

            {showTrends && (
              <div style={styles.trendCard}>
                <select
                  style={styles.trendSelect}
                  value={selectedTrendSymptom}
                  onChange={(e) => setSelectedTrendSymptom(e.target.value)}
                >
                  {distinctSymptoms.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <TrendChart data={trendData} />
              </div>
            )}
          </>
        )}

        {loading && <p style={styles.empty}>Loading...</p>}
        {!loading && logs.length === 0 && (
          <p style={styles.empty}>No check-ins yet. Tap + to log how you're feeling today.</p>
        )}

        {!loading && logs.length > 0 && (
          <div style={styles.list}>
            {logs.map((log) => (
              <div key={log.id} style={styles.card} onClick={() => openEditForm(log)}>
                <div style={styles.cardTop}>
                  <div style={styles.cardDate}>
                    {new Date(log.log_date + "T00:00:00").toLocaleDateString("en-US", {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                    })}
                  </div>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <button
                      style={styles.iconButton}
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditForm(log);
                      }}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      style={styles.iconButton}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDelete(log.id);
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                {(log.entries || []).length > 0 ? (
                  <div style={styles.cardChipRow}>
                    {log.entries.map((e, i) => (
                      <span key={i} style={styles.cardChip}>
                        {severityInfo(e.severity).emoji} {e.symptom}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p style={styles.cardEmpty}>No specific symptoms logged.</p>
                )}
                {log.note && <div style={styles.cardNote}>{log.note}</div>}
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
  header: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "12px", marginBottom: "18px" },
  heading: { fontFamily: fonts.heading, fontWeight: 600, fontSize: "28px", color: theme.navy, margin: 0 },
  subheading: { fontSize: "14px", color: theme.muted, marginTop: "6px", lineHeight: 1.5, maxWidth: "440px" },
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
    padding: "16px",
  },
  formCard: {
    background: "#EEF3F8",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "20px",
    width: "100%",
    maxWidth: "420px",
    maxHeight: "88vh",
    overflowY: "auto",
  },
  formHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" },
  formTitle: { fontFamily: fonts.heading, fontWeight: 600, fontSize: "20px", color: theme.navy },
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
  fieldLabel: { fontSize: "13px", fontWeight: 600, color: theme.navy, display: "block", marginBottom: "6px", marginTop: "12px" },
  input: {
    display: "block",
    width: "100%",
    minWidth: 0,
    WebkitAppearance: "none",
    appearance: "none",
    textAlign: "left",
    minHeight: "44px",
    padding: "12px 12px",
    lineHeight: "20px",
    marginBottom: "6px",
    borderRadius: "12px",
    border: `1px solid ${theme.mountain}`,
    fontSize: "16px", // 16px stops iOS from zooming on focus
    background: "#FFFFFF",
    color: theme.navy,
    fontFamily: "inherit",
    boxSizing: "border-box",
  },
  chipWrap: { display: "flex", flexWrap: "wrap", gap: "8px" },
  chip: {
    minHeight: "44px",
    padding: "8px 14px",
    borderRadius: "999px",
    border: `1.5px solid ${theme.navy}`,
    background: "#FFFFFF",
    color: theme.navy,
    fontSize: "14px",
    fontWeight: 500,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  chipOn: { background: theme.navy, border: `1.5px solid ${theme.navy}`, color: "#FFFFFF" },
  chipAdd: {
    minHeight: "44px",
    padding: "8px 14px",
    borderRadius: "999px",
    border: `1.5px dashed ${theme.slate}`,
    background: "transparent",
    color: theme.slate,
    fontSize: "14px",
    fontWeight: 600,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  customInputRow: { display: "flex", gap: "6px", alignItems: "center" },
  customInput: {
    minHeight: "44px",
    padding: "8px 12px",
    borderRadius: "12px",
    border: `1px solid ${theme.mountain}`,
    fontSize: "16px",
    fontFamily: "inherit",
    width: "150px",
    boxSizing: "border-box",
    color: theme.navy,
  },
  customInputConfirm: {
    minHeight: "44px",
    padding: "8px 14px",
    borderRadius: "12px",
    border: "none",
    background: theme.navy,
    color: "#FFFFFF",
    fontSize: "14px",
    fontWeight: 600,
    cursor: "pointer",
  },
  severitySection: { marginTop: "16px", display: "flex", flexDirection: "column", gap: "12px" },
  severityRow: { background: "#FFFFFF", border: `1px solid ${theme.mountain}`, borderRadius: "14px", padding: "10px 12px" },
  severityRowLabel: { fontSize: "14.5px", fontWeight: 600, color: theme.navy, marginBottom: "8px" },
  severityScale: { display: "flex", gap: "6px" },
  severityButton: {
    flex: 1,
    minHeight: "44px",
    padding: "6px 0",
    borderRadius: "12px",
    border: `1px solid ${theme.mountain}`,
    background: theme.paleBlue,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  severityButtonOn: { background: theme.goldSoft, border: `2px solid ${theme.navy}` },
  severityCurrentLabel: { fontSize: "12.5px", color: theme.slate, marginTop: "6px", textAlign: "center", fontWeight: 600 },
  saveButton: {
    width: "100%",
    minHeight: "48px",
    padding: "12px",
    borderRadius: "14px",
    border: "none",
    background: theme.navy,
    color: "#FFFFFF",
    fontSize: "15px",
    fontWeight: 600,
    fontFamily: "inherit",
    cursor: "pointer",
    marginTop: "16px",
  },
  empty: { color: theme.muted, fontSize: "14px", textAlign: "center", marginTop: "40px" },
  list: { display: "flex", flexDirection: "column", gap: "10px" },
  card: { border: `1.5px solid ${theme.navy}`, borderRadius: "16px", padding: "12px 14px", background: "#FFFFFF", cursor: "pointer" },
  cardTop: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "8px" },
  cardDate: { fontFamily: fonts.heading, fontSize: "16px", fontWeight: 600, color: theme.navy },
  iconButton: {
    background: "#FFFFFF",
    border: `1px solid ${theme.mountain}`,
    borderRadius: "10px",
    width: "40px",
    height: "40px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    color: theme.navy,
  },
  cardChipRow: { display: "flex", flexWrap: "wrap", gap: "6px" },
  cardChip: { fontSize: "13px", background: theme.paleBlue, borderRadius: "999px", padding: "4px 10px", color: theme.navy },
  cardEmpty: { fontSize: "13px", color: theme.muted, margin: 0 },
  cardNote: { fontSize: "13.5px", color: theme.muted, marginTop: "8px", lineHeight: 1.5 },
  trendToggle: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    minHeight: "48px",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "16px",
    padding: "12px 14px",
    fontSize: "14.5px",
    fontWeight: 600,
    color: theme.navy,
    textAlign: "left",
    cursor: "pointer",
    fontFamily: "inherit",
    marginBottom: "14px",
  },
  trendCard: {
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "14px",
    marginBottom: "18px",
  },
  trendSelect: {
    width: "100%",
    minHeight: "44px",
    padding: "8px 10px",
    borderRadius: "12px",
    border: `1px solid ${theme.mountain}`,
    fontSize: "16px",
    marginBottom: "10px",
    fontFamily: "inherit",
    color: theme.navy,
    background: "#FFFFFF",
  },
  trendEmpty: { fontSize: "13.5px", color: theme.muted, textAlign: "center", padding: "20px 0", margin: 0 },
  trendActiveCaption: { fontSize: "13.5px", color: theme.navy, textAlign: "center", marginTop: "6px" },
};
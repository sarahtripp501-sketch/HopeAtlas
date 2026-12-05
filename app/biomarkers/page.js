"use client";

import { useState, useEffect } from "react";
import { Plus, X, Pencil, Trash2, ArrowLeft, Loader2 } from "lucide-react";
import { supabase, getOrCreateSessionId, getProfile } from "../../lib/supabase";
import { theme, skyGradient, fonts } from "../../lib/theme";

export default function BiomarkersPage() {
  const [biomarkers, setBiomarkers] = useState([]);
  const [tests, setTests] = useState([]);
  const [loading, setLoading] = useState(true);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState("");
  const [status, setStatus] = useState("");
  const [notes, setNotes] = useState("");

  const [showTestForm, setShowTestForm] = useState(false);
  const [testDate, setTestDate] = useState("");
  const [testName, setTestName] = useState("");
  const [testResults, setTestResults] = useState("");

  const [selected, setSelected] = useState(null);

  const [question, setQuestion] = useState("");
  const [history, setHistory] = useState([]);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    loadAll();
    loadHistory();
  }, []);

  async function loadHistory() {
    const sessionId = await getOrCreateSessionId();
    const { data, error } = await supabase
      .from("ai_conversations")
      .select("role, message, created_at")
      .eq("session_id", sessionId)
      .eq("source", "biomarkers")
      .order("created_at", { ascending: true });

    if (!error) setHistory(data || []);
  }

  async function saveToHistory(role, message) {
    const sessionId = await getOrCreateSessionId();
    await supabase.from("ai_conversations").insert({
      session_id: sessionId,
      role,
      message,
      source: "biomarkers",
    });
  }

  async function handleClearHistory() {
    if (!window.confirm("Clear your AI explainer history for biomarkers and genetic testing? This can't be undone.")) return;
    const sessionId = await getOrCreateSessionId();
    await supabase.from("ai_conversations").delete().eq("session_id", sessionId).eq("source", "biomarkers");
    setHistory([]);
  }

  async function loadAll() {
    const sessionId = await getOrCreateSessionId();

    const [bRes, tRes] = await Promise.all([
      supabase.from("biomarkers").select("*").eq("session_id", sessionId).order("id", { ascending: true }),
      supabase.from("biomarker_tests").select("*").eq("session_id", sessionId).order("test_date", { ascending: true }),
    ]);

    if (!bRes.error) setBiomarkers(bRes.data || []);
    if (!tRes.error) setTests(tRes.data || []);
    setLoading(false);
  }

  function openNewForm() {
    setEditingId(null);
    setName("");
    setStatus("");
    setNotes("");
    setShowForm(true);
  }

  function openEditForm(b) {
    setEditingId(b.id);
    setName(b.name);
    setStatus(b.status || "");
    setNotes(b.notes || "");
    setShowForm(true);
  }

  async function handleSave() {
    if (!name) return;
    const sessionId = await getOrCreateSessionId();

    if (editingId) {
      const { error } = await supabase
        .from("biomarkers")
        .update({ name, status, notes })
        .eq("id", editingId)
        .eq("session_id", sessionId);
      if (error) return console.error(error);
    } else {
      const { error } = await supabase.from("biomarkers").insert({
        session_id: sessionId,
        name,
        status,
        notes,
      });
      if (error) return console.error(error);
    }

    setShowForm(false);
    setEditingId(null);
    await loadAll();
  }

  async function handleDelete(id) {
    const confirmed = window.confirm("Delete this biomarker? This can't be undone.");
    if (!confirmed) return;

    const sessionId = await getOrCreateSessionId();
    const { error } = await supabase
      .from("biomarkers")
      .delete()
      .eq("id", id)
      .eq("session_id", sessionId);

    if (error) return console.error(error);
    if (selected && selected.id === id) setSelected(null);
    await loadAll();
  }

  async function handleSaveTest() {
    if (!testDate || !testName) return;
    const sessionId = await getOrCreateSessionId();

    const { error } = await supabase.from("biomarker_tests").insert({
      session_id: sessionId,
      test_date: testDate,
      test_name: testName,
      results: testResults,
    });

    if (error) return console.error(error);

    setTestDate("");
    setTestName("");
    setTestResults("");
    setShowTestForm(false);
    await loadAll();
  }

  async function handleDeleteTest(id) {
    const confirmed = window.confirm("Delete this test entry? This can't be undone.");
    if (!confirmed) return;

    const sessionId = await getOrCreateSessionId();
    const { error } = await supabase
      .from("biomarker_tests")
      .delete()
      .eq("id", id)
      .eq("session_id", sessionId);

    if (error) return console.error(error);
    await loadAll();
  }

  async function handleAsk() {
    if (!question.trim()) return;
    const askedQuestion = question;
    setAsking(true);
    setQuestion("");
    setHistory((prev) => [...prev, { role: "user", message: askedQuestion }]);
    saveToHistory("user", askedQuestion);

    try {
      const res = await fetch("/api/biomarker-ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: askedQuestion, biomarkers }),
      });
      const data = await res.json();
      const answerText = data.answer || "";
      setHistory((prev) => [...prev, { role: "assistant", message: answerText }]);
      saveToHistory("assistant", answerText);
    } catch (err) {
      console.error(err);
      const errText = "Sorry, something went wrong. Please try again.";
      setHistory((prev) => [...prev, { role: "assistant", message: errText }]);
      saveToHistory("assistant", errText);
    }
    setAsking(false);
  }

  if (selected) {
    return <BiomarkerDetail biomarker={selected} onBack={() => setSelected(null)} />;
  }

  const exampleQuestions = [
    "What does HER2-positive mean?",
    "What is a BRCA mutation?",
    "Is this mutation inherited?",
    "Should my family get tested?",
    "Why did my doctor order this test?",
  ];

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h1 style={styles.heading}>Biomarkers & Genetic Testing</h1>
        <button style={styles.addButton} onClick={openNewForm}>
          <Plus size={20} />
        </button>
      </div>

      {showForm && (
        <div style={styles.formOverlay}>
          <div style={styles.formCard}>
            <div style={styles.formHeader}>
              <span style={styles.formTitle}>
                {editingId ? "Edit biomarker" : "Add biomarker"}
              </span>
              <button style={styles.closeButton} onClick={() => setShowForm(false)}>
                <X size={20} />
              </button>
            </div>

            <input
              style={styles.input}
              placeholder="Name (e.g. HER2)"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <input
              style={styles.input}
              placeholder="Status (e.g. Positive, 45%, Negative)"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            />
            <textarea
              style={{ ...styles.input, minHeight: "60px" }}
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

      {showTestForm && (
        <div style={styles.formOverlay}>
          <div style={styles.formCard}>
            <div style={styles.formHeader}>
              <span style={styles.formTitle}>Add test</span>
              <button style={styles.closeButton} onClick={() => setShowTestForm(false)}>
                <X size={20} />
              </button>
            </div>

            <input
              style={styles.input}
              type="date"
              value={testDate}
              onChange={(e) => setTestDate(e.target.value)}
            />
            <input
              style={styles.input}
              placeholder="Test name (e.g. FoundationOne CDx)"
              value={testName}
              onChange={(e) => setTestName(e.target.value)}
            />
            <textarea
              style={{ ...styles.input, minHeight: "60px" }}
              placeholder="Results (e.g. BRCA1, TP53, PD-L1 detected)"
              value={testResults}
              onChange={(e) => setTestResults(e.target.value)}
            />

            <button style={styles.saveButton} onClick={handleSaveTest}>
              Save
            </button>
          </div>
        </div>
      )}

      {loading && <p style={styles.empty}>Loading...</p>}

      <div style={styles.sectionLabel}>Your biomarkers</div>
      {!loading && biomarkers.length === 0 && (
        <p style={styles.empty}>No biomarkers tracked yet. Tap + to add one.</p>
      )}
      <div style={styles.list}>
        {biomarkers.map((b) => (
          <div key={b.id} style={styles.card}>
            <div onClick={() => setSelected(b)} style={{ cursor: "pointer", flex: 1 }}>
              <div style={styles.cardTitle}>{b.name}</div>
              {b.status && <div style={styles.cardStatus}>{b.status}</div>}
            </div>
            <div style={styles.cardActions}>
              <button style={styles.iconButton} onClick={() => openEditForm(b)}>
                <Pencil size={14} />
              </button>
              <button style={styles.iconButton} onClick={() => handleDelete(b.id)}>
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <div style={{ ...styles.sectionLabel, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span>Genetic testing timeline</span>
        <button style={styles.smallAddButton} onClick={() => setShowTestForm(true)}>
          <Plus size={14} />
        </button>
      </div>

      {!loading && tests.length === 0 && (
        <p style={styles.empty}>No tests logged yet.</p>
      )}

      {!loading && tests.length > 0 && (
        <div style={styles.timeline}>
          <div style={styles.timelineLine} />
          {tests.map((t) => (
            <div key={t.id} style={styles.timelineItem}>
              <div style={styles.dot} />
              <div style={styles.itemTop}>
                <div>
                  <div style={styles.eventDate}>{t.test_date}</div>
                  <div style={styles.eventTitle}>{t.test_name}</div>
                  {t.results && <div style={styles.eventDetails}>{t.results}</div>}
                </div>
                <button style={styles.iconButton} onClick={() => handleDeleteTest(t.id)}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div style={{ ...styles.sectionLabel, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <span>AI explainer</span>
        {history.length > 0 && (
          <button style={styles.smallAddButton} onClick={handleClearHistory}>
            Clear history
          </button>
        )}
      </div>
      <p style={styles.explainerNote}>
        Ask anything about a biomarker or genetic test result in plain language. Your questions
        and answers are saved here, so you can come back to them later instead of starting over.
      </p>
      <div style={styles.askCard}>
        {history.length > 0 && (
          <div style={styles.historyList}>
            {history.map((h, i) => (
              <div
                key={i}
                style={{
                  ...styles.historyBubble,
                  ...(h.role === "user" ? styles.historyBubbleUser : styles.historyBubbleAssistant),
                }}
              >
                {h.message}
              </div>
            ))}
          </div>
        )}

        <textarea
          style={{ ...styles.input, minHeight: "60px" }}
          placeholder="Ask anything about your biomarkers or genetic testing..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
        />
        <button style={styles.saveButton} onClick={handleAsk} disabled={asking}>
          {asking ? "Thinking..." : "Ask"}
        </button>

        {history.length === 0 && (
          <div style={styles.examples}>
            {exampleQuestions.map((q) => (
              <button key={q} style={styles.exampleChip} onClick={() => setQuestion(q)}>
                {q}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function BiomarkerDetail({ biomarker, onBack }) {
  const [info, setInfo] = useState(null);
  const [infoLoading, setInfoLoading] = useState(true);

  useEffect(() => {
    loadInfo();
  }, []);

  async function loadInfo() {
    setInfoLoading(true);
    try {
      const sessionId = await getOrCreateSessionId();
      const profile = await getProfile(sessionId).catch(() => null);

      const res = await fetch("/api/biomarker-info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          biomarkerName: biomarker.name,
          status: biomarker.status,
          cancerType: (profile && profile.diagnosis) || "",
        }),
      });
      const data = await res.json();
      setInfo(data);
    } catch (err) {
      console.error(err);
      setInfo({ meaning: "", why_it_matters: "", common_questions: [] });
    }
    setInfoLoading(false);
  }

  return (
    <div style={styles.page}>
      <button style={styles.backButton} onClick={onBack}>
        <ArrowLeft size={16} style={{ marginRight: "6px" }} />
        Back to biomarkers
      </button>

      <h1 style={styles.heading}>{biomarker.name}</h1>
      {biomarker.status && <div style={styles.cardStatus}>{biomarker.status}</div>}
      {biomarker.notes && <p style={styles.notes}>{biomarker.notes}</p>}

      <div style={styles.sectionLabel}>What this means</div>

      {infoLoading && (
        <div style={styles.loadingRow}>
          <Loader2 size={14} className="spin" style={{ marginRight: "6px" }} />
          Loading information…
        </div>
      )}

      {!infoLoading && info && (
        <div style={styles.infoCard}>
          {info.meaning && (
            <div style={styles.infoBlock}>
              <div style={styles.infoLabel}>In plain English</div>
              <p style={styles.infoText}>{info.meaning}</p>
            </div>
          )}

          {info.why_it_matters && (
            <div style={styles.infoBlock}>
              <div style={styles.infoLabel}>Why it matters</div>
              <p style={styles.infoText}>{info.why_it_matters}</p>
            </div>
          )}

          {info.common_questions && info.common_questions.length > 0 && (
            <div style={styles.infoBlock}>
              <div style={styles.infoLabel}>Questions you might ask your oncologist</div>
              <ul style={styles.bulletList}>
                {info.common_questions.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          )}

          <p style={styles.disclaimer}>
            This is general educational information, not medical advice. Talk to your
            oncologist or a genetic counselor about your specific situation.
          </p>
        </div>
      )}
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
    alignItems: "center",
    gap: "12px",
    marginBottom: "18px",
  },
  heading: {
    fontFamily: fonts.heading,
    fontSize: "26px",
    fontWeight: 600,
    color: theme.navy,
    margin: "0 0 4px",
    lineHeight: 1.15,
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
  smallAddButton: {
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "10px",
    padding: "5px 10px",
    cursor: "pointer",
    color: theme.navy,
    fontSize: "12px",
    fontWeight: 600,
    fontFamily: "inherit",
    display: "flex",
    alignItems: "center",
    minHeight: "30px",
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
  empty: { color: theme.muted, fontSize: "14px", textAlign: "center", margin: "10px 0 20px" },
  sectionLabel: {
    fontSize: "12px",
    fontWeight: 600,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: theme.slate,
    margin: "26px 0 8px",
  },
  list: { display: "flex", flexDirection: "column", gap: "12px" },
  card: {
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "14px 16px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
  },
  cardTitle: {
    fontFamily: fonts.heading,
    fontSize: "18px",
    fontWeight: 600,
    color: theme.navy,
  },
  cardStatus: { fontSize: "13px", color: theme.slate, fontWeight: 600, marginTop: "2px" },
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
    background: theme.gold,
    border: `2px solid ${theme.navy}`,
    boxSizing: "border-box",
  },
  itemTop: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  eventDate: { fontSize: "12.5px", color: theme.muted, marginBottom: "2px" },
  eventTitle: {
    fontFamily: fonts.heading,
    fontSize: "17px",
    fontWeight: 600,
    color: theme.navy,
  },
  eventDetails: { fontSize: "13.5px", color: theme.muted, marginTop: "2px" },
  askCard: {
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "16px",
  },
  explainerNote: {
    fontSize: "13px",
    color: theme.muted,
    lineHeight: 1.5,
    marginBottom: "10px",
  },
  historyList: {
    display: "flex",
    flexDirection: "column",
    gap: "8px",
    marginBottom: "12px",
  },
  historyBubble: {
    fontSize: "14px",
    lineHeight: 1.6,
    padding: "10px 12px",
    borderRadius: "14px",
    whiteSpace: "pre-wrap",
  },
  historyBubbleUser: {
    background: theme.paleBlue,
    color: theme.navy,
    fontWeight: 600,
    alignSelf: "flex-start",
  },
  historyBubbleAssistant: {
    background: "#FFFFFF",
    border: `1px solid ${theme.mountain}`,
    color: theme.navy,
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
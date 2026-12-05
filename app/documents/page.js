"use client";

import { useState, useEffect, useRef } from "react";
import { Plus, X, Trash2, FileText, Loader2, ArrowLeft, RefreshCw, Check, Pencil } from "lucide-react";
import { supabase, getOrCreateSessionId } from "../../lib/supabase";
import { theme, skyGradient, fonts } from "../../lib/theme";

const CATEGORIES = [
  "Pathology Reports",
  "Imaging Reports",
  "Lab Results",
  "Genetic Testing",
  "Biopsy Reports",
  "Operative Reports",
  "Treatment Plans",
  "Insurance Letters",
  "Clinical Trial Documents",
  "Medical Bills",
  "Other",
];

// Supabase Storage rejects object keys containing spaces or special Unicode
// characters — macOS screenshot filenames in particular include a narrow
// no-break space before "AM"/"PM" that triggers this. This keeps the real
// filename for display, only sanitizing what's used as the storage path.
function sanitizeFileName(name) {
  return name.normalize("NFKD").replace(/[^\w.\-]/g, "_");
}

export default function DocumentsPage() {
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState("binder");
  const [showUpload, setShowUpload] = useState(false);
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [file, setFile] = useState(null);
  const [aiConsent, setAiConsent] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [selected, setSelected] = useState(null);
  const fileInputRef = useRef(null);

  const [extractStep, setExtractStep] = useState(false);
  const [extractedEvents, setExtractedEvents] = useState([]);
  const [pendingDocId, setPendingDocId] = useState(null);

  useEffect(() => {
    loadDocuments();
  }, []);

  async function loadDocuments() {
    const sessionId = await getOrCreateSessionId();
    const { data, error } = await supabase
      .from("documents")
      .select("*")
      .eq("session_id", sessionId)
      .order("uploaded_at", { ascending: false });

    if (!error) setDocuments(data || []);
    setLoading(false);
  }

  function fileToBase64(f) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(f);
    });
  }

  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  function guessMediaType(fileName) {
    const ext = fileName.split(".").pop().toLowerCase();
    if (ext === "pdf") return "application/pdf";
    if (ext === "png") return "image/png";
    if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
    return "application/octet-stream";
  }

  async function handleUpload() {
    if (!file) return;
    setUploading(true);

    try {
      const sessionId = await getOrCreateSessionId();
      const filePath = `${sessionId}/${Date.now()}_${sanitizeFileName(file.name)}`;

      const { error: uploadError } = await supabase.storage
        .from("documents")
        .upload(filePath, file);

      if (uploadError) {
        console.error(uploadError);
        setUploading(false);
        return;
      }

      const base64Data = await fileToBase64(file);
      const mediaType = file.type;

      let explanation = "";
      if (aiConsent) {
        try {
          const res = await fetch("/api/document-explain", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ base64Data, mediaType, category }),
          });
          const data = await res.json();
          explanation = data.explanation || "";
        } catch (err) {
          console.error("explain failed", err);
        }
      }

      const { data: insertData, error: insertError } = await supabase
        .from("documents")
        .insert({
          session_id: sessionId,
          category,
          file_name: file.name,
          file_path: filePath,
          explanation,
        })
        .select();

      if (insertError) {
        console.error(insertError);
        setUploading(false);
        return;
      }

      const newDoc = insertData[0];

      let events = [];
      if (aiConsent) {
        try {
          const res = await fetch("/api/document-timeline-extract", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ base64Data, mediaType }),
          });
          const data = await res.json();
          events = data.events || [];
        } catch (err) {
          console.error("extraction failed", err);
        }
      }

      setFile(null);
      setAiConsent(false);
      setShowUpload(false);
      await loadDocuments();

      if (events.length > 0) {
        setExtractedEvents(events.map((e) => ({ ...e, include: true })));
        setPendingDocId(newDoc.id);
        setExtractStep(true);
      }
    } catch (err) {
      console.error(err);
    }
    setUploading(false);
  }

  function updateExtractedEvent(index, field, value) {
    setExtractedEvents((prev) =>
      prev.map((e, i) => (i === index ? { ...e, [field]: value } : e))
    );
  }

  function toggleExtractedEvent(index) {
    setExtractedEvents((prev) =>
      prev.map((e, i) => (i === index ? { ...e, include: !e.include } : e))
    );
  }

  async function handleConfirmEvents() {
    const sessionId = await getOrCreateSessionId();
    const toSave = extractedEvents.filter((e) => e.include && e.date && e.title);

    if (toSave.length > 0) {
      const { error } = await supabase.from("timeline_events").insert(
        toSave.map((e) => ({
          session_id: sessionId,
          event_date: e.date,
          title: e.title,
          source_document_id: pendingDocId,
        }))
      );
      if (error) console.error(error);
    }

    setExtractStep(false);
    setExtractedEvents([]);
    setPendingDocId(null);
  }

  function handleSkipEvents() {
    setExtractStep(false);
    setExtractedEvents([]);
    setPendingDocId(null);
  }

  async function handleDelete(doc) {
    const confirmed = window.confirm("Delete this document? This can't be undone.");
    if (!confirmed) return;

    await supabase.storage.from("documents").remove([doc.file_path]);

    const sessionId = await getOrCreateSessionId();
    const { error } = await supabase
      .from("documents")
      .delete()
      .eq("id", doc.id)
      .eq("session_id", sessionId);

    if (error) {
      console.error(error);
      return;
    }
    if (selected && selected.id === doc.id) setSelected(null);
    await loadDocuments();
  }

  async function getDownloadUrl(doc) {
    const { data, error } = await supabase.storage
      .from("documents")
      .createSignedUrl(doc.file_path, 60 * 10);
    if (error) {
      console.error(error);
      return null;
    }
    return data.signedUrl;
  }

  async function handleOpen(doc) {
    const url = await getDownloadUrl(doc);
    if (url) window.open(url, "_blank");
  }

  async function handleRetryExplanation(doc) {
    const { data: fileData, error: downloadError } = await supabase.storage
      .from("documents")
      .download(doc.file_path);

    if (downloadError) {
      console.error(downloadError);
      return null;
    }

    const base64Data = await blobToBase64(fileData);
    const mediaType = fileData.type || guessMediaType(doc.file_name);

    const res = await fetch("/api/document-explain", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ base64Data, mediaType, category: doc.category }),
    });
    const data = await res.json();
    const explanation = data.explanation || "";

    const sessionId = await getOrCreateSessionId();
    const { error: updateError } = await supabase
      .from("documents")
      .update({ explanation })
      .eq("id", doc.id)
      .eq("session_id", sessionId);

    if (updateError) {
      console.error(updateError);
      return null;
    }

    await loadDocuments();
    return explanation;
  }

  if (extractStep) {
    return (
      <ExtractConfirm
        events={extractedEvents}
        onUpdate={updateExtractedEvent}
        onToggle={toggleExtractedEvent}
        onConfirm={handleConfirmEvents}
        onSkip={handleSkipEvents}
      />
    );
  }

  if (selected) {
    return (
      <DocumentDetail
        doc={selected}
        onBack={() => setSelected(null)}
        onOpen={() => handleOpen(selected)}
        onDelete={() => handleDelete(selected)}
        onRetry={handleRetryExplanation}
        onUpdated={(updatedDoc) => setSelected(updatedDoc)}
      />
    );
  }

  const grouped = CATEGORIES.map((cat) => ({
    category: cat,
    docs: documents.filter((d) => d.category === cat),
  })).filter((g) => g.docs.length > 0);

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h1 style={styles.heading}>Medical Documents</h1>
        <button style={styles.addButton} onClick={() => { setAiConsent(false); setShowUpload(true); }}>
          <Plus size={20} />
        </button>
      </div>

      <div style={styles.tabs}>
        <button
          style={{ ...styles.tab, ...(view === "binder" ? styles.tabActive : {}) }}
          onClick={() => setView("binder")}
        >
          Binder
        </button>
        <button
          style={{ ...styles.tab, ...(view === "timeline" ? styles.tabActive : {}) }}
          onClick={() => setView("timeline")}
        >
          Timeline
        </button>
      </div>

      {showUpload && (
        <div style={styles.formOverlay}>
          <div style={styles.formCard}>
            <div style={styles.formHeader}>
              <span style={styles.formTitle}>Upload document</span>
              <button style={styles.closeButton} onClick={() => setShowUpload(false)}>
                <X size={20} />
              </button>
            </div>

            <p style={styles.hipaaNotice}>
              Hope Atlas is not currently HIPAA-certified. Your document is always stored
              securely either way — this choice only controls whether its contents are also
              sent to Anthropic's AI to generate a plain-language summary and auto-detect
              timeline events.
            </p>

            <label style={styles.consentRow}>
              <input
                type="checkbox"
                checked={aiConsent}
                onChange={(e) => setAiConsent(e.target.checked)}
              />
              Let AI read this document to generate a summary
            </label>

            <select
              style={styles.input}
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg"
              onChange={(e) => setFile(e.target.files[0])}
              style={{ marginBottom: "12px" }}
            />

            <button style={styles.saveButton} onClick={handleUpload} disabled={uploading || !file}>
              {uploading ? "Uploading & reading…" : "Upload"}
            </button>
          </div>
        </div>
      )}

      {loading && <p style={styles.empty}>Loading...</p>}
      {!loading && documents.length === 0 && (
        <p style={styles.empty}>No documents yet. Tap + to upload one.</p>
      )}

      {!loading && view === "binder" && (
        <div style={styles.binder}>
          {grouped.map((g) => (
            <div key={g.category} style={styles.section}>
              <div style={styles.sectionLabel}>{g.category}</div>
              <div style={styles.list}>
                {g.docs.map((d) => (
                  <div key={d.id} style={styles.card} onClick={() => setSelected(d)}>
                    <FileText size={16} style={{ marginRight: "10px", flexShrink: 0 }} />
                    <div style={{ flex: 1 }}>
                      <div style={styles.cardTitle}>{d.file_name}</div>
                      <div style={styles.cardDate}>
                        {new Date(d.uploaded_at).toLocaleDateString()}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && view === "timeline" && (
        <div style={styles.timeline}>
          <div style={styles.timelineLine} />
          {documents.map((d) => (
            <div key={d.id} style={styles.timelineItem} onClick={() => setSelected(d)}>
              <div style={styles.dot} />
              <div style={styles.eventDate}>
                {new Date(d.uploaded_at).toLocaleDateString()}
              </div>
              <div style={styles.eventTitle}>
                <FileText size={14} style={{ marginRight: "6px", verticalAlign: "-2px" }} />
                {d.file_name}
              </div>
              <div style={styles.eventCategory}>{d.category}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ExtractConfirm({ events, onUpdate, onToggle, onConfirm, onSkip }) {
  return (
    <div style={styles.page}>
      <h1 style={styles.heading}>We found some events</h1>
      <p style={styles.subheadingText}>
        Review and edit before adding these to your timeline. Uncheck anything that's wrong or not relevant.
      </p>

      <div style={styles.list}>
        {events.map((ev, i) => (
          <div key={i} style={styles.extractCard}>
            <div style={styles.extractRow}>
              <button
                style={{
                  ...styles.checkBox,
                  ...(ev.include ? styles.checkBoxOn : {}),
                }}
                onClick={() => onToggle(i)}
              >
                {ev.include && <Check size={13} color="#fff" />}
              </button>
              <div style={{ flex: 1 }}>
                <input
                  style={styles.extractDateInput}
                  type="date"
                  value={ev.date}
                  onChange={(e) => onUpdate(i, "date", e.target.value)}
                />
                <input
                  style={styles.extractTitleInput}
                  type="text"
                  value={ev.title}
                  onChange={(e) => onUpdate(i, "title", e.target.value)}
                />
              </div>
            </div>
          </div>
        ))}
      </div>

      <div style={styles.extractActions}>
        <button style={styles.skipButton} onClick={onSkip}>
          Skip
        </button>
        <button style={styles.saveButton} onClick={onConfirm}>
          Add to timeline
        </button>
      </div>
    </div>
  );
}

function DocumentDetail({ doc, onBack, onOpen, onDelete, onRetry, onUpdated }) {
  const [retrying, setRetrying] = useState(false);
  const [localExplanation, setLocalExplanation] = useState(doc.explanation);

  const neverGenerated = !localExplanation;
  const failed =
    neverGenerated ||
    localExplanation.startsWith("Sorry, we couldn't read this document");

  async function handleRetryClick() {
    setRetrying(true);
    const newExplanation = await onRetry(doc);
    if (newExplanation !== null) {
      setLocalExplanation(newExplanation);
      onUpdated({ ...doc, explanation: newExplanation });
    }
    setRetrying(false);
  }

  return (
    <div style={styles.page}>
      <button style={styles.backButton} onClick={onBack}>
        <ArrowLeft size={16} style={{ marginRight: "6px" }} />
        Back to documents
      </button>

      <h1 style={styles.heading}>{doc.file_name}</h1>
      <div style={styles.cardDate}>{doc.category}</div>

      <div style={styles.actionRow}>
        <button style={styles.saveButton} onClick={onOpen}>
          Open document
        </button>
        <button style={styles.deleteButton} onClick={onDelete}>
          <Trash2 size={16} style={{ marginRight: "6px" }} />
          Delete
        </button>
      </div>

      <div style={styles.sectionRow}>
        <div style={styles.sectionLabel}>Plain-language explanation</div>
        {failed && (
          <button style={styles.retryButton} onClick={handleRetryClick} disabled={retrying}>
            {retrying ? (
              <Loader2 size={13} className="spin" style={{ marginRight: "5px" }} />
            ) : (
              <RefreshCw size={13} style={{ marginRight: "5px" }} />
            )}
            {retrying ? "Generating…" : neverGenerated ? "Get AI explanation" : "Retry explanation"}
          </button>
        )}
      </div>

      <div style={styles.infoCard}>
        {localExplanation ? (
          <p style={styles.infoText}>{localExplanation}</p>
        ) : (
          <p style={styles.infoText}>
            You chose not to have AI read this document when you uploaded it. Tap "Get AI
            explanation" above if you'd like one now.
          </p>
        )}
        <p style={styles.disclaimer}>
          This is general educational information, not medical advice. Talk to your
          care team about your specific results.
        </p>
      </div>
    </div>
  );
}
const styles = {
  hipaaNotice: {
    fontSize: "12.5px",
    color: theme.navy,
    lineHeight: 1.5,
    background: theme.goldSoft,
    border: `1px solid ${theme.navy}`,
    borderRadius: "12px",
    padding: "10px 12px",
    marginBottom: "10px",
  },
  consentRow: {
    display: "flex",
    alignItems: "flex-start",
    gap: "8px",
    fontSize: "13.5px",
    color: theme.navy,
    marginBottom: "14px",
    cursor: "pointer",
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
    marginBottom: "14px",
  },
  heading: {
    fontFamily: fonts.heading,
    fontSize: "28px",
    fontWeight: 600,
    color: theme.navy,
    margin: "0 0 4px",
  },
  subheadingText: { fontSize: "13.5px", color: theme.muted, marginBottom: "18px", lineHeight: 1.5 },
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
  tabs: { display: "flex", gap: "8px", marginBottom: "18px" },
  tab: {
    padding: "8px 16px",
    borderRadius: "999px",
    border: `1.5px solid ${theme.navy}`,
    background: "#FFFFFF",
    fontSize: "13.5px",
    fontWeight: 600,
    cursor: "pointer",
    color: theme.navy,
    fontFamily: "inherit",
  },
  tabActive: { background: theme.navy, color: "#FFFFFF", border: `1.5px solid ${theme.navy}` },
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
    padding: "12px 16px",
    borderRadius: "12px",
    border: "none",
    background: theme.navy,
    color: "#FFFFFF",
    fontWeight: 600,
    fontSize: "14px",
    cursor: "pointer",
    flex: 1,
  },
  skipButton: {
    padding: "12px 16px",
    borderRadius: "12px",
    border: `1.5px solid ${theme.navy}`,
    background: "#FFFFFF",
    color: theme.navy,
    fontWeight: 600,
    fontSize: "14px",
    cursor: "pointer",
    flex: 1,
  },
  deleteButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "12px 16px",
    borderRadius: "12px",
    border: "1.5px solid #B5502B",
    background: "#FFFFFF",
    color: "#8A3A1E",
    fontWeight: 600,
    fontSize: "14px",
    cursor: "pointer",
  },
  actionRow: { display: "flex", gap: "10px", margin: "16px 0" },
  empty: { color: theme.muted, fontSize: "14px", textAlign: "center", marginTop: "40px" },
  binder: { display: "flex", flexDirection: "column", gap: "22px" },
  section: {},
  sectionLabel: {
    fontSize: "12px",
    fontWeight: 600,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: theme.slate,
    margin: "0 0 8px",
  },
  list: { display: "flex", flexDirection: "column", gap: "10px" },
  card: {
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "16px",
    padding: "12px 14px",
    display: "flex",
    alignItems: "center",
    cursor: "pointer",
    background: "#FFFFFF",
    color: theme.navy,
  },
  cardTitle: { fontSize: "14.5px", fontWeight: 600, color: theme.navy },
  cardDate: { fontSize: "12.5px", color: theme.muted, marginTop: "2px" },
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
    cursor: "pointer",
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
  eventDate: { fontSize: "12.5px", color: theme.muted, marginBottom: "2px" },
  eventTitle: { fontSize: "14.5px", fontWeight: 600, color: theme.navy },
  eventCategory: { fontSize: "13px", color: theme.slate, fontWeight: 600, marginTop: "2px" },
  infoCard: {
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "16px",
  },
  infoText: { fontSize: "14px", color: theme.navy, lineHeight: 1.6, margin: "0 0 10px" },
  disclaimer: { fontSize: "12.5px", color: theme.muted, margin: 0 },
  sectionRow: { display: "flex", justifyContent: "space-between", alignItems: "center", margin: "24px 0 8px" },
  retryButton: {
    display: "flex",
    alignItems: "center",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "10px",
    padding: "6px 12px",
    fontSize: "12.5px",
    fontWeight: 600,
    color: theme.navy,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  extractCard: {
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "16px",
    padding: "12px 14px",
    background: "#FFFFFF",
  },
  extractRow: { display: "flex", alignItems: "flex-start", gap: "10px" },
  checkBox: {
    width: "24px",
    height: "24px",
    borderRadius: "7px",
    border: `1.5px solid ${theme.navy}`,
    background: "#FFFFFF",
    cursor: "pointer",
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    marginTop: "4px",
  },
  checkBoxOn: { background: theme.navy, border: `1.5px solid ${theme.navy}` },
  extractDateInput: {
    width: "100%",
    padding: "8px 10px",
    marginBottom: "6px",
    borderRadius: "8px",
    border: `1px solid ${theme.mountain}`,
    fontSize: "13px",
    color: theme.navy,
    boxSizing: "border-box",
    fontFamily: "inherit",
  },
  extractTitleInput: {
    width: "100%",
    padding: "9px 10px",
    borderRadius: "8px",
    border: `1px solid ${theme.mountain}`,
    fontSize: "14px",
    fontWeight: 600,
    color: theme.navy,
    boxSizing: "border-box",
    fontFamily: "inherit",
  },
  extractActions: { display: "flex", gap: "10px", marginTop: "16px" },
};
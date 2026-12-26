"use client";

import { useState } from "react";
import { Download, Trash2 } from "lucide-react";
import { supabase, getOrCreateSessionId } from "../../lib/supabase";
import { syncReminders } from "../../lib/nativeReminders";
import { theme, skyGradient, fonts } from "../../lib/theme";

const ALL_TABLES = [
  "profiles",
  "appointments",
  "diagnosis_events",
  "treatments",
  "biomarkers",
  "biomarker_tests",
  "documents",
  "timeline_events",
  "saved_trials",
  "trial_applications",
  "saved_grants",
  "grant_applications",
  "care_circle_members",
  "care_tasks",
  "care_updates",
  "support_wall_messages",
  "care_notes",
  "saved_orgs",
  "custom_orgs",
  "feedback_submissions",
  "resource_reports",
  "seen_alerts",
  "preferences",
  "ai_conversations",
  // Added — these were missing from export/delete entirely, meaning
  // "Delete my account" didn't actually clear them despite the page saying
  // "everything tied to your session" gets deleted.
  "medications",
  "symptom_logs",
  "applications",
  "connected_account_interest",
  "match_cache",
  "suggested_orgs",
];

// Tables that are internal bookkeeping, so they stay out of the readable copy.
const HIDE_IN_READABLE = ["match_cache", "seen_alerts", "preferences", "connected_account_interest"];

const TABLE_TITLES = {
  profiles: "Profile",
  appointments: "Appointments",
  diagnosis_events: "Diagnosis history",
  treatments: "Treatments",
  biomarkers: "Biomarkers",
  biomarker_tests: "Biomarker tests",
  documents: "Documents",
  timeline_events: "Timeline",
  saved_trials: "Saved clinical trials",
  trial_applications: "Trial applications",
  saved_grants: "Saved financial assistance",
  grant_applications: "Financial assistance applications",
  care_circle_members: "Care Circle members",
  care_tasks: "Care tasks",
  care_updates: "Care Circle updates",
  support_wall_messages: "Support messages",
  care_notes: "Care notes",
  saved_orgs: "Saved organizations",
  custom_orgs: "Organizations you added",
  feedback_submissions: "Feedback you sent",
  resource_reports: "Issue reports you sent",
  ai_conversations: "AI Navigator conversations",
  medications: "Medications",
  symptom_logs: "Symptom log",
  applications: "Applications",
  suggested_orgs: "Organizations you suggested",
};

// Fields that mean nothing to a person reading the file.
const HIDE_FIELDS = ["id", "session_id", "user_id", "created_at", "updated_at"];

function prettyKey(key) {
  const words = key.replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function prettyValue(value) {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) return value.map(prettyValue).join(", ");
  if (value && typeof value === "object") return JSON.stringify(value);
  return String(value);
}

// Turns the exported rows into a plain-text document a person can read.
function buildReadableText(result) {
  const lines = [];
  lines.push("My HopeAtlas data");
  lines.push("Exported " + new Date().toLocaleString());
  lines.push("");
  lines.push("This is a readable copy of the information saved to your HopeAtlas session.");

  for (const table of ALL_TABLES) {
    if (HIDE_IN_READABLE.includes(table)) continue;
    const rows = result[table] || [];
    if (rows.length === 0) continue;

    lines.push("");
    lines.push("==============================");
    lines.push((TABLE_TITLES[table] || prettyKey(table)).toUpperCase() + " (" + rows.length + ")");
    lines.push("==============================");

    rows.forEach(function (row, i) {
      if (i > 0) lines.push("------------------------------");
      Object.keys(row).forEach(function (key) {
        const value = row[key];
        if (HIDE_FIELDS.includes(key)) return;
        if (value === null || value === undefined || value === "") return;
        if (Array.isArray(value) && value.length === 0) return;
        lines.push(prettyKey(key) + ": " + prettyValue(value));
      });
    });
  }

  return lines.join("\n") + "\n";
}

function downloadFile(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  URL.revokeObjectURL(url);
}

export default function PrivacyPage() {
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  async function handleExport() {
    setExporting(true);
    const sessionId = await getOrCreateSessionId();
    const result = {};

    for (const table of ALL_TABLES) {
      try {
        const { data } = await supabase.from(table).select("*").eq("session_id", sessionId);
        result[table] = data || [];
      } catch (err) {
        result[table] = [];
      }
    }

    const readable = new File([buildReadableText(result)], "My HopeAtlas data.txt", {
      type: "text/plain",
    });
    const files = [readable];

    // Inside the iPhone app a normal download link does nothing, so open the
    // share sheet instead (Save to Files, AirDrop, Mail...). On the website
    // we fall back to regular downloads.
    let shared = false;
    try {
      if (navigator.canShare && navigator.canShare({ files })) {
        await navigator.share({ files, title: "My HopeAtlas data" });
        shared = true;
      }
    } catch (err) {
      // A cancelled share sheet counts as handled so we don't start downloads.
      if (err && err.name === "AbortError") shared = true;
    }

    if (!shared) {
      files.forEach(downloadFile);
    }

    // Track when this last happened, so a gentle periodic reminder can be
    // sent if it's been a long time — since there's no login, losing this
    // browser session means losing everything permanently otherwise.
    await supabase
      .from("preferences")
      .upsert({ session_id: sessionId, last_export_at: new Date().toISOString() }, { onConflict: "session_id" });

    setExporting(false);
  }

  // Removes every uploaded document from storage — both the ones listed in
  // the documents table and anything else sitting in this person's own
  // folder (for example, files a Care Circle member uploaded). Deleting
  // database rows alone would leave the actual files behind.
  async function deleteUploadedFiles(sessionId) {
    try {
      const bucket = supabase.storage.from("documents");
      const paths = new Set();

      const { data: docs } = await supabase
        .from("documents")
        .select("file_path")
        .eq("session_id", sessionId);
      (docs || []).forEach((d) => {
        if (d.file_path) paths.add(d.file_path);
      });

      const pageSize = 100;
      let offset = 0;
      while (true) {
        const { data: files, error } = await bucket.list(sessionId, { limit: pageSize, offset });
        if (error || !files || files.length === 0) break;
        files.forEach((f) => {
          if (f.name) paths.add(`${sessionId}/${f.name}`);
        });
        if (files.length < pageSize) break;
        offset += pageSize;
      }

      const all = Array.from(paths);
      for (let i = 0; i < all.length; i += 100) {
        const { error } = await bucket.remove(all.slice(i, i + 100));
        if (error) console.error("Failed to remove uploaded files", error);
      }
    } catch (err) {
      console.error("Failed to delete uploaded files", err);
    }
  }

  async function handleDelete() {
    if (confirmText !== "DELETE") return;
    setDeleting(true);
    const sessionId = await getOrCreateSessionId();

    // Files first, while the documents table still lists them.
    await deleteUploadedFiles(sessionId);

    for (const table of ALL_TABLES) {
      try {
        await supabase.from(table).delete().eq("session_id", sessionId);
      } catch (err) {
        console.error(`Failed to delete from ${table}`, err);
      }
    }

    // Clear the reminders scheduled on this phone. With no data left, the
    // sync removes them all, so deleted medications can't keep buzzing.
    await syncReminders(sessionId);

    // Sign out of the anonymous auth session too, so the next visit gets a
    // genuinely fresh identity instead of reusing the same (now-empty) one.
    await supabase.auth.signOut();

    setDeleting(false);
    window.location.href = "/";
  }

  return (
    <div style={styles.page}>
      <h1 style={styles.heading}>Data & Privacy</h1>

      <div style={styles.section}>
        <p style={styles.text}>
          Your information is tied to a private session stored on this device — there's no account
          or central login. Only people you've specifically invited to your Care Circle can see
          anything, and only what you've explicitly allowed for each person.
        </p>
        <p style={styles.text}>
          The app, the website and each browser keep separate sessions. If you use a different
          device, browser or the website instead of the app, or you delete the app or clear your
          browser data, you'll get a new session and won't see your previous information.
        </p>
      </div>

      <div style={styles.section}>
        <div style={styles.sectionLabel}>Export my data</div>
        <div style={styles.card}>
          <p style={styles.cardText}>
            Get a readable copy of everything tied to your session. Since there's no login, this is
            the only real backup if you ever lose access to this app, browser or device — worth
            doing every so often.
          </p>
          <button style={styles.exportButton} onClick={handleExport} disabled={exporting}>
            <Download size={15} style={{ marginRight: "8px" }} />
            {exporting ? "Preparing export…" : "Export my data"}
          </button>
        </div>
      </div>

      <div style={styles.section}>
        <div style={styles.sectionLabel}>Delete account</div>
        <div style={styles.dangerCard}>
          <p style={styles.cardText}>
            This permanently deletes everything tied to your session — profile, appointments,
            treatments, documents, Care Circle, and everything else. This can't be undone.
          </p>

          {!showDeleteConfirm ? (
            <button style={styles.deleteButton} onClick={() => setShowDeleteConfirm(true)}>
              <Trash2 size={15} style={{ marginRight: "8px" }} />
              Delete my account
            </button>
          ) : (
            <div>
              <p style={styles.confirmLabel}>Type DELETE to confirm:</p>
              <input
                style={styles.confirmInput}
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="DELETE"
              />
              <div style={styles.confirmRow}>
                <button
                  style={styles.cancelButton}
                  onClick={() => {
                    setShowDeleteConfirm(false);
                    setConfirmText("");
                  }}
                >
                  Cancel
                </button>
                <button
                  style={styles.deleteButton}
                  onClick={handleDelete}
                  disabled={confirmText !== "DELETE" || deleting}
                >
                  {deleting ? "Deleting…" : "Permanently delete"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <p style={styles.footerLink}>
        Read our full{" "}
        <a href="/privacy-policy" style={styles.link}>Privacy Policy</a> and{" "}
        <a href="/terms" style={styles.link}>Terms of Service</a>.
      </p>

      <p style={styles.footerLink}>
        See <a href="/connected-accounts" style={styles.link}>Connected Health Accounts</a> for third-party integrations.
      </p>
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
  heading: {
    fontFamily: fonts.heading,
    fontSize: "28px",
    fontWeight: 600,
    color: theme.navy,
    margin: "0 0 18px",
  },
  section: { marginBottom: "22px" },
  text: { fontSize: "14px", color: theme.navy, lineHeight: 1.7, marginBottom: "10px" },
  sectionLabel: {
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: theme.slate,
    marginBottom: "8px",
  },
  card: {
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "16px",
    background: "#FFFFFF",
  },
  dangerCard: {
    border: "1.5px solid #A32D2D",
    borderRadius: "20px",
    padding: "16px",
    background: "#FBEDEA",
  },
  cardText: { fontSize: "13.5px", color: theme.muted, lineHeight: 1.6, marginBottom: "12px" },
  exportButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    minHeight: "48px",
    padding: "10px",
    borderRadius: "14px",
    border: "none",
    background: theme.navy,
    color: "#FFFFFF",
    fontSize: "15px",
    fontWeight: 600,
    fontFamily: "inherit",
    cursor: "pointer",
  },
  deleteButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    width: "100%",
    minHeight: "48px",
    padding: "10px",
    borderRadius: "14px",
    border: "none",
    background: "#A32D2D",
    color: "#FFFFFF",
    fontSize: "15px",
    fontWeight: 600,
    fontFamily: "inherit",
    cursor: "pointer",
  },
  cancelButton: {
    flex: 1,
    minHeight: "48px",
    padding: "10px",
    borderRadius: "14px",
    border: `1.5px solid ${theme.navy}`,
    background: "#FFFFFF",
    color: theme.navy,
    fontSize: "15px",
    fontWeight: 600,
    fontFamily: "inherit",
    cursor: "pointer",
  },
  confirmLabel: { fontSize: "13.5px", fontWeight: 600, color: "#7A1F1F", marginBottom: "6px" },
  confirmInput: {
    width: "100%",
    minHeight: "44px",
    padding: "10px 12px",
    marginBottom: "10px",
    borderRadius: "12px",
    border: "1.5px solid #A32D2D",
    fontSize: "16px", // 16px stops iOS from zooming on focus
    fontFamily: "inherit",
    color: theme.navy,
    background: "#FFFFFF",
    boxSizing: "border-box",
  },
  confirmRow: { display: "flex", gap: "8px" },
  footerLink: { fontSize: "13.5px", color: theme.muted, marginTop: "10px" },
  link: { color: theme.slate, fontWeight: 600, textDecoration: "underline" },
};
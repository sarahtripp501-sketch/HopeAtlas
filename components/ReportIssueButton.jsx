"use client";

import { useState } from "react";
import { Flag, X } from "lucide-react";
import { supabase, getOrCreateSessionId } from "../lib/supabase";
import { sendReportEmail } from "../app/actions/sendEmail";
import { theme, fonts } from "../lib/theme";

const ISSUE_TYPES = [
  "Outdated info",
  "Broken link/phone",
  "Eligibility changed",
  "Other",
];

export default function ReportIssueButton({ resourceName, resourceUrl }) {
  const [showForm, setShowForm] = useState(false);
  const [issueType, setIssueType] = useState(ISSUE_TYPES[0]);
  const [details, setDetails] = useState("");
  const [submitted, setSubmitted] = useState(false);

 async function handleSubmit() {
    const sessionId = await getOrCreateSessionId();
    const { error } = await supabase.from("resource_reports").insert({
      session_id: sessionId,
      resource_name: resourceName,
      resource_url: resourceUrl,
      issue_type: issueType,
      details,
    });

    if (error) {
      console.error(error);
      return;
    }

    sendReportEmail({ resourceName, resourceUrl, issueType, details }).catch((err) =>
      console.error("Email notification failed:", err)
    );

    setSubmitted(true);
    setTimeout(() => {
      setShowForm(false);
      setSubmitted(false);
      setDetails("");
      setIssueType(ISSUE_TYPES[0]);
    }, 1500);
  }

  return (
    <>
            <button
        style={styles.reportButton}
        onClick={() => setShowForm(true)}
        title="Report an issue"
        aria-label="Report an issue"
      >
        <Flag size={16} />
      </button>

      {showForm && (
        <div style={styles.overlay} onClick={() => setShowForm(false)}>
          <div style={styles.formCard} onClick={(e) => e.stopPropagation()}>
            <div style={styles.formHeader}>
              <span style={styles.formTitle}>Report an issue</span>
                           <button style={styles.closeButton} onClick={() => setShowForm(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>

            {submitted ? (
              <p style={styles.thankYou}>Thanks — we'll take a look.</p>
            ) : (
              <>
                <p style={styles.resourceLabel}>{resourceName}</p>

                <select style={styles.input} value={issueType} onChange={(e) => setIssueType(e.target.value)}>
                  {ISSUE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>

                <textarea
                  style={{ ...styles.input, minHeight: "70px" }}
                  placeholder="Tell us what's wrong (e.g. 'This grant has ended', 'This phone number no longer works')"
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                />

                <button style={styles.saveButton} onClick={handleSubmit}>
                  Submit report
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
const styles = {
  reportButton: {
    background: "#FFFFFF",
    border: `1px solid ${theme.mountain}`,
    borderRadius: "10px",
    width: "36px",
    height: "36px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    color: theme.slate,
    flexShrink: 0,
  },
  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(28,43,72,0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 60,
    padding: "20px",
  },
  formCard: {
    background: "#EEF3F8",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "20px",
    width: "100%",
    maxWidth: "360px",
    fontFamily: fonts.body,
    color: theme.navy,
  },
  formHeader: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px" },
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
  resourceLabel: { fontSize: "14px", fontWeight: 600, color: theme.slate, marginBottom: "10px" },
  input: {
    width: "100%",
    minHeight: "44px",
    padding: "10px 12px",
    marginBottom: "10px",
    borderRadius: "12px",
    border: `1px solid ${theme.mountain}`,
    fontSize: "16px", // 16px stops iOS from zooming on focus
    fontFamily: "inherit",
    color: theme.navy,
    background: "#FFFFFF",
    boxSizing: "border-box",
  },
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
  },
  thankYou: { fontSize: "14.5px", fontWeight: 600, color: "#1F6F5C", textAlign: "center", padding: "10px 0" },
};
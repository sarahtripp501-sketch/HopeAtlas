"use client";

import { useState } from "react";
import { Star, MessageSquare, Lightbulb, Check } from "lucide-react";
import { supabase, getOrCreateSessionId } from "../../lib/supabase";
import { theme, skyGradient, fonts } from "../../lib/theme";

export default function FeedbackPage() {
  const [rating, setRating] = useState(0);
  const [ratingSubmitted, setRatingSubmitted] = useState(false);

  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  const [featureText, setFeatureText] = useState("");
  const [featureSubmitted, setFeatureSubmitted] = useState(false);

  async function submitEntry(type, extra = {}) {
    const sessionId = await getOrCreateSessionId();
    const { error } = await supabase.from("feedback_submissions").insert({
      session_id: sessionId,
      type,
      ...extra,
    });
    if (error) console.error(error);
    return !error;
  }

  async function handleRatingSubmit(stars) {
    setRating(stars);
    const ok = await submitEntry("rating", { rating: stars });
    if (ok) setRatingSubmitted(true);
  }

  async function handleFeedbackSubmit() {
    if (!feedbackText.trim()) return;
    const ok = await submitEntry("feedback", { message: feedbackText });
    if (ok) {
      setFeedbackSubmitted(true);
      setFeedbackText("");
    }
  }

  async function handleFeatureSubmit() {
    if (!featureText.trim()) return;
    const ok = await submitEntry("feature_suggestion", { message: featureText });
    if (ok) {
      setFeatureSubmitted(true);
      setFeatureText("");
    }
  }

  return (
    <div style={styles.page}>
      <h1 style={styles.heading}>Feedback</h1>
      <p style={styles.subheading}>Help us make this app better for you.</p>

      <div style={styles.section}>
        <div style={styles.sectionHeader}>
          <Star size={16} style={{ marginRight: "8px" }} />
          <span style={styles.sectionLabel}>Rate the app</span>
        </div>
        <div style={styles.card}>
          {ratingSubmitted ? (
            <div style={styles.thankYouRow}>
              <Check size={18} color={theme.slate} strokeWidth={3} style={{ marginRight: "8px" }} />
              Thanks for rating us!
            </div>
          ) : (
            <div style={styles.starRow}>
              {[1, 2, 3, 4, 5].map((n) => (
                                <button
                  key={n}
                  style={styles.starButton}
                  onClick={() => handleRatingSubmit(n)}
                  aria-label={`${n} star${n > 1 ? "s" : ""}`}
                >
                  <Star size={30} fill={n <= rating ? "#B07A0C" : "none"} color={n <= rating ? "#B07A0C" : theme.muted} />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div style={styles.section}>
        <div style={styles.sectionHeader}>
          <MessageSquare size={16} style={{ marginRight: "8px" }} />
          <span style={styles.sectionLabel}>Send feedback</span>
        </div>
        <div style={styles.card}>
          {feedbackSubmitted ? (
            <div style={styles.thankYouRow}>
              <Check size={18} color={theme.slate} strokeWidth={3} style={{ marginRight: "8px" }} />
              Thanks — we received your feedback.
            </div>
          ) : (
            <>
              <textarea
                style={{ ...styles.input, minHeight: "80px" }}
                placeholder="What's working well, or what could be better?"
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
              />
              <button style={styles.saveButton} onClick={handleFeedbackSubmit}>
                Send feedback
              </button>
            </>
          )}
        </div>
      </div>

      <div style={styles.section}>
        <div style={styles.sectionHeader}>
          <Lightbulb size={16} style={{ marginRight: "8px" }} />
          <span style={styles.sectionLabel}>Suggest a feature</span>
        </div>
        <div style={styles.card}>
          {featureSubmitted ? (
            <div style={styles.thankYouRow}>
              <Check size={18} color={theme.slate} strokeWidth={3} style={{ marginRight: "8px" }} />
              Thanks — we'll take a look.
            </div>
          ) : (
            <>
              <textarea
                style={{ ...styles.input, minHeight: "80px" }}
                placeholder="What would you like to see added?"
                value={featureText}
                onChange={(e) => setFeatureText(e.target.value)}
              />
              <button style={styles.saveButton} onClick={handleFeatureSubmit}>
                Send suggestion
              </button>
            </>
          )}
        </div>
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
  heading: {
    fontFamily: fonts.heading,
    fontSize: "28px",
    fontWeight: 600,
    color: theme.navy,
    margin: "0 0 6px",
  },
  subheading: { fontSize: "14px", color: theme.muted, marginBottom: "20px" },
  section: { marginBottom: "22px" },
  sectionHeader: { display: "flex", alignItems: "center", marginBottom: "10px", color: theme.slate },
  sectionLabel: {
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: theme.slate,
  },
  card: {
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "16px",
    background: "#FFFFFF",
  },
  starRow: { display: "flex", gap: "4px", justifyContent: "center" },
  starButton: {
    background: "none",
    border: "none",
    cursor: "pointer",
    width: "48px",
    height: "48px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  thankYouRow: { display: "flex", alignItems: "center", fontSize: "14.5px", fontWeight: 600, color: theme.navy },
  input: {
    width: "100%",
    padding: "11px 12px",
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
};
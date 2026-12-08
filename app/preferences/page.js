"use client";

import { useState, useEffect } from "react";
import { Palette, Globe, Accessibility, Bell } from "lucide-react";
import { supabase, getOrCreateSessionId, getProfile } from "../../lib/supabase";
import { sendTestEmail } from "../actions/sendTestEmail";
import { theme as palette, skyGradient, fonts } from "../../lib/theme";

const THEMES = ["Light", "Dark", "System"];
const LANGUAGES = ["English"];

function applyTheme(theme) {
  if (typeof document === "undefined") return;
  let isDark = theme === "Dark";
  if (theme === "System" && typeof window !== "undefined" && window.matchMedia) {
    isDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  }
  document.body.classList.toggle("dark", isDark);
}

export default function PreferencesPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [testResultMessage, setTestResultMessage] = useState("");
  const [profileEmail, setProfileEmail] = useState("");

  const [theme, setTheme] = useState("Light");
  const [language, setLanguage] = useState("English");
  const [largeText, setLargeText] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [notifyUpdates, setNotifyUpdates] = useState(true);
  const [notifyAppointments, setNotifyAppointments] = useState(true);
  const [notifyNewMatches, setNotifyNewMatches] = useState(true);

  useEffect(() => {
    loadPreferences();
  }, []);

  async function loadPreferences() {
    const sessionId = await getOrCreateSessionId();

    const [{ data }, profile] = await Promise.all([
      supabase.from("preferences").select("*").eq("session_id", sessionId).maybeSingle(),
      getProfile(sessionId).catch(() => null),
    ]);

    setProfileEmail(profile?.email || "");

    if (data) {
      setTheme(data.theme || "Light");
      setLanguage(data.language || "English");
      setLargeText(!!data.large_text);
      setReduceMotion(!!data.reduce_motion);
      setNotifyUpdates(data.notify_updates !== false);
      setNotifyAppointments(data.notify_appointments !== false);
      setNotifyNewMatches(data.notify_new_matches !== false);
     applyTheme(data.theme || "Light");
      applyTextSize(!!data.large_text);
      if (typeof document !== "undefined") {
        document.body.classList.toggle("reduce-motion", !!data.reduce_motion);
      }
    }
    setLoading(false);
  }

  function applyTextSize(large) {
    if (typeof document === "undefined") return;
    document.body.style.zoom = large ? "115%" : "100%";
  }

  function handleThemeChange(value) {
    setTheme(value);
    applyTheme(value);
  }

  function handleLargeTextChange(value) {
    setLargeText(value);
    applyTextSize(value);
  }
  function handleReduceMotionChange(value) {
    setReduceMotion(value);
    if (typeof document !== "undefined") {
      document.body.classList.toggle("reduce-motion", value);
    }
  }

  async function handleSendTestEmail() {
    if (!profileEmail) {
      setTestResult("error");
      setTestResultMessage("Add an email to your profile first.");
      return;
    }
    setSendingTest(true);
    setTestResult(null);
    const result = await sendTestEmail(profileEmail);
    setTestResult(result.success ? "success" : "error");
    setTestResultMessage(result.success ? "" : result.error || "Couldn't send test email.");
    setSendingTest(false);
  }

  async function handleSave() {
    setSaving(true);
    const sessionId = await getOrCreateSessionId();

    const { error } = await supabase.from("preferences").upsert(
      {
        session_id: sessionId,
        theme,
        language,
        large_text: largeText,
        reduce_motion: reduceMotion,
        notify_updates: notifyUpdates,
        notify_appointments: notifyAppointments,
        notify_new_matches: notifyNewMatches,
      },
      { onConflict: "session_id" }
    );

    if (error) console.error(error);

    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  if (loading) return <div style={styles.page}>Loading...</div>;

  return (
    <div style={styles.page}>
      <h1 style={styles.heading}>Preferences</h1>

      <div style={styles.section}>
        <div style={styles.sectionHeader}>
          <Palette size={16} style={{ marginRight: "8px" }} />
          <span style={styles.sectionLabel}>Appearance</span>
        </div>
        <div style={styles.card}>
          <select style={styles.select} value={theme} onChange={(e) => handleThemeChange(e.target.value)}>
            {THEMES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <p style={styles.note}>Applies right away. Click Save below to keep it for next time you visit.</p>
        </div>
      </div>

      <div style={styles.section}>
        <div style={styles.sectionHeader}>
          <Globe size={16} style={{ marginRight: "8px" }} />
          <span style={styles.sectionLabel}>Language</span>
        </div>
        <div style={styles.card}>
          <select style={styles.select} value={language} onChange={(e) => setLanguage(e.target.value)}>
            {LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
          <p style={styles.note}>More languages coming soon.</p>
        </div>
      </div>

      <div style={styles.section}>
        <div style={styles.sectionHeader}>
          <Accessibility size={16} style={{ marginRight: "8px" }} />
          <span style={styles.sectionLabel}>Accessibility</span>
        </div>
        <div style={styles.card}>
          <label style={styles.toggleRow}>
            <input type="checkbox" style={styles.checkbox} checked={largeText} onChange={(e) => handleLargeTextChange(e.target.checked)} />
            Larger text
          </label>
          <label style={styles.toggleRow}>
            <input type="checkbox" style={styles.checkbox} checked={reduceMotion} onChange={(e) => handleReduceMotionChange(e.target.checked)} />
            Reduce motion
          </label>
        </div>
      </div>

      <div style={styles.section}>
        <div style={styles.sectionHeader}>
          <Bell size={16} style={{ marginRight: "8px" }} />
          <span style={styles.sectionLabel}>Notifications</span>
        </div>
        <div style={styles.card}>
          <label style={styles.toggleRow}>
            <input type="checkbox" style={styles.checkbox} checked={notifyUpdates} onChange={(e) => setNotifyUpdates(e.target.checked)} />
            Care Circle updates
          </label>
          <label style={styles.toggleRow}>
            <input type="checkbox" style={styles.checkbox} checked={notifyAppointments} onChange={(e) => setNotifyAppointments(e.target.checked)} />
            Appointment reminders
          </label>
          <label style={styles.toggleRow}>
            <input type="checkbox" style={styles.checkbox} checked={notifyNewMatches} onChange={(e) => setNotifyNewMatches(e.target.checked)} />
            New trial and grant matches
          </label>
          <button
            style={{ ...styles.saveButton, marginTop: "8px" }}
            onClick={handleSendTestEmail}
            disabled={sendingTest}
          >
            {sendingTest ? "Sending…" : profileEmail ? `Send test email to ${profileEmail}` : "Send test email"}
          </button>
          {testResult === "success" && <p style={styles.savedNote}>Test email sent to {profileEmail}!</p>}
                    {testResult === "error" && <p style={styles.errorNote}>{testResultMessage}</p>}
        </div>
      </div>

      <button style={styles.saveButton} onClick={handleSave} disabled={saving}>
        {saving ? "Saving…" : "Save preferences"}
      </button>
      {saved && <p style={styles.savedNote}>Preferences saved.</p>}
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
    color: palette.navy,
  },
  heading: {
    fontFamily: fonts.heading,
    fontSize: "28px",
    fontWeight: 600,
    color: palette.navy,
    margin: "0 0 20px",
  },
  section: { marginBottom: "22px" },
  sectionHeader: { display: "flex", alignItems: "center", marginBottom: "10px", color: palette.slate },
  sectionLabel: {
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: palette.slate,
  },
  card: {
    border: `1.5px solid ${palette.navy}`,
    borderRadius: "20px",
    padding: "16px",
    background: "#FFFFFF",
  },
  select: {
    width: "100%",
    minHeight: "44px",
    padding: "10px 12px",
    borderRadius: "12px",
    border: `1px solid ${palette.mountain}`,
    fontSize: "16px", // 16px stops iOS from zooming on focus
    fontFamily: "inherit",
    color: palette.navy,
    background: "#FFFFFF",
    marginBottom: "8px",
    boxSizing: "border-box",
  },
  toggleRow: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    fontSize: "14.5px",
    minHeight: "44px",
    cursor: "pointer",
    color: palette.navy,
  },
  checkbox: { width: "20px", height: "20px", accentColor: palette.navy, flexShrink: 0 },
  note: { fontSize: "12.5px", color: palette.muted, margin: "6px 0 0", lineHeight: 1.5 },
  saveButton: {
    width: "100%",
    minHeight: "48px",
    padding: "12px",
    borderRadius: "14px",
    border: "none",
    background: palette.navy,
    color: "#FFFFFF",
    fontSize: "15px",
    fontWeight: 600,
    fontFamily: "inherit",
    cursor: "pointer",
    marginTop: "10px",
  },
  savedNote: { fontSize: "13px", fontWeight: 600, color: "#1F6F5C", textAlign: "center", marginTop: "10px" },
  errorNote: { fontSize: "13px", color: "#A32D2D", textAlign: "center", marginTop: "10px" },
};
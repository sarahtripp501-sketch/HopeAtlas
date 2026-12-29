"use client";

import { useState, useEffect } from "react";
import { Clock } from "lucide-react";
import { supabase, getOrCreateSessionId, getProfile } from "../../lib/supabase";
import { theme, skyGradient, fonts } from "../../lib/theme";

export default function AlertsPage() {
  const [loading, setLoading] = useState(true);
  const [followUps, setFollowUps] = useState([]);
  const [hasPhone, setHasPhone] = useState(false);
  const [notifyEmail, setNotifyEmail] = useState(true);
  const [notifyText, setNotifyText] = useState(false);
  const [prefsSaving, setPrefsSaving] = useState(false);
  const [prefsError, setPrefsError] = useState("");

  useEffect(() => {
    checkFollowUps();
    loadNotificationPrefs();
  }, []);

  async function loadNotificationPrefs() {
    const sessionId = await getOrCreateSessionId();

    const [profileRes, prefsRes] = await Promise.all([
      getProfile(sessionId).catch(() => null),
      supabase.from("preferences").select("notify_email, notify_text").eq("session_id", sessionId).maybeSingle(),
    ]);

    setHasPhone(!!(profileRes && profileRes.phone));

    if (prefsRes.data) {
      setNotifyEmail(prefsRes.data.notify_email ?? true);
      setNotifyText(prefsRes.data.notify_text ?? false);
    }
  }

  async function toggleNotifyEmail() {
    const next = !notifyEmail;
    setNotifyEmail(next);
    const ok = await savePrefs({ notify_email: next, notify_text: notifyText });
    if (!ok) setNotifyEmail(!next);
  }

  async function toggleNotifyText() {
    if (!hasPhone) return;
    const next = !notifyText;
    setNotifyText(next);
    const ok = await savePrefs({ notify_email: notifyEmail, notify_text: next });
    if (!ok) setNotifyText(!next);
  }

  async function savePrefs(values) {
    setPrefsSaving(true);
    setPrefsError("");
    const sessionId = await getOrCreateSessionId();
    const { error } = await supabase
      .from("preferences")
      .upsert({ session_id: sessionId, ...values }, { onConflict: "session_id" });
    setPrefsSaving(false);
    if (error) {
      console.error("Failed to save notification preferences:", error);
      setPrefsError("Couldn't save that — please try again.");
      return false;
    }
    return true;
  }

  // Real follow-up nudges from your own tracked applications sitting in
  // early stages — not a fresh AI search, since that content already lives
  // on Resources and doesn't need to be duplicated (or re-run) here.
  async function checkFollowUps() {
    setLoading(true);
    const sessionId = await getOrCreateSessionId();

    const [trialApps, grantApps] = await Promise.all([
      supabase.from("trial_applications").select("*").eq("session_id", sessionId),
      supabase.from("grant_applications").select("*").eq("session_id", sessionId),
    ]);

    const stale = [];
    (trialApps.data || []).forEach((a) => {
      if (a.status === "Contacted coordinator" || a.status === "Waiting for screening") {
        stale.push({ key: `trial-app-${a.id}`, name: a.trial_name, status: a.status, type: "Clinical trial" });
      }
    });
    (grantApps.data || []).forEach((a) => {
      if (a.status === "Researching" || a.status === "Started application") {
        stale.push({ key: `grant-app-${a.id}`, name: a.program_name, status: a.status, type: "Financial assistance" });
      }
    });
    setFollowUps(stale);
    setLoading(false);
  }

  async function dismissFollowUp(key) {
    setFollowUps((prev) => prev.filter((f) => f.key !== key));
  }

  return (
    <div style={styles.page}>
      <h1 style={styles.heading}>Alerts & Notifications</h1>
      <p style={styles.subheading}>
        {loading
          ? "Checking your applications…"
          : followUps.length === 0
          ? "You're all caught up."
          : `${followUps.length} follow-up${followUps.length !== 1 ? "s" : ""} worth a look.`}
      </p>

      <div style={styles.prefsCard}>
        <div style={styles.prefsTitle}>Notification preferences</div>

        <label style={styles.prefsRow}>
                    <input type="checkbox" style={styles.checkbox} checked={notifyEmail} onChange={toggleNotifyEmail} disabled={prefsSaving} />
          Email notifications
        </label>

        <label style={{ ...styles.prefsRow, opacity: hasPhone ? 1 : 0.5 }}>
                   <input
            type="checkbox"
            style={styles.checkbox}
            checked={notifyText}
            onChange={toggleNotifyText}
            disabled={prefsSaving || !hasPhone}
          />
          Text notifications
        </label>

        {prefsError && <p style={styles.prefsErrorText}>{prefsError}</p>}

        <div style={styles.smsConsentBlock}>
          <p style={styles.smsConsentText}>
            By checking this box, you agree to receive text messages from Hope Atlas at the
            phone number on your profile, including alerts from your Care Circle and updates
            on your applications. Message frequency varies with your reminders, up to about 5 messages per day.
            Message and data rates may apply. Reply STOP at any time to unsubscribe, or HELP
            for help. If you replied STOP in the past, text START to (626) 317-0642 to turn
            texts back on. View our{" "}
            <a href="/terms" style={styles.prefsLink}>Terms of Service</a> and{" "}
            <a href="/privacy-policy" style={styles.prefsLink}>Privacy Policy</a>.
          </p>
        </div>

        {!hasPhone && (
          <p style={styles.prefsHint}>
            Add a phone number in <a href="/profile" style={styles.prefsLink}>your profile</a> to enable text notifications.
          </p>
        )}
      </div>

      {!loading && followUps.length > 0 && (
        <div style={styles.section}>
          <div style={styles.sectionHeader}>
                        <Clock size={18} color={theme.slate} style={{ marginRight: "8px" }} />
            <span style={styles.sectionLabel}>Follow-up reminders</span>
          </div>
          <div style={styles.list}>
            {followUps.map((f) => (
              <div key={f.key} style={styles.alertCard}>
                <div style={{ flex: 1 }}>
                  <div style={styles.alertTitle}>{f.name}</div>
                  <div style={styles.alertSubtitle}>
                    {f.type} · Still "{f.status}" — might be worth following up
                  </div>
                </div>
                <button style={styles.dismissButton} onClick={() => dismissFollowUp(f.key)}>
                  ✕
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && followUps.length === 0 && (
        <p style={styles.empty}>
          Nothing to follow up on right now. Looking for trial, grant, or resource matches?
          Check out <a href="/resources" style={styles.prefsLink}>Resources</a>.
        </p>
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
  heading: {
    fontFamily: fonts.heading,
    fontSize: "28px",
    fontWeight: 600,
    color: theme.navy,
    margin: "0 0 6px",
  },
  subheading: { fontSize: "14px", color: theme.muted, marginBottom: "20px" },
  section: { marginBottom: "24px" },
  sectionHeader: { display: "flex", alignItems: "center", marginBottom: "10px" },
  sectionLabel: {
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: theme.slate,
  },
  list: { display: "flex", flexDirection: "column", gap: "10px" },
  alertCard: {
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "16px",
    padding: "12px 14px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: "10px",
    background: "#FFFFFF",
  },
  alertTitle: { fontFamily: fonts.heading, fontSize: "16px", fontWeight: 600, color: theme.navy },
  alertSubtitle: { fontSize: "13px", color: theme.muted, marginTop: "3px", lineHeight: 1.45 },
  dismissButton: {
    background: "#FFFFFF",
    border: `1px solid ${theme.mountain}`,
    borderRadius: "10px",
    width: "40px",
    height: "40px",
    fontSize: "14px",
    color: theme.navy,
    cursor: "pointer",
    flexShrink: 0,
  },
  empty: { color: theme.muted, fontSize: "14px", textAlign: "center", marginTop: "20px", lineHeight: 1.6 },
  prefsCard: {
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "16px",
    background: "#FFFFFF",
    marginBottom: "22px",
  },
  prefsTitle: { fontFamily: fonts.heading, fontSize: "17px", fontWeight: 600, marginBottom: "12px", color: theme.navy },
  prefsRow: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    fontSize: "14px",
    minHeight: "44px",
    cursor: "pointer",
    color: theme.navy,
  },
  checkbox: { width: "20px", height: "20px", accentColor: theme.navy, flexShrink: 0 },
  prefsHint: { fontSize: "13px", color: theme.muted, marginTop: "6px" },
  prefsErrorText: { fontSize: "13px", color: "#A32D2D", marginTop: "4px", marginBottom: "6px" },
  smsConsentBlock: { marginTop: "6px", marginBottom: "4px", paddingLeft: "30px" },
  smsConsentText: { fontSize: "12px", color: theme.muted, lineHeight: 1.6, margin: 0 },
  prefsLink: { color: theme.slate, fontWeight: 600, textDecoration: "underline" },
};
"use client";

import { useState, useEffect } from "react";
import { Activity, Pill, Dna, Clock, FileText, FlaskConical, HandCoins, Bookmark, Printer, Smile } from "lucide-react";
import { getOrCreateSessionId, getProfile, getSavedOrgs, supabase } from "../../lib/supabase";
import { theme, skyGradient, fonts } from "../../lib/theme";

export default function MyJourneyPage() {
  const [hasProfile, setHasProfile] = useState(null);
  const [savedCounts, setSavedCounts] = useState({ orgs: 0, trials: 0, grants: 0 });

  useEffect(() => {
    (async () => {
      const sessionId = await getOrCreateSessionId();
      getProfile(sessionId)
        .then((p) => {
          setHasProfile(!!(p && (p.diagnosis || p.name)));
        })
        .catch(() => setHasProfile(false));

      const [orgsRes, trialsRes, grantsRes] = await Promise.all([
        getSavedOrgs(sessionId).catch(() => []),
        supabase.from("saved_trials").select("id", { count: "exact", head: true }).eq("session_id", sessionId),
        supabase.from("saved_grants").select("id", { count: "exact", head: true }).eq("session_id", sessionId),
      ]);

      setSavedCounts({
        orgs: (orgsRes || []).length,
        trials: trialsRes.count || 0,
        grants: grantsRes.count || 0,
      });
    })();
  }, []);

  const diagnosisHref = hasProfile === false ? "/profile" : "/diagnosis";

  const ITEMS = [
    { title: "My Diagnosis", href: diagnosisHref, icon: Activity, desc: "Your diagnosis history and current status" },
    { title: "Treatments", href: "/treatments", icon: Pill, desc: "Track treatments and learn how they work" },
    { title: "Biomarkers & Genetic Testing", href: "/biomarkers", icon: Dna, desc: "Your genetic markers and what they mean" },
    { title: "Clinical Trials", href: "/clinical-trials", icon: FlaskConical, desc: "Trial matches, saved trials, and application tracking" },
    { title: "Financial Assistance", href: "/financial-assistance", icon: HandCoins, desc: "Grants, medication assistance, and application tracking" },
    { title: "Timeline", href: "/timeline", icon: Clock, desc: "Your full journey in one place" },
    { title: "Medical Documents", href: "/documents", icon: FileText, desc: "Your secure health document vault" },
    { title: "Symptom Tracker", href: "/symptoms", icon: Smile, desc: "A quick daily check-in on how you're feeling" },
    { title: "Care Summary", href: "/summary", icon: Printer, desc: "A printable summary to share with your care team" },
  ];

  return (
    <div style={styles.page}>
      <div style={styles.wrap}>
    
        <h1 style={styles.heading}>My Journey</h1>
        <p style={styles.subheading}>
          Everything about your diagnosis, treatment, and health history.
        </p>

        {(savedCounts.orgs + savedCounts.trials + savedCounts.grants > 0) && (
          <a href="/saved" style={styles.savedCard}>
            <div style={styles.savedCardHeader}>
                            <Bookmark size={16} color={theme.slate} />
              <span style={styles.savedCardTitle}>Your saved resources</span>
            </div>
            <div style={styles.savedCardRow}>
              {savedCounts.orgs > 0 && (
                <span style={styles.savedCardStat}>{savedCounts.orgs} organization{savedCounts.orgs !== 1 ? "s" : ""}</span>
              )}
              {savedCounts.trials > 0 && (
                <span style={styles.savedCardStat}>{savedCounts.trials} trial{savedCounts.trials !== 1 ? "s" : ""}</span>
              )}
              {savedCounts.grants > 0 && (
                <span style={styles.savedCardStat}>{savedCounts.grants} program{savedCounts.grants !== 1 ? "s" : ""}</span>
              )}
            </div>
            <span style={styles.savedCardLink}>View all saved →</span>
          </a>
        )}

        <div style={styles.list}>
          {ITEMS.map((item, i) => {
            const Icon = item.icon;
            return (
              <a key={item.title} href={item.href} style={styles.row}>
                                <span style={styles.iconBox}>
                  <Icon size={20} />
                </span>
                <div style={{ flex: 1 }}>
                  <div style={styles.rowTitle}>{item.title}</div>
                  <div style={styles.rowDesc}>{item.desc}</div>
                </div>
              </a>
            );
          })}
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
    paddingBottom: "120px", // clears the fixed tab bar
  },
  wrap: {
    maxWidth: "600px",
    margin: "0 auto",
    padding: "20px 16px 0",
    fontFamily: fonts.body,
    color: theme.navy,
  },
  eyebrow: {
    fontFamily: fonts.body,
    fontSize: "12px",
    fontWeight: 600,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: theme.slate,
  },
  heading: {
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "28px",
    color: theme.navy,
    margin: "0 0 6px",
  },
  subheading: { fontSize: "14.5px", color: theme.muted, marginBottom: "22px", lineHeight: 1.5 },
  savedCard: {
    display: "block",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "14px 16px",
    marginBottom: "16px",
    textDecoration: "none",
    color: "inherit",
  },
  savedCardHeader: { display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" },
  savedCardTitle: { fontFamily: fonts.heading, fontSize: "16px", fontWeight: 600, color: theme.navy },
  savedCardRow: { display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "10px" },
  savedCardStat: {
    fontSize: "13px",
    color: theme.navy,
    background: theme.paleBlue,
    padding: "4px 12px",
    borderRadius: "999px",
  },
  savedCardLink: { fontSize: "13.5px", fontWeight: 600, color: theme.slate, textDecoration: "underline" },
  list: { display: "flex", flexDirection: "column", gap: "10px" },
  row: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
    minHeight: "64px",
    padding: "12px 14px",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "16px",
    textDecoration: "none",
    color: "inherit",
  },
  iconBox: {
    width: "44px",
    height: "44px",
    borderRadius: "14px",
    background: theme.navy,
    color: theme.gold,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  rowTitle: { fontFamily: fonts.heading, fontSize: "17px", fontWeight: 600, color: theme.navy },
  rowDesc: { fontSize: "13px", color: theme.muted, marginTop: "2px", lineHeight: 1.4 },
};
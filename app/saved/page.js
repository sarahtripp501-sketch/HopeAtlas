"use client";

import { useState, useEffect } from "react";
import { Trash2, Building2, FlaskConical, HandCoins } from "lucide-react";
import { supabase, getOrCreateSessionId, unsaveOrg } from "../../lib/supabase";
import { theme, skyGradient, fonts } from "../../lib/theme";

export default function SavedPage() {
  const [tab, setTab] = useState("orgs");
  const [orgs, setOrgs] = useState([]);
  const [trials, setTrials] = useState([]);
  const [grants, setGrants] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadAll();
  }, []);

  async function loadAll() {
    const sessionId = await getOrCreateSessionId();
    const [orgsRes, trialsRes, grantsRes] = await Promise.all([
      supabase.from("saved_orgs").select("*").eq("session_id", sessionId),
      supabase.from("saved_trials").select("*").eq("session_id", sessionId),
      supabase.from("saved_grants").select("*").eq("session_id", sessionId),
    ]);

    setOrgs(orgsRes.data || []);
    setTrials(trialsRes.data || []);
    setGrants(grantsRes.data || []);
    setLoading(false);
  }

  async function handleRemoveOrg(url) {
    const sessionId = await getOrCreateSessionId();
    await unsaveOrg(sessionId, url);
    setOrgs((prev) => prev.filter((o) => o.url !== url));
  }

  async function handleRemoveTrial(id) {
    const sessionId = await getOrCreateSessionId();
    await supabase.from("saved_trials").delete().eq("id", id).eq("session_id", sessionId);
    setTrials((prev) => prev.filter((t) => t.id !== id));
  }

  async function handleRemoveGrant(id) {
    const sessionId = await getOrCreateSessionId();
    await supabase.from("saved_grants").delete().eq("id", id).eq("session_id", sessionId);
    setGrants((prev) => prev.filter((g) => g.id !== id));
  }

  return (
    <div style={styles.page}>
      <h1 style={styles.heading}>Saved</h1>
      <p style={styles.subheading}>Everything you've hearted, all in one place.</p>

      <div style={styles.tabs}>
        {[
          ["orgs", `Organizations (${orgs.length})`],
          ["trials", `Trials (${trials.length})`],
          ["grants", `Grants (${grants.length})`],
        ].map(([key, label]) => (
          <button
            key={key}
            style={{ ...styles.tab, ...(tab === key ? styles.tabActive : {}) }}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && <p style={styles.empty}>Loading...</p>}

      {!loading && tab === "orgs" && (
        <div style={styles.list}>
          {orgs.length === 0 && (
            <p style={styles.empty}>
                           No saved organizations yet. Tap the heart on any organization in{" "}
              <a href="/resources" style={styles.link}>Resources</a> to save it here.
            </p>
          )}
          {orgs.map((o) => (
            <div key={o.url} style={styles.card}>
              <div style={styles.iconBox}>
                <Building2 size={16} />
              </div>
              <div style={{ flex: 1 }}>
                <a href={o.url} target="_blank" rel="noopener noreferrer" style={styles.cardLink}>
                  {o.name}
                </a>
              </div>
              <button style={styles.iconButton} onClick={() => handleRemoveOrg(o.url)}>
                               <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      {!loading && tab === "trials" && (
        <div style={styles.list}>
          {trials.length === 0 && (
            <p style={styles.empty}>
              No saved trials yet. Tap the star on any trial in{" "}
              <a href="/clinical-trials" style={styles.link}>Clinical Trials</a> to save it here.
            </p>
          )}
          {trials.map((t) => (
            <div key={t.id} style={styles.card}>
              <div style={styles.iconBox}>
                <FlaskConical size={16} />
              </div>
              <div style={{ flex: 1 }}>
                <a href={t.trial_url} target="_blank" rel="noopener noreferrer" style={styles.cardLink}>
                  {t.trial_name}
                </a>
                {t.match_reason && <div style={styles.cardSubtitle}>{t.match_reason}</div>}
              </div>
              <button style={styles.iconButton} onClick={() => handleRemoveTrial(t.id)}>
                                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}

      {!loading && tab === "grants" && (
        <div style={styles.list}>
          {grants.length === 0 && (
            <p style={styles.empty}>
              No saved grants yet. Tap the star on any program in{" "}
              <a href="/financial-assistance" style={styles.link}>Financial Assistance</a> to save it here.
            </p>
          )}
          {grants.map((g) => (
            <div key={g.id} style={styles.card}>
              <div style={styles.iconBox}>
                <HandCoins size={16} />
              </div>
              <div style={{ flex: 1 }}>
                <a href={g.url} target="_blank" rel="noopener noreferrer" style={styles.cardLink}>
                  {g.name}
                </a>
                {g.desc && <div style={styles.cardSubtitle}>{g.desc}</div>}
              </div>
              <button style={styles.iconButton} onClick={() => handleRemoveGrant(g.id)}>
                                <Trash2 size={16} />
              </button>
            </div>
          ))}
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
  heading: {
    fontFamily: fonts.heading,
    fontSize: "28px",
    fontWeight: 600,
    color: theme.navy,
    margin: "0 0 6px",
  },
  subheading: { fontSize: "14px", color: theme.muted, marginBottom: "18px" },
  tabs: { display: "flex", gap: "8px", marginBottom: "18px", flexWrap: "wrap" },
  tab: {
    padding: "8px 14px",
    borderRadius: "999px",
    border: `1.5px solid ${theme.navy}`,
    background: "#FFFFFF",
    fontSize: "13px",
    fontWeight: 600,
    cursor: "pointer",
    color: theme.navy,
    fontFamily: "inherit",
  },
  tabActive: { background: theme.navy, color: "#FFFFFF", border: `1.5px solid ${theme.navy}` },
  empty: { color: theme.muted, fontSize: "14px", textAlign: "center", marginTop: "20px", lineHeight: 1.6 },
  link: { color: theme.slate, fontWeight: 600, textDecoration: "underline" },
  list: { display: "flex", flexDirection: "column", gap: "10px" },
  card: {
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "16px",
    padding: "12px 14px",
    display: "flex",
    alignItems: "flex-start",
    gap: "12px",
    background: "#FFFFFF",
  },
  iconBox: {
    width: "36px",
    height: "36px",
    borderRadius: "12px",
    background: theme.navy,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: theme.gold,
    flexShrink: 0,
  },
  cardLink: {
    fontFamily: fonts.heading,
    fontSize: "16px",
    fontWeight: 600,
    color: theme.navy,
    textDecoration: "underline",
  },
  cardSubtitle: { fontSize: "13px", color: theme.muted, marginTop: "3px", lineHeight: 1.45 },
  iconButton: {
    background: "#FFFFFF",
    border: `1px solid ${theme.mountain}`,
    borderRadius: "10px",
    width: "40px",
    height: "40px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: theme.navy,
    cursor: "pointer",
    flexShrink: 0,
  },
};
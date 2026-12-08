"use client";

import { useState, useEffect } from "react";
import { Check, Plus } from "lucide-react";
import { supabase, getOrCreateSessionId } from "../../lib/supabase";
import { theme, skyGradient, fonts } from "../../lib/theme";

const ACCOUNT_TYPES = [
  "Apple Health",
  "MyChart / Epic",
  "Google Fit",
  "Insurance portal",
  "Other patient portal",
];

export default function ConnectedAccountsPage() {
  const [connected, setConnected] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadInterest();
  }, []);

  async function loadInterest() {
    const sessionId = await getOrCreateSessionId();
    const { data, error } = await supabase
      .from("connected_account_interest")
      .select("*")
      .eq("session_id", sessionId);

    if (!error && data) {
      const map = {};
      data.forEach((row) => {
        map[row.account_type] = row.interested;
      });
      setConnected(map);
    }
    setLoading(false);
  }

  async function toggleConnected(type) {
    const sessionId = await getOrCreateSessionId();
    const newValue = !connected[type];

    setConnected((prev) => ({ ...prev, [type]: newValue }));

    const { error } = await supabase.from("connected_account_interest").upsert(
      {
        session_id: sessionId,
        account_type: type,
        interested: newValue,
      },
      { onConflict: "session_id,account_type" }
    );

    if (error) {
      console.error(error);
      // revert on failure
      setConnected((prev) => ({ ...prev, [type]: !newValue }));
    }
  }

  return (
    <div style={styles.page}>
      <h1 style={styles.heading}>Connected Health Accounts</h1>
      <p style={styles.subheading}>
        This feature is on the roadmap. Real syncing with outside health accounts isn't available
        yet — for now, you can mark which accounts you use so we know what to prioritize connecting.
      </p>

      {loading ? (
        <p style={styles.disclaimer}>Loading...</p>
      ) : (
        <div style={styles.list}>
          {ACCOUNT_TYPES.map((type) => (
            <div key={type} style={styles.card}>
              <span style={styles.cardTitle}>{type}</span>
                            <button
                aria-pressed={!!connected[type]}
                style={{
                  ...styles.toggleButton,
                  ...(connected[type] ? styles.toggleButtonOn : {}),
                }}
                onClick={() => toggleConnected(type)}
              >
                {connected[type] ? (
                  <>
                    <Check size={14} style={{ marginRight: "5px" }} />
                    Marked
                  </>
                ) : (
                  <>
                    <Plus size={14} style={{ marginRight: "5px" }} />
                    I use this
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      )}

      <p style={styles.disclaimer}>
        No data is actually synced from these accounts right now — this is just to help gauge
        interest for future integrations.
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
    margin: "0 0 6px",
  },
  subheading: { fontSize: "14px", color: theme.muted, marginBottom: "20px", lineHeight: 1.55 },
  list: { display: "flex", flexDirection: "column", gap: "10px" },
  card: {
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "16px",
    padding: "12px 14px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "10px",
    background: "#FFFFFF",
  },
  cardTitle: { fontFamily: fonts.heading, fontSize: "16px", fontWeight: 600, color: theme.navy },
  toggleButton: {
    display: "flex",
    alignItems: "center",
    minHeight: "44px",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "12px",
    padding: "8px 14px",
    fontSize: "13px",
    fontWeight: 600,
    fontFamily: "inherit",
    color: theme.navy,
    cursor: "pointer",
    flexShrink: 0,
  },
  toggleButtonOn: {
    background: theme.goldSoft,
    border: `1.5px solid ${theme.navy}`,
    color: theme.navy,
  },
  disclaimer: { fontSize: "12.5px", color: theme.muted, marginTop: "18px", lineHeight: 1.6 },
};
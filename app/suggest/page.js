"use client";

import { useState } from "react";
import { theme, skyGradient, fonts } from "../../lib/theme";

export default function SuggestPage() {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [status, setStatus] = useState({ state: "idle", message: "" });

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus({ state: "loading", message: "" });

    try {
      const res = await fetch("/api/suggest-org", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, url, note }),
      });
      const data = await res.json();

      if (!res.ok) {
        setStatus({ state: "error", message: data.error || "Something went wrong." });
        return;
      }

      setStatus({ state: "success", message: "Thanks! We'll take a look and add it if it's a good fit." });
      setName("");
      setUrl("");
      setNote("");
    } catch (err) {
      setStatus({ state: "error", message: "Couldn't reach the server. Try again." });
    }
  }

  return (
        <div style={styles.page}>
    <div style={styles.wrap}>
      <h1 style={styles.h1}>Suggest an organization</h1>
      <p style={styles.sub}>
        Know a group that helps people with cancer that isn't listed yet? Let us know and we'll review it.
      </p>

      <form onSubmit={handleSubmit} style={styles.form}>
        <label style={styles.label}>
          Organization name
          <input value={name} onChange={(e) => setName(e.target.value)} required style={styles.input} />
        </label>

        <label style={styles.label}>
          Website URL
          <input
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
            placeholder="https://example.org"
            style={styles.input}
          />
        </label>

        <label style={styles.label}>
          Why should we add it? <span style={{ fontWeight: 400 }}>(optional)</span>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            style={{ ...styles.input, resize: "vertical" }}
          />
        </label>

        <button type="submit" disabled={status.state === "loading"} style={styles.button}>
          {status.state === "loading" ? "Submitting…" : "Submit suggestion"}
        </button>

        {status.state === "success" && <p style={styles.success}>{status.message}</p>}
        {status.state === "error" && <p style={styles.error}>{status.message}</p>}
            </form>
    </div>
    </div>
  );
}

const styles = {
  page: { minHeight: "100vh", background: skyGradient, backgroundAttachment: "fixed" },
  wrap: {
    maxWidth: "560px",
    margin: "0 auto",
    padding: "24px 16px 120px", // clears the fixed tab bar
    fontFamily: fonts.body,
    color: theme.navy,
  },
  h1: { fontFamily: fonts.heading, fontSize: "28px", fontWeight: 600, color: theme.navy, margin: "0 0 6px" },
  sub: { fontSize: "14px", color: theme.muted, marginBottom: "20px", lineHeight: 1.55 },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "18px",
  },
  label: { display: "flex", flexDirection: "column", gap: "6px", fontSize: "13.5px", fontWeight: 600, color: theme.navy },
  input: {
    fontFamily: "inherit",
    fontSize: "16px", // 16px stops iOS from zooming on focus
    fontWeight: 400,
    minHeight: "44px",
    padding: "10px 12px",
    borderRadius: "12px",
    border: `1px solid ${theme.mountain}`,
    background: "#FFFFFF",
    color: theme.navy,
    width: "100%",
    boxSizing: "border-box",
  },
  button: {
    fontSize: "15px",
    fontWeight: 600,
    minHeight: "48px",
    padding: "12px 16px",
    borderRadius: "14px",
    border: "none",
    background: theme.navy,
    color: "#FFFFFF",
    cursor: "pointer",
  },
  success: { fontSize: "14px", fontWeight: 600, color: "#1F6F5C", margin: 0 },
  error: { fontSize: "13.5px", color: "#A32D2D", margin: 0 },
};
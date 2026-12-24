"use client";

import { useState, useEffect, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Send, Loader2, Sparkles, Trash2 } from "lucide-react";
import { supabase, getOrCreateSessionId, getProfile } from "../../lib/supabase";
import { theme, skyGradient, fonts } from "../../lib/theme";

// Remembers that this person has seen the AI notice. Bump the version if the
// notice ever changes in a way people should agree to again.
const NOTICE_KEY = "hopeatlas_ai_notice_v1";

const EXAMPLE_PROMPTS = [
  "Explain my pathology report",
  "Compare my treatment options",
  "Find financial assistance for my treatment",
  "Explain one of my genetic mutations",
  "Generate questions for my doctor",
];

function AINavigatorInner() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [asking, setAsking] = useState(false);
  const [context, setContext] = useState(null);
  const [matchLoading, setMatchLoading] = useState(false);
  const bottomRef = useRef(null);
  const searchParams = useSearchParams();
  const autoAskedRef = useRef(false);
  // null while we check, then true or false.
  const [noticeOk, setNoticeOk] = useState(null);

  useEffect(() => {
    loadContext();
    loadHistory();
    try {
      setNoticeOk(!!localStorage.getItem(NOTICE_KEY));
    } catch (e) {
      setNoticeOk(false);
    }
  }, []);

  function acceptNotice() {
    try {
      localStorage.setItem(NOTICE_KEY, new Date().toISOString());
    } catch (e) {}
    setNoticeOk(true);
  }

  // If Home linked here with a specific question pre-filled (e.g. from the
  // "Ask your oncologist" suggestions), ask it automatically once the
  // profile context is ready — guarded so it only ever fires one time,
  // even if this effect re-runs.
  useEffect(() => {
    const q = searchParams.get("q");
    if (q && context && noticeOk && !autoAskedRef.current) {
      autoAskedRef.current = true;
      handleAsk(q);
    }
  }, [context, searchParams, noticeOk]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function loadHistory() {
    const sessionId = await getOrCreateSessionId();
    const { data } = await supabase
      .from("ai_conversations")
      .select("role, message, matches")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true });

    setMessages(
      (data || []).map((row) => ({
        role: row.role,
        text: row.message,
        matches: row.matches || undefined,
      }))
    );
  }

  async function saveMessage(role, text, matches) {
    const sessionId = await getOrCreateSessionId();
    await supabase.from("ai_conversations").insert({
      session_id: sessionId,
      role,
      message: text || "",
      matches: matches || null,
    });
  }

  async function handleClearHistory() {
    if (!window.confirm("Clear your AI Navigator conversation history? This can't be undone.")) return;
    const sessionId = await getOrCreateSessionId();
    await supabase.from("ai_conversations").delete().eq("session_id", sessionId);
    setMessages([]);
  }

  async function loadContext() {
    const sessionId = await getOrCreateSessionId();

    const profile = await getProfile(sessionId).catch(() => null);

    const [txRes, bioRes] = await Promise.all([
      supabase.from("treatments").select("name, treatment_stage").eq("session_id", sessionId),
      supabase.from("biomarkers").select("name, status").eq("session_id", sessionId),
    ]);

    setContext({
      diagnosis: profile?.diagnosis || "",
      stage: profile?.stage || "",
      zip: profile?.zip_code || "",
      insurance: profile?.insurance || "",
      treatments: (txRes.data || []).filter((t) => t.treatment_stage !== "Completed").map((t) => t.name),
      biomarkers: (bioRes.data || []).map((b) => `${b.name}: ${b.status}`),
    });
  }

  function isFinancialQuestion(q) {
    return /financial|assistance|grant|copay|cost|afford|insurance|pay for/i.test(q);
  }

  async function handleAsk(question) {
    if (!question.trim() || !context || !noticeOk) return;

    const userMsg = { role: "user", text: question };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setAsking(true);
    saveMessage("user", question, null);

    try {
      if (isFinancialQuestion(question)) {
        setMatchLoading(true);
        const res = await fetch("/api/personalized-match", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            cancerType: context.diagnosis,
            stage: context.stage,
            insurance: context.insurance,
            zip: context.zip,
            financialNeed: true,
          }),
        });
        const data = await res.json();
        setMatchLoading(false);

        setMessages((prev) => [
          ...prev,
          { role: "assistant", text: "", matches: data },
        ]);
        saveMessage("assistant", "", data);
      } else {
        const res = await fetch("/api/navigator-ask", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ question, context }),
        });
        const data = await res.json();
        setMessages((prev) => [...prev, { role: "assistant", text: data.answer || "" }]);
        saveMessage("assistant", data.answer || "", null);
      }
    } catch (err) {
      console.error(err);
      const errText = "Sorry, something went wrong. Please try again.";
      setMessages((prev) => [...prev, { role: "assistant", text: errText }]);
      saveMessage("assistant", errText, null);
    }
    setAsking(false);
  }

  return (
    <div style={styles.page}>
      <div style={styles.header}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <div style={styles.iconBox}>
            <Sparkles size={18} />
          </div>
          <h1 style={styles.heading}>AI Navigator</h1>
        </div>
        {messages.length > 0 && (
          <button style={styles.clearButton} onClick={handleClearHistory}>
                        <Trash2 size={14} style={{ marginRight: "5px" }} />
            Clear history
          </button>
        )}
      </div>
      <p style={styles.subheading}>
        Ask about your diagnosis, treatments, biomarkers, or find support resources.
      </p>

      {noticeOk === false && (
        <div style={styles.noticeCard} role="region" aria-labelledby="ai-notice-title">
          <h2 id="ai-notice-title" style={styles.noticeTitle}>Before you ask</h2>
          <p style={styles.noticeText}>
            The AI Navigator uses an AI service (Anthropic's Claude) to answer. To give useful
            answers, it sends your questions and details from your profile, such as your
            diagnosis, stage, ZIP code, insurance, treatments and biomarkers, to that service.
            We don't use your information to train AI models.
          </p>
          <p style={styles.noticeText}>
            Your conversation is saved to your private HopeAtlas session so it's here next time.
            You can clear it anytime. AI can be wrong, so check anything important with your
            care team.
          </p>
          <p style={styles.noticeText}>
            By continuing, you agree to this use of your information, as described in our{" "}
            <a
              href="/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
              style={styles.noticeLink}
            >
              Privacy Policy
            </a>
            .
          </p>
          <button type="button" style={styles.noticeButton} onClick={acceptNotice}>
            I understand, continue
          </button>
        </div>
      )}

      {noticeOk && messages.length === 0 && (
        <div style={styles.examples}>
          {EXAMPLE_PROMPTS.map((p) => (
            <button key={p} style={styles.exampleChip} onClick={() => handleAsk(p)}>
              {p}
            </button>
          ))}
        </div>
      )}

      <div style={styles.messages}>
        {messages.map((m, i) => (
          <div
            key={i}
            style={{
              ...styles.bubble,
              ...(m.role === "user" ? styles.userBubble : styles.assistantBubble),
            }}
          >
            {m.text && <p style={styles.bubbleText}>{m.text}</p>}

            {m.matches && (
              <MatchResults data={m.matches} />
            )}
          </div>
        ))}

        {(asking || matchLoading) && (
          <div style={{ ...styles.bubble, ...styles.assistantBubble }}>
            <div style={styles.loadingRow}>
              <Loader2 size={14} className="spin" style={{ marginRight: "6px" }} />
              Thinking…
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {noticeOk && (
        <div style={styles.inputRow}>
          <input
            style={styles.input}
            aria-label="Ask the AI Navigator a question"
            placeholder="Ask anything about your care..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAsk(input);
            }}
          />
          <button
            style={styles.sendButton}
            onClick={() => handleAsk(input)}
            disabled={asking}
            aria-label="Send question"
          >
            <Send size={16} />
          </button>
        </div>
      )}

      <p style={styles.disclaimer}>
        This is general educational information, not medical advice. Talk to your
        care team about your specific situation.
      </p>
    </div>
  );
}

function MatchResults({ data }) {
  const sections = [
    { key: "grants", label: "Grants" },
    { key: "nonprofits", label: "Nonprofits" },
    { key: "support_groups", label: "Support groups" },
    { key: "transportation", label: "Transportation help" },
    { key: "lodging", label: "Lodging assistance" },
  ];

  const anyResults = sections.some((s) => data[s.key] && data[s.key].length > 0);

  if (!anyResults) {
    return <p style={styles.bubbleText}>No specific matches found right now — try being more specific about your location or needs.</p>;
  }

  return (
    <div>
      {sections.map((s) =>
        data[s.key] && data[s.key].length > 0 ? (
          <div key={s.key} style={{ marginBottom: "10px" }}>
            <div style={styles.matchLabel}>{s.label}</div>
            {data[s.key].map((item, i) => (
              <a
                key={i}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                style={styles.matchItem}
              >
                <div style={styles.matchName}>{item.name}</div>
                <div style={styles.matchDesc}>{item.desc}</div>
              </a>
            ))}
          </div>
        ) : null
      )}
    </div>
  );
}

export default function AINavigatorPage() {
  return (
    <Suspense fallback={<div style={styles.page}>Loading...</div>}>
      <AINavigatorInner />
    </Suspense>
  );
}
const styles = {
  page: {
    minHeight: "100vh",
    background: skyGradient,
    backgroundAttachment: "fixed",
    padding: "20px 16px",
    paddingBottom: "150px", // room for the sticky input plus the tab bar
    maxWidth: "600px",
    margin: "0 auto",
    display: "flex",
    flexDirection: "column",
    fontFamily: fonts.body,
    color: theme.navy,
    boxSizing: "border-box",
  },
  header: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "6px", gap: "10px" },
  iconBox: {
    width: "40px",
    height: "40px",
    borderRadius: "13px",
    background: theme.navy,
    color: theme.gold,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  clearButton: {
    display: "flex",
    alignItems: "center",
    fontSize: "12px",
    fontWeight: 600,
    color: theme.navy,
    background: "#FFFFFF",
    border: `1px solid ${theme.mountain}`,
    borderRadius: "999px",
    padding: "8px 12px",
    cursor: "pointer",
    fontFamily: "inherit",
  },
  heading: {
    fontFamily: fonts.heading,
    fontSize: "28px",
    fontWeight: 600,
    color: theme.navy,
    margin: 0,
  },
  subheading: { fontSize: "14px", color: theme.muted, marginBottom: "18px", lineHeight: 1.5 },
  examples: { display: "flex", flexDirection: "column", gap: "10px", marginBottom: "20px" },
  exampleChip: {
    textAlign: "left",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "16px",
    padding: "14px 16px",
    fontSize: "14px",
    color: theme.navy,
    fontWeight: 600,
    cursor: "pointer",
    fontFamily: "inherit",
  },
  messages: { flex: 1, display: "flex", flexDirection: "column", gap: "10px" },
  bubble: { borderRadius: "18px", padding: "12px 14px", maxWidth: "90%" },
  userBubble: {
    background: theme.navy,
    color: "#FFFFFF",
    alignSelf: "flex-end",
    borderBottomRightRadius: "6px",
  },
  assistantBubble: {
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    alignSelf: "flex-start",
    borderBottomLeftRadius: "6px",
  },
  bubbleText: { fontSize: "14px", lineHeight: 1.6, margin: 0, whiteSpace: "pre-wrap" },
  loadingRow: { display: "flex", alignItems: "center", fontSize: "14px", color: theme.muted },
  inputRow: {
    display: "flex",
    gap: "8px",
    marginTop: "16px",
    position: "sticky",
    bottom: "84px", // sits above the tab bar
    padding: "8px",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "18px",
  },
  input: {
    flex: 1,
    minHeight: "44px",
    padding: "10px 12px",
    borderRadius: "12px",
    border: "none",
    outline: "none",
    fontSize: "16px", // 16px stops iOS from zooming on focus
    fontFamily: "inherit",
    color: theme.navy,
    background: "transparent",
  },
  sendButton: {
    background: theme.navy,
    color: theme.gold,
    border: "none",
    borderRadius: "12px",
    width: "44px",
    height: "44px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    cursor: "pointer",
    flexShrink: 0,
  },
  noticeCard: {
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "18px 16px",
    marginBottom: "20px",
  },
  noticeTitle: {
    fontFamily: fonts.heading,
    fontSize: "22px",
    fontWeight: 600,
    color: theme.navy,
    margin: "0 0 10px",
  },
  noticeText: { fontSize: "14px", lineHeight: 1.6, color: theme.navy, margin: "0 0 10px" },
  noticeLink: { color: theme.slate, fontWeight: 600, textDecoration: "underline" },
  noticeButton: {
    width: "100%",
    minHeight: "48px",
    marginTop: "6px",
    padding: "10px",
    borderRadius: "14px",
    border: "none",
    background: theme.navy,
    color: "#FFFFFF",
    fontSize: "16px",
    fontWeight: 600,
    fontFamily: "inherit",
    cursor: "pointer",
  },
  disclaimer: { fontSize: "12px", color: theme.muted, marginTop: "12px", lineHeight: 1.5 },
  matchLabel: {
    fontSize: "12px",
    fontWeight: 700,
    color: theme.slate,
    marginBottom: "6px",
    textTransform: "uppercase",
    letterSpacing: "0.06em",
  },
  matchItem: {
    display: "block",
    background: theme.paleBlue,
    border: `1px solid ${theme.mountain}`,
    borderRadius: "12px",
    padding: "10px 12px",
    marginBottom: "6px",
    textDecoration: "none",
  },
  matchName: { fontSize: "14px", fontWeight: 600, color: theme.navy, textDecoration: "underline" },
  matchDesc: { fontSize: "13px", color: theme.muted, marginTop: "2px", lineHeight: 1.45 },
};
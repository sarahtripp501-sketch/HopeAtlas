"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  ChevronLeft,
  Search,
  FlaskConical,
  HandCoins,
  CalendarDays,
  MessageCircle,
  Users,
  User,
  Compass,
  Lock,
  Check,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { getOrCreateSessionId, saveProfile } from "../lib/supabase";
import { CANCER_TYPES, typeMatchesQuery } from "../lib/cancerTypesList";
import { theme, skyGradient, fonts } from "../lib/theme";

// Same key the old Welcome popup used, so anyone who already dismissed it
// won't see this either.
const DISMISS_KEY = "hopeatlas_welcome_dismissed";

const ROLES = [
  { key: "patient", label: "Myself", sub: "I am the patient", Icon: User },
  { key: "caregiver", label: "Someone else", sub: "I am the caregiver", Icon: Users },
];

// Shortcuts for the most common types. These must match CANCER_TYPES exactly.
const COMMON_TYPES = [
  "Breast cancer",
  "Lung cancer - Non-small cell",
  "Colorectal cancer",
  "Prostate cancer",
  "Brain tumor - Glioblastoma",
  "Lymphoma - Non-Hodgkin",
  "Melanoma",
  "Pancreatic cancer",
  "Ovarian cancer",
  "Multiple myeloma",
];

const NEEDS = [
  {
    key: "trials",
    label: "Find clinical trials",
    sub: "See trials that fit your situation",
    href: "/clinical-trials",
    Icon: FlaskConical,
  },
  {
    key: "financial",
    label: "Find financial help",
    sub: "Grants, assistance and support programs",
    href: "/financial-assistance",
    Icon: HandCoins,
  },
  {
    key: "care",
    label: "Track medications and appointments",
    sub: "A simple checklist for each day",
    href: "/my-care",
    Icon: CalendarDays,
  },
  {
    key: "ask",
    label: "Ask a question",
    sub: "Plain-language answers from the AI Navigator",
    href: "/ai-navigator",
    Icon: MessageCircle,
  },
  {
    key: "family",
    label: "Keep family in the loop",
    sub: "Share updates with your Care Circle",
    href: "/care-circle",
    Icon: Users,
  },
];

export default function QuickStart() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [role, setRole] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const headingRef = useRef(null);

  function markDone() {
    try {
      localStorage.setItem(DISMISS_KEY, "true");
    } catch (e) {}
  }

  function close() {
    markDone();
    setOpen(false);
  }

  // Show only to people who haven't been through (or skipped) it before.
  useEffect(function () {
    try {
      if (!localStorage.getItem(DISMISS_KEY)) setOpen(true);
    } catch (e) {}
  }, []);

  // Move focus to the heading on each step so screen readers announce it.
  useEffect(
    function () {
      if (open && headingRef.current) headingRef.current.focus();
    },
    [open, step]
  );

  // Escape closes it, and the page behind doesn't scroll while it's open.
  useEffect(
    function () {
      if (!open) return undefined;
      function onKey(e) {
        if (e.key === "Escape") close();
      }
      window.addEventListener("keydown", onKey);
      const previousOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return function () {
        window.removeEventListener("keydown", onKey);
        document.body.style.overflow = previousOverflow;
      };
    },
    [open]
  );

  if (!open) return null;

  const trimmed = query.trim();
  const results = trimmed
    ? CANCER_TYPES.filter((t) => typeMatchesQuery(t, trimmed)).slice(0, 8)
    : [];

  function goNext() {
    // Step 1 needs a choice before moving on.
    if (step === 0 && !role) return;
    setStep(step + 1);
  }

  function pickDiagnosis(value) {
    setDiagnosis(value);
    setQuery("");
    setStep(2);
  }

  async function finish(need) {
    if (saving) return;
    setSaving(true);

    // Save what they told us as a partial profile. If this fails (for
    // example, no connection) we still take them where they asked to go.
    let id = null;
    try {
      id = await getOrCreateSessionId();
      if (diagnosis) await saveProfile(id, { diagnosis });
    } catch (e) {}

    // Role is saved separately so a problem with it can never block the
    // diagnosis above. Needs a `user_role` column on the profiles table.
    try {
      if (id && (role === "patient" || role === "caregiver")) {
        await saveProfile(id, { user_role: role });
      }
    } catch (e) {}

    markDone();
    setOpen(false);
    setSaving(false);
    router.push(need.href);
  }

  const headings = [
    "Who are you here for?",
    "What type of cancer?",
    "What would help most right now?",
  ];
  const subs = [
    "Choose one to personalize your experience.",
    "Pick the closest match. You can change it anytime.",
    "Choose one to start. Everything else is a tap away later.",
  ];

  return (
    <div style={styles.overlay}>
      <div
        style={styles.sheet}
        role="dialog"
        aria-modal="true"
        aria-labelledby="quickstart-title"
      >
        <div style={styles.topRow}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-pin.png" alt="HopeAtlas" height={44} style={styles.mark} />
          <button
            type="button"
            style={styles.iconButton}
            onClick={close}
            aria-label="Close and skip"
          >
            <X size={22} />
          </button>
        </div>

        <div style={styles.bars} aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              style={{ ...styles.bar, background: i <= step ? theme.navy : "#FFFFFF" }}
            />
          ))}
        </div>
        <span style={styles.srOnly}>Step {step + 1} of 3</span>

        {step > 0 && (
          <button
            type="button"
            style={styles.backButton}
            onClick={() => setStep(step - 1)}
          >
            <ChevronLeft size={20} />
            Back
          </button>
        )}

        <h2 id="quickstart-title" ref={headingRef} tabIndex={-1} style={styles.heading}>
          {headings[step]}
        </h2>
        <p style={styles.sub}>{subs[step]}</p>

        {/* Step 1: who is this for */}
        {step === 0 && (
          <div role="radiogroup" aria-labelledby="quickstart-title" style={styles.roleArea}>
            <div style={styles.cardRow}>
              {ROLES.map((r) => {
                const on = role === r.key;
                return (
                  <button
                    key={r.key}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    style={{
                      ...styles.roleCard,
                      background: on ? theme.navy : "#FFFFFF",
                      color: on ? "#FFFFFF" : theme.navy,
                      borderColor: on ? theme.navy : "#FFFFFF",
                    }}
                    onClick={() => setRole(r.key)}
                  >
                    <span
                      style={{
                        ...styles.radioDot,
                        background: on ? theme.gold : "transparent",
                        borderColor: on ? theme.gold : theme.navy,
                      }}
                      aria-hidden="true"
                    >
                      {on && <Check size={16} color={theme.navy} strokeWidth={3} />}
                    </span>
                    <r.Icon
                      size={56}
                      strokeWidth={1.6}
                      color={on ? theme.gold : theme.navy}
                      aria-hidden="true"
                    />
                    <span style={styles.roleText}>
                      <span style={styles.roleLabel}>{r.label}</span>
                      <span style={{ ...styles.roleSub, color: on ? theme.track : theme.muted }}>
                        {r.sub}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              role="radio"
              aria-checked={role === "exploring"}
              style={{
                ...styles.exploreRow,
                background: role === "exploring" ? theme.navy : "#FFFFFF",
                color: role === "exploring" ? "#FFFFFF" : theme.navy,
                borderColor: role === "exploring" ? theme.navy : "#FFFFFF",
              }}
              onClick={() => setRole("exploring")}
            >
              <Compass
                size={34}
                strokeWidth={1.6}
                color={role === "exploring" ? theme.gold : theme.navy}
                aria-hidden="true"
              />
              <span style={styles.roleText}>
                <span style={styles.exploreLabel}>Just exploring</span>
                <span
                  style={{
                    ...styles.roleSub,
                    color: role === "exploring" ? theme.track : theme.muted,
                  }}
                >
                  I'm here to look around
                </span>
              </span>
              <span
                style={{
                  ...styles.radioDot,
                  position: "static",
                  flexShrink: 0,
                  background: role === "exploring" ? theme.gold : "transparent",
                  borderColor: role === "exploring" ? theme.gold : theme.navy,
                }}
                aria-hidden="true"
              >
                {role === "exploring" && (
                  <Check size={16} color={theme.navy} strokeWidth={3} />
                )}
              </span>
            </button>
          </div>
        )}

        {/* Step 2: cancer type */}
        {step === 1 && (
          <div style={styles.stepArea}>
            <label style={styles.searchWrap}>
              <span style={styles.srOnly}>Search cancer types</span>
              <Search size={18} color={theme.muted} style={styles.searchIcon} />
              <input
                style={styles.searchInput}
                placeholder="Search, e.g. Breast or GBM"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
              />
            </label>

            {trimmed ? (
              <div style={styles.resultList}>
                {results.map((t) => (
                  <button
                    key={t}
                    type="button"
                    style={styles.resultItem}
                    onClick={() => pickDiagnosis(t)}
                  >
                    {t}
                  </button>
                ))}
                {results.length === 0 && (
                  <button
                    type="button"
                    style={styles.resultItem}
                    onClick={() => pickDiagnosis(trimmed)}
                  >
                    Use "{trimmed}" as typed
                  </button>
                )}
              </div>
            ) : (
              <>
                <div style={styles.chipLabel}>Common types</div>
                <div style={styles.chipRow}>
                  {COMMON_TYPES.map((t) => (
                    <button
                      key={t}
                      type="button"
                      style={styles.chip}
                      onClick={() => pickDiagnosis(t)}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </>
            )}

            <button type="button" style={styles.linkButton} onClick={() => pickDiagnosis("")}>
              I'm not sure yet
            </button>
          </div>
        )}

        {/* Step 3: what they need first */}
        {step === 2 && (
          <div style={{ ...styles.optionList, ...styles.stepArea }}>
            {NEEDS.map((n) => (
              <button
                key={n.key}
                type="button"
                style={styles.option}
                onClick={() => finish(n)}
                disabled={saving}
              >
                <span style={styles.optionIcon} aria-hidden="true">
                  <n.Icon size={20} />
                </span>
                <span style={styles.optionText}>
                  <span style={styles.optionLabel}>{n.label}</span>
                  <span style={styles.optionSub}>{n.sub}</span>
                </span>
                {saving && <Loader2 size={18} className="spin" style={{ color: theme.navy }} />}
              </button>
            ))}
          </div>
        )}

        <div style={styles.footer}>
          <p style={styles.privacy}>
            <Lock size={14} aria-hidden="true" />
            Your answers are never shown publicly.
          </p>

          {step === 0 && (
            <p style={styles.consent}>
              By continuing, you agree to our{" "}
              <a href="/privacy-policy" target="_blank" rel="noopener noreferrer" style={styles.consentLink}>
                Privacy Policy
              </a>{" "}
              and{" "}
              <a href="/terms" target="_blank" rel="noopener noreferrer" style={styles.consentLink}>
                Terms
              </a>
              , and to your answers being saved to your private HopeAtlas session. Some details, like
              your diagnosis, are sent to an AI service to match trials and answer your questions.
            </p>
          )}

          {step === 0 && (
            <button
              type="button"
              style={{ ...styles.continueButton, opacity: role ? 1 : 0.5 }}
              onClick={goNext}
              aria-disabled={!role}
            >
              Continue
              <ArrowRight size={22} aria-hidden="true" />
            </button>
          )}

          <button type="button" style={styles.skip} onClick={close}>
            Skip for now
          </button>
        </div>
      </div>
    </div>
  );
}

const styles = {
  overlay: {
    position: "fixed",
    inset: 0,
    zIndex: 100,
    background: skyGradient,
    overflowY: "auto",
    WebkitOverflowScrolling: "touch",
    paddingTop: "env(safe-area-inset-top)",
    paddingBottom: "env(safe-area-inset-bottom)",
  },
  sheet: {
    maxWidth: "480px",
    margin: "0 auto",
    padding: "8px 20px 20px",
    fontFamily: fonts.body,
    color: theme.navy,
    boxSizing: "border-box",
    // Fill the screen so the buttons sit at the bottom instead of leaving a
    // big empty gap under the content.
    minHeight: "calc(100dvh - env(safe-area-inset-top) - env(safe-area-inset-bottom))",
    display: "flex",
    flexDirection: "column",
  },
  topRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "10px",
  },
  mark: {
    display: "block",
    height: "44px",
    width: "auto",
    // The logo file has a white background. Multiplying it with the page colour
    // makes the white disappear, so the pin sits cleanly on the gradient.
    mixBlendMode: "multiply",
  },
  iconButton: {
    width: "44px",
    height: "44px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "none",
    border: "none",
    cursor: "pointer",
    color: theme.navy,
    borderRadius: "12px",
  },
  bars: { display: "flex", gap: "8px", marginBottom: "6px" },
  bar: { flex: 1, height: "5px", borderRadius: "3px", display: "block" },
  backButton: {
    display: "inline-flex",
    alignItems: "center",
    gap: "2px",
    alignSelf: "flex-start",
    minHeight: "44px",
    padding: "8px 8px 8px 0",
    background: "none",
    border: "none",
    color: theme.slate,
    fontFamily: "inherit",
    fontSize: "15px",
    fontWeight: 600,
    cursor: "pointer",
  },
  heading: {
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "34px",
    lineHeight: 1.15,
    margin: "20px 0 10px",
    color: theme.navy,
    outline: "none",
  },
  sub: { fontSize: "16px", color: theme.muted, lineHeight: 1.5, margin: "0 0 24px" },
  stepArea: { flex: 1 },
  roleArea: { flex: 1, display: "flex", flexDirection: "column", gap: "12px" },
  cardRow: { display: "flex", gap: "12px" },
  roleCard: {
    position: "relative",
    flex: 1,
    minHeight: "210px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
    alignItems: "flex-start",
    padding: "16px 14px 16px",
    textAlign: "left",
    border: "2px solid #FFFFFF",
    borderRadius: "20px",
    cursor: "pointer",
    fontFamily: "inherit",
    boxSizing: "border-box",
    boxShadow: "0 2px 10px rgba(28, 43, 72, 0.08)",
  },
  radioDot: {
    position: "absolute",
    top: "12px",
    right: "12px",
    width: "26px",
    height: "26px",
    borderRadius: "50%",
    border: "2px solid",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxSizing: "border-box",
  },
  roleText: { display: "flex", flexDirection: "column", gap: "2px", minWidth: 0 },
  roleLabel: {
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "24px",
    lineHeight: 1.1,
  },
  roleSub: { fontSize: "14px", lineHeight: 1.4 },
  exploreRow: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
    width: "100%",
    minHeight: "76px",
    padding: "12px 16px",
    textAlign: "left",
    border: "2px solid #FFFFFF",
    borderRadius: "20px",
    cursor: "pointer",
    fontFamily: "inherit",
    boxSizing: "border-box",
    boxShadow: "0 2px 10px rgba(28, 43, 72, 0.08)",
  },
  exploreLabel: {
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "20px",
    lineHeight: 1.15,
  },
  footer: { marginTop: "auto", paddingTop: "24px" },
  consent: {
    fontSize: "13px",
    color: theme.muted,
    lineHeight: 1.55,
    textAlign: "center",
    margin: "0 0 14px",
  },
  consentLink: { color: theme.slate, fontWeight: 600, textDecoration: "underline" },
  continueButton: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    minHeight: "56px",
    padding: "14px 22px",
    background: theme.navy,
    color: "#FFFFFF",
    border: "none",
    borderRadius: "16px",
    fontFamily: "inherit",
    fontSize: "18px",
    fontWeight: 600,
    cursor: "pointer",
    boxSizing: "border-box",
  },
  optionList: { display: "flex", flexDirection: "column", gap: "10px" },
  option: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    width: "100%",
    minHeight: "60px",
    padding: "12px 14px",
    textAlign: "left",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "16px",
    cursor: "pointer",
    fontFamily: "inherit",
    color: theme.navy,
    boxSizing: "border-box",
  },
  optionIcon: {
    width: "40px",
    height: "40px",
    borderRadius: "12px",
    background: theme.navy,
    color: theme.gold,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  optionText: { display: "flex", flexDirection: "column", gap: "2px", flex: 1, minWidth: 0 },
  optionLabel: { fontSize: "16px", fontWeight: 600, color: theme.navy },
  optionSub: { fontSize: "13px", color: theme.muted, lineHeight: 1.4 },
  searchWrap: { position: "relative", display: "block", marginBottom: "14px" },
  searchIcon: {
    position: "absolute",
    left: "14px",
    top: "50%",
    transform: "translateY(-50%)",
    pointerEvents: "none",
  },
  searchInput: {
    fontFamily: "inherit",
    fontSize: "16px", // 16px stops iOS from zooming in on focus
    minHeight: "48px",
    width: "100%",
    boxSizing: "border-box",
    padding: "10px 12px 10px 42px",
    borderRadius: "14px",
    border: `1.5px solid ${theme.navy}`,
    background: "#FFFFFF",
    color: theme.navy,
  },
  srOnly: {
    position: "absolute",
    width: "1px",
    height: "1px",
    overflow: "hidden",
    clip: "rect(0 0 0 0)",
    whiteSpace: "nowrap",
  },
  chipLabel: {
    fontSize: "12px",
    fontWeight: 600,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: theme.slate,
    marginBottom: "8px",
  },
  chipRow: { display: "flex", flexWrap: "wrap", gap: "8px" },
  chip: {
    minHeight: "44px",
    padding: "10px 14px",
    borderRadius: "22px",
    border: `1.5px solid ${theme.navy}`,
    background: "#FFFFFF",
    color: theme.navy,
    fontFamily: "inherit",
    fontSize: "14px",
    fontWeight: 600,
    cursor: "pointer",
  },
  resultList: {
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "14px",
    overflow: "hidden",
  },
  resultItem: {
    display: "block",
    width: "100%",
    minHeight: "48px",
    padding: "12px 14px",
    textAlign: "left",
    background: "#FFFFFF",
    border: "none",
    borderBottom: `1px solid ${theme.track}`,
    color: theme.navy,
    fontFamily: "inherit",
    fontSize: "15px",
    cursor: "pointer",
  },
  linkButton: {
    display: "block",
    margin: "14px auto 0",
    minHeight: "44px",
    padding: "10px 12px",
    background: "none",
    border: "none",
    color: theme.slate,
    fontFamily: "inherit",
    fontSize: "14px",
    fontWeight: 600,
    textDecoration: "underline",
    cursor: "pointer",
  },
  skip: {
    display: "block",
    margin: "8px auto 0",
    minHeight: "44px",
    padding: "10px 16px",
    background: "none",
    border: "none",
    color: theme.navy,
    fontFamily: "inherit",
    fontSize: "16px",
    fontWeight: 600,
    cursor: "pointer",
  },
  privacy: {
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "6px",
    fontSize: "13px",
    color: theme.muted,
    lineHeight: 1.5,
    textAlign: "center",
    margin: "0 0 14px",
  },
};
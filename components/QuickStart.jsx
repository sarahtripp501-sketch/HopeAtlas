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
  Loader2,
} from "lucide-react";
import { getOrCreateSessionId, saveProfile } from "../lib/supabase";
import { CANCER_TYPES, typeMatchesQuery } from "../lib/cancerTypesList";
import { theme, skyGradient, fonts } from "../lib/theme";

// Same key the old Welcome popup used, so anyone who already dismissed it
// won't see this either.
const DISMISS_KEY = "hopeatlas_welcome_dismissed";

const ROLES = [
  { key: "patient", label: "I'm the patient", sub: "I'm navigating my own diagnosis" },
  { key: "caregiver", label: "I'm a caregiver", sub: "I'm supporting someone I care about" },
  { key: "exploring", label: "I'm just exploring", sub: "I want to look around first" },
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

  function pickRole(key) {
    setRole(key);
    setStep(1);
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
    "Welcome to HopeAtlas",
    "What type of cancer?",
    "What would help most right now?",
  ];
  const subs = [
    "Three quick questions, then we'll take you straight to something useful.",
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
          {step > 0 ? (
            <button
              type="button"
              style={styles.iconButton}
              onClick={() => setStep(step - 1)}
              aria-label="Back"
            >
              <ChevronLeft size={22} />
            </button>
          ) : (
            <span style={styles.iconSpacer} />
          )}
          <div style={styles.dots} aria-hidden="true">
            {[0, 1, 2].map((i) => (
              <span
                key={i}
                style={{
                  ...styles.dot,
                  background: i <= step ? theme.navy : theme.track,
                }}
              />
            ))}
          </div>
          <button
            type="button"
            style={styles.iconButton}
            onClick={close}
            aria-label="Close and skip"
          >
            <X size={20} />
          </button>
        </div>

        {step === 0 && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src="/logo-pin.png" alt="" height={55} style={styles.mark} />
        )}

        <div style={styles.eyebrow}>Step {step + 1} of 3</div>
        <h2 id="quickstart-title" ref={headingRef} tabIndex={-1} style={styles.heading}>
          {headings[step]}
        </h2>
        <p style={styles.sub}>{subs[step]}</p>

        {/* Step 1: patient or caregiver */}
        {step === 0 && (
          <div style={styles.optionList}>
            {ROLES.map((r) => (
              <button
                key={r.key}
                type="button"
                style={styles.option}
                onClick={() => pickRole(r.key)}
              >
                <span style={styles.optionText}>
                  <span style={styles.optionLabel}>{r.label}</span>
                  <span style={styles.optionSub}>{r.sub}</span>
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Step 2: cancer type */}
        {step === 1 && (
          <div>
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
          <div style={styles.optionList}>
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

        <button type="button" style={styles.skip} onClick={close}>
          Skip for now
        </button>

        <p style={styles.privacy}>
          Your answers are only used to tailor what you see, and they are never shown
          publicly. You can add more details later, whenever it's useful.
        </p>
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
    padding: "12px 20px 32px",
    fontFamily: fonts.body,
    color: theme.navy,
    boxSizing: "border-box",
  },
  topRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "8px",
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
  iconSpacer: { width: "44px", height: "44px", display: "block" },
  dots: { display: "flex", gap: "8px", alignItems: "center" },
  dot: { width: "28px", height: "6px", borderRadius: "3px", display: "block" },
  mark: {
    display: "block",
    margin: "4px auto 12px",
    height: "55px",
    width: "auto",
    // The logo file has a white background. Multiplying it with the page colour
    // makes the white disappear, so the pin sits cleanly on the gradient.
    mixBlendMode: "multiply",
  },
  eyebrow: {
    fontSize: "12px",
    fontWeight: 600,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: theme.slate,
    marginTop: "8px",
  },
  heading: {
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "28px",
    lineHeight: 1.2,
    margin: "6px 0 8px",
    color: theme.navy,
    outline: "none",
  },
  sub: { fontSize: "15px", color: theme.muted, lineHeight: 1.55, margin: "0 0 20px" },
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
    margin: "20px auto 0",
    minHeight: "44px",
    padding: "10px 16px",
    background: "none",
    border: "none",
    color: theme.muted,
    fontFamily: "inherit",
    fontSize: "14px",
    fontWeight: 600,
    textDecoration: "underline",
    cursor: "pointer",
  },
  privacy: {
    fontSize: "12px",
    color: theme.muted,
    lineHeight: 1.6,
    textAlign: "center",
    margin: "4px 0 0",
  },
};
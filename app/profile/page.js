"use client";

import { useState, useEffect } from "react";
import { User, Loader2 } from "lucide-react";
import { supabase, getOrCreateSessionId, getProfile, saveProfile } from "../../lib/supabase";
import { CANCER_TYPES, typeMatchesQuery } from "../../lib/cancerTypesList";
import { theme, skyGradient, fonts } from "../../lib/theme";

// Every field the form can save, with how it should behave on a phone.
const FIELDS = {
  name: { label: "Name", placeholder: "e.g. Sarah", autoComplete: "name" },
  age: { label: "Age", placeholder: "e.g. 45", inputMode: "numeric" },
  diagnosis: { label: "Diagnosis" },
  stage: { label: "Stage", placeholder: "e.g. Stage II" },
  grade: { label: "Grade", placeholder: "e.g. Grade 2" },
  biomarkers: { label: "Biomarkers", placeholder: "e.g. HER2-positive, ER-positive" },
  genetic_variants: { label: "Genetic Variants", placeholder: "e.g. BRCA1" },
  current_treatment: { label: "Current Treatment" },
  past_treatment: { label: "Past Treatment" },
  zip_code: {
    label: "ZIP Code",
    placeholder: "e.g. 90210",
    inputMode: "numeric",
    autoComplete: "postal-code",
  },
  insurance: {
    label: "Insurance",
    placeholder: "e.g. Private, Medicare, Medicaid, Uninsured",
  },
  income: { label: "Annual Income", placeholder: "e.g. Annual household income range" },
  email: {
    label: "Email",
    placeholder: "e.g. sarah@email.com",
    type: "email",
    inputMode: "email",
    autoComplete: "email",
  },
  phone: {
    label: "Phone Number",
    placeholder: "e.g. +13105551234",
    type: "tel",
    inputMode: "tel",
    autoComplete: "tel",
  },
};

// The form is grouped so a first-time visitor isn't faced with a wall of
// fields, and so contact details sit next to the reason we ask for them.
const SECTIONS = [
  { title: "About you", keys: ["name", "age"] },
  {
    title: "Your diagnosis",
    keys: ["diagnosis", "stage", "grade", "biomarkers", "genetic_variants"],
  },
  { title: "Treatment", keys: ["current_treatment", "past_treatment"] },
  {
    title: "Location and costs (optional)",
    note: "Used to find nearby trials and the grants and assistance you may qualify for.",
    keys: ["zip_code", "insurance", "income"],
  },
  {
    title: "Reminders and contact (optional)",
    note: "Only needed if you want reminders or updates by email or text. You can skip this.",
    keys: ["email", "phone"],
  },
];

const ALL_KEYS = Object.keys(FIELDS);

// Split what the person typed ("HER2-positive, ER-positive") into separate items.
function splitMarkers(text) {
  return String(text || "")
    .split(/[,;\n]+/)
    .map((s) => s.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 20);
}

// Copy the Biomarkers and Genetic Variants typed on the profile into the
// Biomarkers & Genetic Testing list, so they show up there (and in Trials,
// the Care Summary and AI Navigator). Anything already in the list is skipped,
// and nothing is ever removed from it.
async function syncMarkersToList(sessionId, form) {
  try {
    const wanted = [
      ...splitMarkers(form.biomarkers).map((name) => ({
        name,
        notes: "Added from your profile",
      })),
      ...splitMarkers(form.genetic_variants).map((name) => ({
        name,
        notes: "Genetic variant, added from your profile",
      })),
    ];
    if (wanted.length === 0) return;

    const { data, error } = await supabase
      .from("biomarkers")
      .select("name")
      .eq("session_id", sessionId);
    if (error) throw error;

    const have = new Set((data || []).map((b) => String(b.name || "").trim().toLowerCase()));
    const rows = [];
    wanted.forEach((w) => {
      const key = w.name.toLowerCase();
      if (have.has(key)) return;
      have.add(key);
      rows.push({
        session_id: sessionId,
        name: w.name,
        status: "Status not specified",
        notes: w.notes,
      });
    });
    if (rows.length === 0) return;

    const { error: insertError } = await supabase.from("biomarkers").insert(rows);
    if (insertError) throw insertError;
  } catch (err) {
    // The profile itself already saved, so don't show an error for this.
    console.error("Couldn't copy biomarkers to the list:", err);
  }
}

function DiagnosisField({ value, onChange }) {
  const [query, setQuery] = useState(value || "");
  const [open, setOpen] = useState(false);
  const [customMode, setCustomMode] = useState(!!value && !CANCER_TYPES.includes(value));

  useEffect(() => {
    setQuery(value || "");
    setCustomMode(!!value && !CANCER_TYPES.includes(value));
  }, [value]);

  const filtered = CANCER_TYPES.filter((t) => typeMatchesQuery(t, query));

  function selectType(type) {
    if (type === "__other__") {
      setCustomMode(true);
      setQuery("");
      onChange("");
    } else {
      setCustomMode(false);
      setQuery(type);
      onChange(type);
    }
    setOpen(false);
  }

  if (customMode) {
    return (
      <div>
        <input
          style={styles.input}
          placeholder="Enter your diagnosis"
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
        <button
          type="button"
          style={styles.backToListButton}
          onClick={() => {
            setCustomMode(false);
            setQuery("");
            onChange("");
          }}
        >
          ← Choose from list instead
        </button>
      </div>
    );
  }

  return (
    <div style={{ position: "relative" }}>
      <input
        style={styles.input}
        placeholder="Search, e.g. Breast or GBM"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
      />
      {open && (
        <div style={styles.dropdown}>
          {filtered.length === 0 && (
            <div style={styles.dropdownEmpty}>No matches — try "Other" below</div>
          )}
          {filtered.slice(0, 40).map((type) => (
            <div key={type} style={styles.dropdownItem} onMouseDown={() => selectType(type)}>
              {type}
            </div>
          ))}
          <div
            style={{ ...styles.dropdownItem, ...styles.dropdownItemOther }}
            onMouseDown={() => selectType("__other__")}
          >
            Other (not listed)
          </div>
        </div>
      )}
    </div>
  );
}

export default function ProfilePage() {
  const [sessionId, setSessionId] = useState(null);
  const [form, setForm] = useState({});
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState({ state: "idle", message: "" });

  useEffect(() => {
    (async () => {
      const id = await getOrCreateSessionId();
      setSessionId(id);
      getProfile(id)
        .then(function (existing) {
          if (existing) setForm(existing);
        })
        .catch(function () {})
        .finally(function () {
          setLoading(false);
        });
    })();
  }, []);

  function setField(key, value) {
    setForm(function (prev) {
      return Object.assign({}, prev, { [key]: value });
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus({ state: "loading", message: "" });
    try {
      const toSave = {};
      ALL_KEYS.forEach(function (key) {
        toSave[key] = form[key] || "";
      });
      await saveProfile(sessionId, toSave);
      await syncMarkersToList(sessionId, toSave);
      setStatus({ state: "success", message: "Profile saved." });
    } catch (err) {
      setStatus({ state: "error", message: "Couldn't save right now. Try again." });
    }
  }

  function renderField(key) {
    const f = FIELDS[key];

    if (key === "diagnosis") {
      return (
        <label key={key} style={styles.label}>
          {f.label}
          <DiagnosisField value={form.diagnosis || ""} onChange={(v) => setField("diagnosis", v)} />
        </label>
      );
    }

    if (key === "current_treatment" || key === "past_treatment") {
      const val = form[key] || "";
      return (
        <label key={key} style={styles.label}>
          {f.label}
          <div style={styles.readonlySummary}>
            {val ? val : <span style={styles.readonlyEmpty}>Nothing added yet</span>}
          </div>
          <a href="/treatments" style={styles.manageLink}>
            Manage in Treatments →
          </a>
        </label>
      );
    }

    return (
      <div key={key}>
        <label style={styles.label}>
          {f.label}
          <input
            type={f.type || "text"}
            inputMode={f.inputMode}
            autoComplete={f.autoComplete}
            autoCapitalize={f.type === "email" ? "none" : undefined}
            value={form[key] || ""}
            onChange={function (e) {
              setField(key, e.target.value);
            }}
            placeholder={f.placeholder}
            style={styles.input}
          />
        </label>

        {/* The text-message terms sit right under the phone field, where the
            number is collected, so they are always visible. */}
        {key === "phone" && (
          <p style={styles.consentText}>
            By adding your number, you agree that HopeAtlas may send you text messages,
            such as appointment reminders, Care Circle alerts and account updates, once you
            turn on text notifications in Alerts. Message frequency varies. Message and data
            rates may apply. Reply STOP to cancel or HELP for help. See our{" "}
            <a href="/privacy-policy" style={styles.consentLink}>
              Privacy Policy
            </a>{" "}
            and{" "}
            <a href="/terms" style={styles.consentLink}>
              Terms
            </a>
            .
          </p>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingWrap}>
          <Loader2 size={22} className="spin" style={{ color: theme.navy }} />
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.wrap}>
        <div style={styles.header}>
          <div style={styles.iconBox}>
            <User size={20} />
          </div>
          <div>
            <span style={styles.eyebrow}>Your details</span>
            <h1 style={styles.title}>My Profile</h1>
            <p style={styles.sub}>
              Everything here is optional. Your details are saved securely to your private
              HopeAtlas account and are never shown publicly. We use them to match you with
              trials, grants and support. To do that, details such as your diagnosis, stage
              and age are sent to our AI service.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={styles.form}>
          {SECTIONS.map(function (section, i) {
            return (
              <div key={section.title} style={i === 0 ? styles.section : styles.sectionDivided}>
                <h2 style={styles.sectionTitle}>{section.title}</h2>
                {section.note && <p style={styles.sectionNote}>{section.note}</p>}
                <div style={styles.fieldStack}>{section.keys.map(renderField)}</div>
              </div>
            );
          })}

          <button type="submit" disabled={status.state === "loading"} style={styles.button}>
            {status.state === "loading" ? "Saving…" : "Save profile"}
          </button>

          {status.state === "success" && (
            <div style={styles.successBlock}>
              <p style={styles.success}>{status.message}</p>
              <p style={styles.successPrompt}>Where would you like to go next?</p>
              <div style={styles.successButtonRow}>
                <a href="/clinical-trials" style={styles.successButton}>
                  See possible trial matches
                </a>
                <a href="/financial-assistance" style={styles.successButton}>
                  Find support & financial help
                </a>
                <a href="/discover" style={styles.successButtonSecondary}>
                  Review my journey
                </a>
              </div>
            </div>
          )}
          {status.state === "error" && <p style={styles.error}>{status.message}</p>}
        </form>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: skyGradient,
    backgroundAttachment: "fixed",
  },
  loadingWrap: { display: "flex", justifyContent: "center", padding: "60px 0" },
  wrap: {
    maxWidth: "560px",
    margin: "0 auto",
    padding: "24px 16px 120px", // clears the fixed tab bar
    fontFamily: fonts.body,
    color: theme.navy,
  },
  header: { display: "flex", gap: "14px", marginBottom: "20px", alignItems: "flex-start" },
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
  eyebrow: {
    fontFamily: fonts.body,
    fontSize: "12px",
    fontWeight: 600,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: theme.slate,
    display: "block",
  },
  title: {
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "28px",
    margin: "2px 0 0",
    color: theme.navy,
  },
  sub: { fontSize: "13.5px", color: theme.muted, marginTop: "6px", lineHeight: 1.55 },
  form: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "18px",
  },
  section: {},
  sectionDivided: {
    borderTop: `1px solid ${theme.track}`,
    paddingTop: "18px",
  },
  sectionTitle: {
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "18px",
    margin: "0 0 4px",
    color: theme.navy,
  },
  sectionNote: {
    fontSize: "13px",
    color: theme.muted,
    lineHeight: 1.5,
    margin: "0 0 12px",
  },
  fieldStack: {
    display: "flex",
    flexDirection: "column",
    gap: "16px",
    marginTop: "12px",
  },
  label: {
    display: "flex",
    flexDirection: "column",
    gap: "6px",
    fontSize: "13px",
    fontWeight: 600,
    color: theme.navy,
  },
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
  consentText: {
    fontSize: "12px",
    color: theme.muted,
    lineHeight: 1.6,
    margin: "8px 0 0",
  },
  consentLink: {
    color: theme.slate,
    fontWeight: 600,
    textDecoration: "underline",
  },
  readonlySummary: {
    padding: "11px 12px",
    borderRadius: "12px",
    border: `1px solid ${theme.track}`,
    background: theme.paleBlue,
    color: theme.navy,
    fontSize: "14px",
    fontWeight: 400,
  },
  readonlyEmpty: { color: theme.muted, fontWeight: 400 },
  manageLink: {
    fontSize: "13px",
    color: theme.slate,
    fontWeight: 600,
    textDecoration: "underline",
    marginTop: "2px",
  },
  dropdown: {
    position: "absolute",
    top: "calc(100% + 4px)",
    left: 0,
    right: 0,
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "12px",
    maxHeight: "240px",
    overflowY: "auto",
    zIndex: 10,
    boxShadow: "0 8px 20px rgba(28,43,72,0.15)",
  },
  dropdownItem: {
    padding: "12px",
    fontSize: "14px",
    color: theme.navy,
    cursor: "pointer",
    borderBottom: `1px solid ${theme.track}`,
  },
  dropdownItemOther: { color: theme.slate, fontWeight: 600, borderBottom: "none" },
  dropdownEmpty: { padding: "12px", fontSize: "13px", color: theme.muted },
  backToListButton: {
    background: "none",
    border: "none",
    color: theme.slate,
    fontSize: "13px",
    fontWeight: 600,
    textDecoration: "underline",
    cursor: "pointer",
    padding: "10px 0 0",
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
    marginTop: "6px",
  },
  success: { fontSize: "14px", fontWeight: 600, color: "#1F6F5C", margin: 0 },
  error: { fontSize: "13px", color: "#A32D2D", margin: 0 },
  successBlock: {
    marginTop: "4px",
    padding: "16px",
    borderRadius: "16px",
    background: theme.paleBlue,
    border: `1px solid ${theme.mountain}`,
  },
  successPrompt: { fontSize: "13px", color: theme.muted, margin: "6px 0 12px" },
  successButtonRow: { display: "flex", flexDirection: "column", gap: "8px" },
  successButton: {
    display: "block",
    textAlign: "center",
    padding: "13px",
    borderRadius: "12px",
    background: theme.navy,
    color: "#FFFFFF",
    fontWeight: 600,
    fontSize: "14px",
    textDecoration: "none",
  },
  successButtonSecondary: {
    display: "block",
    textAlign: "center",
    padding: "12px",
    borderRadius: "12px",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    color: theme.navy,
    fontWeight: 600,
    fontSize: "14px",
    textDecoration: "none",
  },
};
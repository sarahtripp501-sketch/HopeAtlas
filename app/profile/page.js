"use client";

import { useState, useEffect } from "react";
import { User, Loader2 } from "lucide-react";
import { getOrCreateSessionId, getProfile, saveProfile } from "../../lib/supabase";
import { DIAGNOSIS_ALIASES } from "../../lib/diagnosisAliases";
import { theme, skyGradient, fonts } from "../../lib/theme";

const FIELDS = [
  { key: "name", label: "Name", placeholder: "e.g. Sarah" },
  { key: "email", label: "Email", placeholder: "e.g. sarah@email.com" },
  { key: "phone", label: "Phone Number", placeholder: "e.g. +13105551234" },
  { key: "diagnosis", label: "Diagnosis", placeholder: "e.g. Breast cancer" },
  { key: "stage", label: "Stage", placeholder: "e.g. Stage II" },
  { key: "grade", label: "Grade", placeholder: "e.g. Grade 2" },
  { key: "biomarkers", label: "Biomarkers", placeholder: "e.g. HER2-positive, ER-positive" },
  { key: "genetic_variants", label: "Genetic Variants", placeholder: "e.g. BRCA1" },
  { key: "age", label: "Age", placeholder: "e.g. 45" },
  { key: "insurance", label: "Insurance", placeholder: "e.g. Private, Medicare, Medicaid, Uninsured" },
  { key: "income", label: "Annual Income", placeholder: "e.g. Annual household income range" },
  { key: "zip_code", label: "ZIP Code", placeholder: "e.g. 90210" },
  { key: "current_treatment", label: "Current Treatment", placeholder: "e.g. Chemotherapy" },
  { key: "past_treatment", label: "Past Treatment", placeholder: "e.g. Surgery, radiation" },
];

// Based on the NCI's list of cancer types. Not exhaustive of every rare subtype,
// which is why "Other" always stays available as a free-text fallback below.
const CANCER_TYPES = [
  "Adrenal cortical carcinoma",
  "Anal cancer",
  "Appendix cancer",
  "Bile duct cancer (cholangiocarcinoma)",
  "Bladder cancer",
  "Bone cancer",
  "Brain tumor - Glioblastoma",
  "Brain tumor - Meningioma",
  "Brain tumor - Medulloblastoma",
  "Breast cancer",
  "Carcinoma of unknown primary",
  "Cervical cancer",
  "Chordoma",
  "Colorectal cancer",
  "Endometrial (uterine) cancer",
  "Esophageal cancer",
  "Ewing sarcoma",
  "Gallbladder cancer",
  "Gastric (stomach) cancer",
  "Gastrointestinal stromal tumor (GIST)",
  "Head and neck cancer",
  "Kidney (renal cell) cancer",
  "Laryngeal cancer",
  "Leukemia - Acute lymphoblastic (ALL)",
  "Leukemia - Acute myeloid (AML)",
  "Leukemia - Chronic lymphocytic (CLL)",
  "Leukemia - Chronic myeloid (CML)",
  "Liver cancer",
  "Lung cancer - Non-small cell",
  "Lung cancer - Small cell",
  "Lymphoma - Hodgkin",
  "Lymphoma - Non-Hodgkin",
  "Melanoma",
  "Mesothelioma",
  "Multiple myeloma",
  "Myelodysplastic syndrome (MDS)",
  "Myeloproliferative neoplasm",
  "Neuroblastoma",
  "Neuroendocrine tumor",
  "Oral cancer",
  "Ovarian cancer",
  "Pancreatic cancer",
  "Penile cancer",
  "Prostate cancer",
  "Retinoblastoma",
  "Rhabdomyosarcoma",
  "Sarcoma - Osteosarcoma",
  "Sarcoma - Soft tissue",
  "Skin cancer - Basal cell carcinoma",
  "Skin cancer - Squamous cell carcinoma",
  "Testicular cancer",
  "Thymoma",
  "Thyroid cancer",
  "Uterine sarcoma",
  "Vaginal cancer",
  "Vulvar cancer",
  "Wilms tumor (nephroblastoma)",
].sort();

function DiagnosisField({ value, onChange }) {
  const [query, setQuery] = useState(value || "");
  const [open, setOpen] = useState(false);
  const [customMode, setCustomMode] = useState(!!value && !CANCER_TYPES.includes(value));

  useEffect(() => {
    setQuery(value || "");
    setCustomMode(!!value && !CANCER_TYPES.includes(value));
  }, [value]);

  const q = query.trim().toLowerCase();

  function typeMatchesQuery(typeName) {
    if (!q) return true;
    if (typeName.toLowerCase().includes(q)) return true;

    for (const alias in DIAGNOSIS_ALIASES) {
      if (!(alias.includes(q) || q.includes(alias))) continue;
      const replacements = DIAGNOSIS_ALIASES[alias];
      if (replacements.some((r) => typeName.toLowerCase().includes(r))) return true;
    }
    return false;
  }

  const filtered = CANCER_TYPES.filter(typeMatchesQuery);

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
      FIELDS.forEach(function (f) {
        toSave[f.key] = form[f.key] || "";
      });
      await saveProfile(sessionId, toSave);
      setStatus({ state: "success", message: "Profile saved." });
    } catch (err) {
      setStatus({ state: "error", message: "Couldn't save right now. Try again." });
    }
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
              This information stays on this device for now and is never shown publicly. It'll be
              used later to match you with relevant grants, trials, and support automatically.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={styles.form}>
          {FIELDS.map(function (f) {
            if (f.key === "diagnosis") {
              return (
                <label key={f.key} style={styles.label}>
                  {f.label}
                  <DiagnosisField
                    value={form.diagnosis || ""}
                    onChange={(v) => setField("diagnosis", v)}
                  />
                </label>
              );
            }

            if (f.key === "current_treatment" || f.key === "past_treatment") {
              const val = form[f.key] || "";
              return (
                <label key={f.key} style={styles.label}>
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
              <label key={f.key} style={styles.label}>
                {f.label}
                <input
                  value={form[f.key] || ""}
                  onChange={function (e) {
                    setField(f.key, e.target.value);
                  }}
                  placeholder={f.placeholder}
                  style={styles.input}
                />
              </label>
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
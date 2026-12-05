"use client";

import { useState, useEffect } from "react";
import { HandCoins, Users, FlaskConical, Car, Building2, Pill, HeartHandshake, Loader2, CheckCircle2, Heart, ChevronDown, Square, CheckSquare } from "lucide-react";
import { getOrCreateSessionId, getProfile, getCustomOrgs, getOrgVerifications, getSavedOrgs, saveOrg, unsaveOrg, supabase } from "../../lib/supabase";
import { ORGS } from "../../lib/orgData";
import OrgDirectory from "../../components/OrgDirectory";
import { theme, skyGradient, fonts } from "../../lib/theme";

const CATEGORIES = [
  { key: "grants", label: "Financial aid", icon: HandCoins },
  { key: "medication_assistance", label: "Medication assistance", icon: Pill },
  { key: "transportation", label: "Transportation", icon: Car },
  { key: "lodging", label: "Lodging", icon: Building2 },
  { key: "nonprofits", label: "Organizations", icon: HeartHandshake },
  { key: "clinical_trials", label: "Clinical trials", icon: FlaskConical },
  { key: "support_groups", label: "Support groups", icon: Users },
];

// When saving an AI-found item that has no real category tags of its own,
// this assigns a reasonable cats value based on which section it's shown
// under — so a saved item still correctly shows up on pages like Financial
// Assistance, which filters saved orgs by cats.
const RESOURCE_TO_CAT = {
  grants: "financial",
  medication_assistance: "financial",
  transportation: "practical",
  lodging: "practical",
  nonprofits: "support",
  clinical_trials: "research",
  support_groups: "support",
};

// Application Tracker uses its own simpler type vocabulary
// (Clinical Trial / Grant / Financial Assistance / Other) — this bridges
// Resources' category keys into that, so tracked items land in a sensible
// bucket without needing to touch Application Tracker's own code at all.
const RESOURCE_TO_APP_TYPE = {
  clinical_trials: "Clinical Trial",
  grants: "Financial Assistance",
  medication_assistance: "Financial Assistance",
};

// Bridges the two different category systems: curated orgs are tagged with
// broad categories (support/financial/research/info/practical/caregiver),
// while the AI-matched results use the 7 specific keys above. This mapping
// isn't perfectly 1-to-1 — e.g. medication-specific funds are tagged
// "financial" same as general grants, so they land under Financial aid
// rather than a dedicated bucket — but it's a reasonable bridge without
// re-tagging every curated org individually.
const CURATED_CAT_MAP = {
  financial: ["grants"],
  practical: ["transportation", "lodging"],
  support: ["support_groups", "nonprofits"],
  research: ["clinical_trials", "nonprofits"],
  info: ["nonprofits"],
  caregiver: ["support_groups"],
};

export default function ResourcesPage() {
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [curatedByCategory, setCuratedByCategory] = useState({});
  const [saved, setSaved] = useState([]);
  const [sessionId, setSessionId] = useState(null);
  const [directoryOpen, setDirectoryOpen] = useState(false);
  const [tracked, setTracked] = useState([]);

  useEffect(() => {
    findResources();
    loadCurated();
    (async () => {
      const id = await getOrCreateSessionId();
      setSessionId(id);
      getSavedOrgs(id).then(setSaved).catch(() => setSaved([]));
      supabase
        .from("applications")
        .select("id, name, url, type")
        .eq("session_id", id)
        .then(({ data }) => setTracked(data || []))
        .catch(() => setTracked([]));
    })();
  }, []);

  function isSaved(item) {
    return saved.some((s) => s.url === item.url);
  }

  function isTracked(item) {
    return tracked.some((t) => t.url === item.url);
  }

  async function toggleTrack(item, catKey) {
    if (!sessionId) return;
    const existing = tracked.find((t) => t.url === item.url);
    if (existing) {
      setTracked((prev) => prev.filter((t) => t.url !== item.url));
      await supabase.from("applications").delete().eq("id", existing.id).eq("session_id", sessionId);
    } else {
      const appType = RESOURCE_TO_APP_TYPE[catKey] || "Other";
      const { data, error } = await supabase
        .from("applications")
        .insert({
          session_id: sessionId,
          name: item.name,
          url: item.url,
          type: appType,
          status: "Not started",
          notes: "",
          checklist: [],
        })
        .select("id, name, url, type")
        .single();
      if (!error && data) {
        setTracked((prev) => [...prev, data]);
      }
    }
  }

  async function toggleSave(item, catKey) {
    if (!sessionId) return;
    if (isSaved(item)) {
      setSaved((prev) => prev.filter((s) => s.url !== item.url));
      unsaveOrg(sessionId, item.url).catch(() => {});
    } else {
      const cats = item.cats && item.cats.length > 0 ? item.cats : [RESOURCE_TO_CAT[catKey]].filter(Boolean);
      const toSave = { name: item.name, url: item.url, cats };
      setSaved((prev) => [...prev, toSave]);
      saveOrg(sessionId, toSave).catch(() => {});
    }
  }

  async function loadCurated() {
    try {
      const sessionId = await getOrCreateSessionId();
      const profile = await getProfile(sessionId).catch(() => null);
      const diagnosis = (profile?.diagnosis || "").toLowerCase();

      const [customOrgs, verifications] = await Promise.all([
        getCustomOrgs().catch(() => []),
        getOrgVerifications().catch(() => ({})),
      ]);

      const allCurated = [
        ...ORGS.map(([name, url, desc, cats, types]) => ({ name, url, desc, cats, types })),
        ...customOrgs,
      ];

      // Only include curated orgs that actually apply to this person —
      // either universal ("All") or a loose match against their diagnosis.
      const relevant = allCurated.filter((o) => {
        if ((o.types || []).includes("All")) return true;
        if (!diagnosis) return false;
        return (o.types || []).some(
          (t) => diagnosis.includes(t.toLowerCase()) || t.toLowerCase().includes(diagnosis)
        );
      });

      const byCategory = {};
      CATEGORIES.forEach((c) => (byCategory[c.key] = []));

      relevant.forEach((org) => {
        const resourceCats = new Set();
        (org.cats || []).forEach((cat) => {
          (CURATED_CAT_MAP[cat] || []).forEach((rc) => resourceCats.add(rc));
        });
        resourceCats.forEach((rc) => {
          if (!byCategory[rc].some((existing) => existing.url === org.url)) {
            byCategory[rc].push({
              name: org.name,
              url: org.url,
              desc: org.desc,
              verified: !!verifications[org.url],
              cats: org.cats || [],
            });
          }
        });
      });

      setCuratedByCategory(byCategory);
    } catch (err) {
      console.error(err);
    }
  }

  async function findResources() {
    setLoading(true);
    try {
      const sessionId = await getOrCreateSessionId();
      const profile = await getProfile(sessionId).catch(() => null);

      const res = await fetch("/api/personalized-match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          cancerType: profile?.diagnosis || "",
          stage: profile?.stage || "",
          age: profile?.age || "",
          insurance: profile?.insurance || "",
          zip: profile?.zip_code || "",
          financialNeed: true,
          transportNeed: true,
        }),
      });
      const data = await res.json();
      setResults(data);
    } catch (err) {
      console.error(err);
    }
    setLoading(false);
    setSearched(true);
  }

  function mergedItemsFor(catKey) {
    const curated = curatedByCategory[catKey] || [];
    const curatedUrls = new Set(curated.map((c) => c.url));

    const seenAiUrls = new Set();
    const aiItems = [];
    (results?.[catKey] || []).forEach((item) => {
      // Skip anything already in the curated list for this category, and
      // skip duplicates the AI's own response may contain within itself.
      if (curatedUrls.has(item.url) || seenAiUrls.has(item.url)) return;
      seenAiUrls.add(item.url);
      aiItems.push({ ...item, verified: false });
    });

    return [...curated, ...aiItems];
  }

  const anyResults = CATEGORIES.some((cat) => mergedItemsFor(cat.key).length > 0);

  return (
    <div style={styles.page}>
      <div style={styles.wrap}>
        <h1 style={styles.heading}>Resources</h1>
        <p style={styles.subheading}>
          Financial aid, transportation, lodging, organizations, clinical trials,
          medication assistance, and support groups : matched to your profile given.
        </p>

        <div style={styles.infoBox}>
          <p style={{ marginTop: 0, marginBottom: 0 }}>
                        <b style={{ color: theme.navy }}>✓ Verified</b> results are established nonprofits we've
            personally checked. Unmarked results come from our live AI search (good leads, not
            a vetted list). Always confirm details directly with each group, this isn't medical
            or financial advice.
          </p>
        </div>

        <div style={styles.trackInfoBox}>
                   <Square size={14} color={theme.slate} style={{ marginRight: "8px", flexShrink: 0, marginTop: "2px" }} />
          <span>
            Tap the checkbox on anything you're applying to : it'll show up automatically on
            Home and in your <a href="/application-tracker" style={styles.prefsLinkInline}>Application Tracker</a>, where you can update its progress.
          </span>
        </div>

        <div style={styles.trackInfoBox}>
                <Heart size={14} color="#9A3B5B" style={{ marginRight: "8px", flexShrink: 0, marginTop: "2px" }} />
          <span>
            Tap the heart on anything you're interested in : it'll show up automatically on your{" "}
            <a href="/saved" style={styles.prefsLinkInline}>Saved</a> page, found under More.
          </span>
        </div>

        {loading && (
          <div style={styles.loadingRow}>
            <Loader2 size={16} className="spin" style={{ marginRight: "8px" }} />
            Finding resources for your situation…
          </div>
        )}

        {!loading && searched && (
          <div style={styles.results}>
            {CATEGORIES.map((cat) => {
              const items = mergedItemsFor(cat.key);
              if (items.length === 0) return null;
              const Icon = cat.icon;
              return (
                <div key={cat.key} style={styles.section}>
                  <div style={styles.sectionHeader}>
                                       <Icon size={18} color={theme.slate} style={{ marginRight: "8px" }} />
                    <span style={styles.sectionLabel}>{cat.label}</span>
                  </div>
                  <div style={styles.list}>
                    {items.map((item, i) => (
                      <div key={item.url || i} style={styles.card}>
                        <div style={styles.cardTop}>
                          <a href={item.url} target="_blank" rel="noopener noreferrer" style={styles.cardNameLink}>
                            {item.name}
                          </a>
                          <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                            {item.verified && (
                              <span style={styles.verifiedTag}>
                                <CheckCircle2 size={11} style={{ marginRight: "3px" }} />
                                Verified
                              </span>
                            )}
                            <button
                              onClick={() => toggleTrack(item, cat.key)}
                              style={styles.saveButton}
                              title={isTracked(item) ? "Remove from Application Tracker" : "Track in Application Tracker"}
                            >
                                                          {isTracked(item) ? (
                                <CheckSquare size={22} color={theme.slate} />
                              ) : (
                                <Square size={22} color={theme.muted} />
                              )}
                            </button>
                            <button
                              onClick={() => toggleSave(item, cat.key)}
                              style={styles.saveButton}
                              title={isSaved(item) ? "Saved" : "Save"}
                            >
                                                           <Heart size={20} fill={isSaved(item) ? "#9A3B5B" : "none"} color="#9A3B5B" />
                            </button>
                          </div>
                        </div>
                        <div style={styles.cardDesc}>{item.desc}</div>
                        {isTracked(item) && (
                          <div style={styles.trackedNote}>
                            ✓ Tracked — update its progress in{" "}
                            <a href="/application-tracker" style={styles.prefsLinkInline}>Application Tracker</a>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            {!anyResults && (
              <p style={styles.empty}>
                No specific matches found yet. Set up your profile with your diagnosis
                and location for better results.
              </p>
            )}
          </div>
        )}

        <div style={styles.divider} />

        <button
          onClick={() => setDirectoryOpen((o) => !o)}
          style={styles.directoryToggle}
        >
          <span>
            Looking beyond your own profile, or exploring for someone else? Browse the full
            directory manually.
          </span>
          <ChevronDown
            size={16}
            style={{
              flexShrink: 0,
              marginLeft: "10px",
              transform: directoryOpen ? "rotate(180deg)" : "none",
              transition: "transform 0.2s ease",
            }}
          />
        </button>

        {directoryOpen && (
          <div style={{ marginTop: "16px" }}>
            <OrgDirectory />
          </div>
        )}

        <p style={styles.suggestLine}>
          Know an organization that's missing? <a href="/suggest" style={styles.link}>Suggest it here.</a>
        </p>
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
  wrap: {
    maxWidth: "700px",
    margin: "0 auto",
    padding: "20px 16px 120px", // clears the fixed tab bar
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
    margin: "0 0 8px",
  },
  subheading: { fontSize: "14px", color: theme.muted, marginBottom: "18px", lineHeight: 1.55 },
  infoBox: {
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "16px",
    padding: "14px 16px",
    fontSize: "13px",
    color: theme.muted,
    lineHeight: 1.6,
    marginBottom: "14px",
  },
  trackInfoBox: {
    display: "flex",
    alignItems: "flex-start",
    background: theme.paleBlue,
    border: `1px solid ${theme.mountain}`,
    borderRadius: "14px",
    padding: "10px 12px",
    fontSize: "13px",
    color: theme.navy,
    lineHeight: 1.5,
    marginBottom: "14px",
  },
  trackedNote: { fontSize: "12.5px", color: theme.slate, fontWeight: 600, marginTop: "6px" },
  prefsLinkInline: { color: theme.slate, fontWeight: 600, textDecoration: "underline" },
  divider: { borderTop: `1px solid ${theme.mountain}`, opacity: 0.5, margin: "32px 0 18px" },
  loadingRow: {
    display: "flex",
    alignItems: "center",
    fontSize: "14px",
    color: theme.muted,
    marginTop: "10px",
  },
  results: { display: "flex", flexDirection: "column", gap: "24px" },
  section: {},
  sectionHeader: { display: "flex", alignItems: "center", marginBottom: "10px" },
  sectionLabel: {
    fontFamily: fonts.body,
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: theme.slate,
  },
  list: { display: "flex", flexDirection: "column", gap: "10px" },
  card: {
    display: "block",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "16px",
    padding: "12px 14px",
  },
  cardTop: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" },
  cardNameLink: {
    fontFamily: fonts.heading,
    fontSize: "16px",
    fontWeight: 600,
    color: theme.navy,
    textDecoration: "underline",
  },
  saveButton: {
    background: "none",
    border: "none",
    cursor: "pointer",
    width: "40px",
    height: "40px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  verifiedTag: {
    display: "flex",
    alignItems: "center",
    fontSize: "12px",
    fontWeight: 700,
    color: theme.navy,
    background: theme.goldSoft,
    padding: "3px 9px",
    borderRadius: "999px",
    flexShrink: 0,
  },
  cardDesc: { fontSize: "13px", color: theme.muted, marginTop: "4px", lineHeight: 1.5 },
  empty: { fontSize: "14px", color: theme.muted, textAlign: "center", marginTop: "20px" },
  directoryToggle: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    width: "100%",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "16px",
    padding: "14px 16px",
    fontSize: "13px",
    color: theme.navy,
    textAlign: "left",
    cursor: "pointer",
    lineHeight: 1.5,
    fontFamily: "inherit",
  },
  suggestLine: { fontSize: "13.5px", color: theme.muted, marginTop: "24px" },
  link: { color: theme.slate, fontWeight: 600, textDecoration: "underline" },
};
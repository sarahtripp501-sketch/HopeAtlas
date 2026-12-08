"use client";

import { useState, useRef, useEffect } from "react";
import { Search, X, Check } from "lucide-react";
import { TYPE_GROUPS } from "../lib/cancerTypeGroups";
import { CANCER_TYPE_ALIASES } from "../lib/cancerTypeAliases";
import { theme } from "../lib/theme";

export default function CancerTypePicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const wrapperRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const q = query.trim().toLowerCase();

  // A type matches if its own name contains the query, OR if any alias that
  // points to it matches the query (in either direction, so partial words
  // and near-misses still work — e.g. "glioblasto" or "gbm" both hit).
  function typeMatchesQuery(typeName) {
    if (!q) return true;
    if (typeName.toLowerCase().includes(q)) return true;

    for (const alias in CANCER_TYPE_ALIASES) {
      if (CANCER_TYPE_ALIASES[alias] !== typeName) continue;
      if (alias.includes(q) || q.includes(alias)) return true;
    }
    return false;
  }

  const filteredGroups = TYPE_GROUPS.map((g) => ({
    ...g,
    types: g.types.filter((t) => typeMatchesQuery(t)),
  })).filter((g) => g.types.length > 0);

  const noResults = q.length > 0 && filteredGroups.length === 0;

  function selectType(t) {
    onChange(t);
    setOpen(false);
    setQuery("");
  }

  return (
    <div ref={wrapperRef} style={{ position: "relative" }}>
      <label style={styles.label}>Cancer type</label>
            <button type="button" style={styles.trigger} onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <span>{value}</span>
        <Search size={15} color={theme.slate} />
      </button>

      {open && (
        <div style={styles.dropdown}>
          <div style={styles.searchRow}>
            <Search size={15} color={theme.slate} />
            <input
              autoFocus
              style={styles.searchInput}
              placeholder="Search cancer types, or an abbreviation like GBM..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            {query && (
                            <button style={styles.clearButton} onClick={() => setQuery("")} aria-label="Clear search">
                <X size={14} />
              </button>
            )}
          </div>

          <div style={styles.optionsScroll}>
            {!noResults && (
              <button
                style={{
                  ...styles.option,
                  ...(value === "All / general" ? styles.optionActive : {}),
                }}
                onClick={() => selectType("All / general")}
              >
                {value === "All / general" && <Check size={14} style={{ marginRight: "6px" }} />}
                All / general
              </button>
            )}

            {filteredGroups.map((g) => (
              <div key={g.label}>
                <div style={styles.groupLabel}>{g.label}</div>
                {g.types.map((t) => (
                  <button
                    key={t}
                    style={{
                      ...styles.option,
                      ...(value === t ? styles.optionActive : {}),
                    }}
                    onClick={() => selectType(t)}
                  >
                    {value === t && <Check size={14} style={{ marginRight: "6px" }} />}
                    {t}
                  </button>
                ))}
              </div>
            ))}

            {noResults && (
              <div style={styles.noResultsBlock}>
                <p style={styles.noResults}>
                  We couldn't find an exact match for "{query}."
                </p>
                <p style={styles.noResultsSub}>
                  You can still browse everything under All / general — national resources
                  like financial aid, lodging, and transportation help apply regardless of
                  cancer type.
                </p>
                <button
                  style={styles.noResultsButton}
                  onClick={() => selectType("All / general")}
                >
                  Use All / general
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
const styles = {
  label: { fontSize: "12.5px", fontWeight: 600, color: theme.navy, display: "block", marginBottom: "5px" },
  trigger: {
    width: "100%",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    minHeight: "44px",
    padding: "10px 12px",
    borderRadius: "12px",
    border: `1px solid ${theme.mountain}`,
    background: "#FFFFFF",
    fontSize: "16px",
    fontFamily: "inherit",
    color: theme.navy,
    cursor: "pointer",
    textAlign: "left",
    boxSizing: "border-box",
  },
  dropdown: {
    position: "absolute",
    top: "calc(100% + 4px)",
    left: 0,
    right: 0,
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "16px",
    boxShadow: "0 10px 28px rgba(28,43,72,0.2)",
    zIndex: 40,
    maxHeight: "360px",
    display: "flex",
    flexDirection: "column",
  },
  searchRow: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    padding: "4px 8px 4px 12px",
    borderBottom: `1px solid ${theme.track}`,
  },
  searchInput: {
    flex: 1,
    minHeight: "44px",
    border: "none",
    outline: "none",
    fontSize: "16px", // 16px stops iOS from zooming on focus
    fontFamily: "inherit",
    color: theme.navy,
    background: "transparent",
  },
  clearButton: {
    background: "none",
    border: "none",
    cursor: "pointer",
    color: theme.navy,
    width: "44px",
    height: "44px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  optionsScroll: { overflowY: "auto", padding: "6px" },
  groupLabel: {
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: theme.slate,
    padding: "12px 10px 4px",
  },
  option: {
    display: "flex",
    alignItems: "center",
    width: "100%",
    minHeight: "44px",
    textAlign: "left",
    padding: "8px 10px",
    background: "none",
    border: "none",
    borderRadius: "10px",
    fontSize: "14.5px",
    fontFamily: "inherit",
    color: theme.navy,
    cursor: "pointer",
  },
  optionActive: { background: theme.goldSoft, fontWeight: 600 },
  noResultsBlock: { padding: "16px 14px", textAlign: "center" },
  noResults: { fontSize: "14px", color: theme.navy, fontWeight: 600, margin: "0 0 6px" },
  noResultsSub: { fontSize: "13.5px", color: theme.muted, lineHeight: 1.5, margin: "0 0 12px" },
  noResultsButton: {
    minHeight: "44px",
    padding: "8px 18px",
    borderRadius: "999px",
    border: "none",
    background: theme.navy,
    color: "#FFFFFF",
    fontSize: "13.5px",
    fontWeight: 600,
    fontFamily: "inherit",
    cursor: "pointer",
  },
};
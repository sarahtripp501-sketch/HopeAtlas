"use client";

import { usePathname } from "next/navigation";
import {
  Home,
  Stethoscope,
  FlaskConical,
  Heart,
  MoreHorizontal,
} from "lucide-react";
import { theme, fonts } from "../lib/theme";

// "match" lists every page that should light up this tab, so a sub-page
// like /timeline still highlights My Care instead of nothing.
const TABS = [
  {
    href: "/",
    label: "Home",
    icon: Home,
    match: ["/", "/alerts", "/ai-navigator"],
  },
  {
    href: "/my-care",
    label: "My Care",
    icon: Stethoscope,
    match: [
      "/my-care",
      "/discover",
      "/medications",
      "/appointments",
      "/timeline",
      "/symptoms",
      "/summary",
      "/application-tracker",
    ],
  },
  {
    href: "/clinical-trials",
    label: "Trials",
    fullLabel: "Clinical Trials",
    icon: FlaskConical,
    match: ["/clinical-trials"],
  },
  {
    href: "/care-circle",
    label: "Care Circle",
    icon: Heart,
    match: ["/care-circle"],
  },
  {
    href: "/more",
    label: "More",
    icon: MoreHorizontal,
    match: [
      "/more",
      "/resources",
      "/financial-assistance",
      "/saved",
      "/profile",
      "/preferences",
      "/privacy",
      "/connected-accounts",
      "/help-support",
      "/about",
      "/feedback",
      "/suggest",
      "/privacy-policy",
      "/terms",
    ],
  },
];

function isActive(pathname, match) {
  if (!pathname) return false;
  return match.some((m) =>
    m === "/" ? pathname === "/" : pathname === m || pathname.startsWith(m + "/")
  );
}

export default function BottomNav() {
  const pathname = usePathname();

  // A caregiver on a share link is a guest checking in on one person,
  // not someone who should see the whole app's navigation.
  if (pathname && pathname.startsWith("/family/")) {
    return null;
  }

  return (
    <nav aria-label="Main" style={styles.bar}>
      <div style={styles.inner}>
        {TABS.map((tab) => {
          const active = isActive(pathname, tab.match);
          const Icon = tab.icon;
          return (
            <a
              key={tab.href}
              href={tab.href}
              style={{ ...styles.tab, color: active ? theme.navy : theme.muted }}
              aria-current={active ? "page" : undefined}
              aria-label={tab.fullLabel || tab.label}
            >
              <Icon size={24} strokeWidth={active ? 2.2 : 1.8} />
              <span
                style={{
                  fontFamily: fonts.body,
                  fontSize: "12px",
                  fontWeight: active ? 600 : 500,
                  marginTop: "2px",
                  whiteSpace: "nowrap",
                }}
              >
                {tab.label}
              </span>
              <span
                style={{
                  ...styles.dot,
                  background: active ? theme.gold : "transparent",
                }}
              />
            </a>
          );
        })}
      </div>
    </nav>
  );
}

const styles = {
  bar: {
    position: "fixed",
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 20,
    background: "#FFFFFF",
    borderTop: `1.5px solid ${theme.navy}`,
    padding: "10px 0 max(10px, env(safe-area-inset-bottom))",
  },
  inner: {
    display: "flex",
    justifyContent: "space-around",
    alignItems: "flex-start",
    maxWidth: "600px",
    margin: "0 auto",
  },
  tab: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    textDecoration: "none",
    flex: 1,
    padding: "4px 0",
    minHeight: "44px",
  },
  dot: {
    width: "6px",
    height: "6px",
    borderRadius: "50%",
    marginTop: "3px",
  },
};
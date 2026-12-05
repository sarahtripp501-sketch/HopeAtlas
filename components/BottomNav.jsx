"use client";

import { usePathname } from "next/navigation";
import { Home, Compass, BookOpen, Heart, MoreHorizontal } from "lucide-react";
import { theme, fonts } from "../lib/theme";

const TABS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/discover", label: "My Journey", icon: Compass },
  { href: "/care-circle", label: "Care Circle", icon: Heart },
  { href: "/resources", label: "Resources", icon: BookOpen },
  { href: "/more", label: "More", icon: MoreHorizontal },
];

export default function BottomNav() {
  const pathname = usePathname();

  // A caregiver on a share link is a guest checking in on one person,
  // not someone who should see the whole app's navigation.
  if (pathname && pathname.startsWith("/family/")) {
    return null;
  }

  return (
    <nav aria-label="Main" style={styles.bar}>
      {TABS.map((tab) => {
        const active = pathname === tab.href;
        const Icon = tab.icon;
        return (
          <a
            key={tab.href}
            href={tab.href}
            style={{ ...styles.tab, color: active ? theme.navy : theme.muted }}
            aria-current={active ? "page" : undefined}
          >
            <Icon size={24} strokeWidth={active ? 2.2 : 1.8} />
            <span
              style={{
                fontFamily: fonts.body,
                fontSize: "12px",
                fontWeight: active ? 600 : 500,
                marginTop: "2px",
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
    display: "flex",
    justifyContent: "space-around",
    alignItems: "flex-start",
    background: "#FFFFFF",
    borderTop: `1.5px solid ${theme.navy}`,
    padding: "10px 0 max(10px, env(safe-area-inset-bottom))",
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
"use client";
import { usePathname } from "next/navigation";
import { User } from "lucide-react";
import { theme, fonts } from "../lib/theme";

export default function TopBar() {
  const pathname = usePathname();

  // Caregivers opening a share link shouldn't see the rest of the app's
  // navigation at all — they're a guest checking in on one person, not
  // someone who should stumble into Resources or Clinical Trials.
  if (pathname && pathname.startsWith("/family/")) {
    return null;
  }

  return (
    <div style={styles.bar}>
      <a href="/" style={styles.left} aria-label="HopeAtlas home">
        {/* eslint-disable-next-line @next/next/no-img-element */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo-pin.png"
          alt=""
          width={32}
          height={40}
          style={styles.mark}
        />
        <span style={styles.title}>
          Hope<span style={{ color: theme.slate }}>Atlas</span>
        </span>
      </a>

      <a href="/profile" style={styles.profileBtn} title="Profile" aria-label="Profile">
        <User size={18} />
      </a>
    </div>
  );
}

const styles = {
  bar: {
    position: "sticky",
    top: 0,
    zIndex: 20,
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "10px 18px",
    background: "#FFFFFF",
    borderBottom: `1.5px solid ${theme.navy}`,
  },
  left: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    textDecoration: "none",
    minHeight: "44px",
  },
  mark: {
    display: "block",
    flexShrink: 0,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: "19px",
    fontWeight: 600,
    color: theme.navy,
  },
  profileBtn: {
    width: "44px",
    height: "44px",
    borderRadius: "50%",
    background: theme.navy,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    color: theme.gold,
    cursor: "pointer",
    textDecoration: "none",
  },
};
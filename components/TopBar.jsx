"use client";
import Image from "next/image";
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
        <div style={styles.mark}>
          <Image
            src="/hopeatlas-logo.png"
            alt=""
            width={40}
            height={40}
            style={{ objectFit: "cover" }}
          />
        </div>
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
    width: "34px",
    height: "34px",
    borderRadius: "50%",
    overflow: "hidden",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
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
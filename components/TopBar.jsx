"use client";
import { usePathname } from "next/navigation";
import { User } from "lucide-react";
import { theme, fonts } from "../lib/theme";
import NotificationRouter from "./NotificationRouter";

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
      {/* Sends people to the right screen when they tap a phone reminder */}
      <NotificationRouter />
      <div style={styles.inner}>
        <a href="/" style={styles.left} aria-label="HopeAtlas home">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo-pin.png"
            alt=""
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
    </div>
  );
}

const styles = {
  bar: {
    position: "sticky",
    top: 0,
    zIndex: 20,
    background: "#FFFFFF",
    borderBottom: `1.5px solid ${theme.navy}`,
    // On iPhones the status bar (clock, notch) draws over the page because
    // the viewport uses viewportFit: "cover". This keeps the header below it.
    // It's 0 on desktop and in a normal browser, so nothing changes there.
    paddingTop: "env(safe-area-inset-top)",
  },
  inner: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    maxWidth: "600px",
    margin: "0 auto",
    padding: "10px 16px",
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
    // Fix the height and let the width follow the picture's own proportions,
    // so the pin is never squashed or stretched.
    height: "40px",
    width: "auto",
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
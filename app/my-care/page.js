"use client";

import {
  Compass,
  Pill,
  CalendarDays,
  Clock,
  Activity,
  FileText,
  ClipboardList,
  ChevronRight,
} from "lucide-react";
import { theme, skyGradient, fonts } from "../../lib/theme";

const ITEMS = [
  {
    href: "/discover",
    title: "My Journey",
    desc: "Your diagnosis, treatments and next steps in one place.",
    icon: Compass,
  },
  {
    href: "/medications",
    title: "Medications",
    desc: "Your active medications, doses and refills.",
    icon: Pill,
  },
  {
    href: "/appointments",
    title: "Appointments",
    desc: "Upcoming visits, with time and place.",
    icon: CalendarDays,
  },
  {
    href: "/timeline",
    title: "Timeline",
    desc: "Appointments, treatments and milestones in order.",
    icon: Clock,
  },
  {
    href: "/symptoms",
    title: "Symptoms",
    desc: "Log how you feel and spot patterns over time.",
    icon: Activity,
  },
  {
    href: "/summary",
    title: "Care Summary",
    desc: "A one-page summary to share with your care team.",
    icon: FileText,
  },
  {
    href: "/application-tracker",
    title: "Application Tracker",
    desc: "Keep track of trial and assistance applications.",
    icon: ClipboardList,
  },
];

export default function MyCarePage() {
  return (
    <div style={styles.page}>
      <h1 style={styles.heading}>My Care</h1>
      <p style={styles.sub}>Everything about your care, in one place.</p>

      <div style={styles.list}>
        {ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <a key={item.href} href={item.href} style={styles.card}>
              <div style={styles.iconBox}>
                <Icon size={22} color={theme.gold} />
              </div>
              <div style={styles.text}>
                <div style={styles.title}>{item.title}</div>
                <div style={styles.desc}>{item.desc}</div>
              </div>
              <ChevronRight size={20} color={theme.slate} aria-hidden="true" />
            </a>
          );
        })}
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: skyGradient,
    backgroundAttachment: "fixed",
    padding: "20px 16px",
    paddingBottom: "120px",
    maxWidth: "600px",
    margin: "0 auto",
    fontFamily: fonts.body,
    color: theme.navy,
  },
  heading: {
    fontFamily: fonts.heading,
    fontSize: "28px",
    fontWeight: 600,
    color: theme.navy,
    margin: "8px 0 4px",
  },
  sub: {
    fontSize: "16px",
    color: theme.muted,
    margin: "0 0 20px",
  },
  list: {
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },
  card: {
    display: "flex",
    alignItems: "center",
    gap: "14px",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "16px",
    padding: "14px 16px",
    minHeight: "72px",
    textDecoration: "none",
    color: theme.navy,
  },
  iconBox: {
    width: "44px",
    height: "44px",
    borderRadius: "12px",
    background: theme.navy,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  text: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: "18px",
    fontWeight: 600,
    color: theme.navy,
  },
  desc: {
    fontSize: "14px",
    color: theme.muted,
    marginTop: "2px",
    lineHeight: 1.4,
  },
};
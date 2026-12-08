import { Bell, Heart, Bot, Settings, Info, ChevronRight, ChevronDown, MessageSquare } from "lucide-react";
import { theme, skyGradient, fonts } from "../../lib/theme";
import { Bell, Heart, Bot, Settings, Info, ChevronRight, ChevronDown, MessageSquare, BookOpen, DollarSign } from "lucide-react";

// TODO: Cache Components adoption. Refactor this route so this opt-out can be removed.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components

function link(title, note) {
  const params = new URLSearchParams({ title });
  if (note) params.set("note", note);
  return "/coming-soon?" + params.toString();
}

const SECTIONS = [
  {
    label: "Find Support", icon: BookOpen,
    items: [
      { title: "Resources", href: "/resources" },
      { title: "Financial Assistance", href: "/financial-assistance" },
    ],
  },
  {
    label: "Alerts & Notifications", icon: Bell,
    items: [
      { title: "View Alerts", href: "/alerts" },
    ],
  },
  {
    label: "Saved", icon: Heart,
    items: [
      { title: "View Saved", href: "/saved" },
    ],
  },
  {
    label: "AI Assistant", icon: Bot,
    items: [
      {
        title: "AI Assistant",
        href: "/ai-navigator",
        note: "Ask about your diagnosis, explain pathology reports, compare treatments, find financial assistance, explain genetic mutations, or generate questions for your doctor.",
      },
    ],
  },
  {
    label: "Settings", icon: Settings,
    items: [
      { title: "My Profile", href: "/profile" },
      { title: "Preferences", href: "/preferences" },
      { title: "Privacy & Data", href: "/privacy" },
      { title: "Connected Health Accounts", href: "/connected-accounts" },
    ],
  },
  {
    label: "Help & Support", icon: Info,
    items: [
      { title: "Help & Support", href: "/help-support" },
    ],
  },
  {
    label: "About", icon: Info,
    items: [
           { title: "About the App", href: "/about" },
      { title: "How We Verify Resources", href: "/resource-verification" },
      { title: "Privacy Policy", href: "/privacy-policy" },
      { title: "Terms of Use", href: "/terms" },
    ],
  },
  {
    label: "Feedback", icon: MessageSquare,
    items: [
            { title: "Give Feedback", href: "/feedback" },
      { title: "Suggest a Resource", href: "/suggest" },
    ],
  },
];

export default function MorePage() {
  return (
    <div style={styles.page}>
      <div style={styles.wrap}>
        <span style={styles.eyebrow}>Settings & more</span>
        <h1 style={styles.title}>More</h1>

        {SECTIONS.map(function (section) {
          const Icon = section.icon;
          return (
            <details key={section.label} style={styles.section} open>
              <summary style={styles.summary}>
                <span style={styles.summaryLeft}>
                  <span style={styles.iconCircle}>
                    <Icon size={17} color={theme.navy} />
                  </span>
                  {section.label}
                </span>
                <ChevronDown size={16} color={theme.navy} />
              </summary>
              <div style={styles.sectionBody}>
                {section.items.map(function (item) {
                  const rowHref = item.href ? item.href : link(item.title, item.note);
                  return (
                    <a key={item.title} href={rowHref} style={styles.row}>
                      <span style={styles.rowTitle}>{item.title}</span>
                      <ChevronRight size={16} color={theme.navy} />
                    </a>
                  );
                })}
              </div>
            </details>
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
  },
  wrap: {
    maxWidth: "600px",
    margin: "0 auto",
    padding: "24px 16px 120px",
    fontFamily: fonts.body,
    color: theme.navy,
  },
  eyebrow: {
    fontSize: "12px",
    fontWeight: 600,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    color: theme.slate,
    display: "block",
    marginBottom: "4px",
  },
  title: {
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "30px",
    color: theme.navy,
    margin: "0 0 20px",
  },
  section: {
    marginBottom: "14px",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    overflow: "hidden",
  },
  summary: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "14px 16px",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "15px",
    listStyle: "none",
    color: theme.navy,
  },
  summaryLeft: { display: "flex", alignItems: "center", gap: "12px" },
  iconCircle: {
    width: "34px",
    height: "34px",
    borderRadius: "50%",
    background: theme.goldSoft,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  sectionBody: { borderTop: `1.5px solid ${theme.navy}` },
  row: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    padding: "14px 16px 14px 62px",
    textDecoration: "none",
    color: "inherit",
    borderTop: `1px solid ${theme.track}`,
    fontSize: "14.5px",
    fontWeight: 500,
    minHeight: "44px",
    boxSizing: "border-box",
  },
  rowTitle: {},
};
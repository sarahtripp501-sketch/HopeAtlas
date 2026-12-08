"use client";
import { theme, skyGradient, fonts } from "../../lib/theme";
export default function AboutPage() {
  return (
    <div style={styles.page}>
      <h1 style={styles.heading}>About Hope Atlas</h1>

      <div style={styles.section}>
        <div style={styles.sectionLabel}>Our mission</div>
        <p style={styles.text}>
          Hope Atlas exists to help people navigate a cancer diagnosis with less confusion and
          more clarity — bringing diagnosis tracking, treatment information, clinical trials,
          financial assistance, and support for loved ones into one place, so no one has to
          piece it all together alone.
        </p>
        <p style={{ ...styles.text, marginTop: "14px" }}>
          Hope Atlas exists because of my aunt. When she was diagnosed with stage 4
          glioblastoma, our tight-knit family's group chat became flooded with questions no one
          could answer — what a term in her latest scan meant, whether an update was good or
          bad news, what to do next. We were trying to piece together her care from scattered
          texts and half-remembered doctor visits, all while trying to be there for her. Hope
          Atlas exists so no other family has to navigate a diagnosis that way.
        </p>
      </div>

      <div style={styles.section}>
        <div style={styles.sectionLabel}>Not medical advice</div>
        <p style={styles.text}>
          Hope Atlas provides general educational information and organizational tools only. It
          does not provide medical advice, diagnosis, or treatment recommendations, and nothing
          in the app — including AI-generated explanations, clinical trial matches, or resource
          suggestions — should be treated as a substitute for guidance from a qualified
          healthcare provider. Always talk to your oncology team before making decisions about
          your diagnosis, treatment, or care.
        </p>
      </div>

      <div style={styles.section}>
        <div style={styles.sectionLabel}>Version</div>
        <p style={styles.text}>1.0.0</p>
      </div>

      <div style={styles.section}>
        <div style={styles.sectionLabel}>Release notes</div>
        <div style={styles.releaseCard}>
          <div style={styles.releaseVersion}>1.0.0</div>
          <p style={styles.releaseText}>Initial release.</p>
        </div>
      </div>

      <div style={styles.section}>
        <div style={styles.sectionLabel}>Open-source licenses</div>
        <p style={styles.textMuted}>
          A full list of open-source software used in this app will be added here.
        </p>
      </div>

      <div style={styles.section}>
        <div style={styles.sectionLabel}>Credits & partners</div>
        <p style={styles.textMuted}>
          Organization and program listings reference publicly available information from
          national nonprofits and support organizations. No formal partnership is implied
          unless stated.
        </p>
      </div>

      <p style={styles.website}>
        <a href="https://hopeatlas.co" target="_blank" rel="noopener noreferrer" style={styles.link}>
          hopeatlas.co
        </a>
      </p>
    </div>
  );
}
const styles = {
  page: {
    minHeight: "100vh",
    background: skyGradient,
    backgroundAttachment: "fixed",
    padding: "20px 16px",
    paddingBottom: "120px", // clears the fixed tab bar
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
    margin: "0 0 20px",
  },
  section: { marginBottom: "24px" },
  sectionLabel: {
    fontSize: "12px",
    fontWeight: 700,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: theme.slate,
    marginBottom: "8px",
  },
  text: { fontSize: "15px", color: theme.navy, lineHeight: 1.7, margin: 0 },
  textMuted: { fontSize: "14px", color: theme.muted, lineHeight: 1.6, margin: 0 },
  releaseCard: {
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "16px",
    padding: "12px 14px",
    background: "#FFFFFF",
  },
  releaseVersion: { fontFamily: fonts.heading, fontSize: "16px", fontWeight: 600, color: theme.navy, marginBottom: "4px" },
  releaseText: { fontSize: "14px", color: theme.muted, margin: 0 },
  website: { textAlign: "center", marginTop: "30px" },
  link: { fontSize: "14px", color: theme.slate, fontWeight: 600, textDecoration: "underline" },
};
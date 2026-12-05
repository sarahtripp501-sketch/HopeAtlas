"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Activity, Dna, Pill, FileText, Sparkles, Smile } from "lucide-react";
import { supabase, getOrCreateSessionId } from "../../lib/supabase";
import { theme, skyGradient, fonts } from "../../lib/theme";

export default function TimelinePage() {
  const router = useRouter();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTimeline();
  }, []);

  async function loadTimeline() {
    const sessionId = await getOrCreateSessionId();

    const [diagRes, bioRes, txRes, docRes, extractedRes, symptomRes] = await Promise.all([
      supabase.from("diagnosis_events").select("*").eq("session_id", sessionId),
      supabase.from("biomarker_tests").select("*").eq("session_id", sessionId),
      supabase.from("treatments").select("*").eq("session_id", sessionId),
      supabase.from("documents").select("*").eq("session_id", sessionId),
      supabase.from("timeline_events").select("*").eq("session_id", sessionId),
      supabase.from("symptom_logs").select("*").eq("session_id", sessionId),
    ]);

    const merged = [];

    (diagRes.data || []).forEach((d) => {
      merged.push({
        date: d.event_date,
        type: "diagnosis",
        title: d.title,
        subtitle: d.details,
        href: "/diagnosis",
      });
    });

    (bioRes.data || []).forEach((b) => {
      merged.push({
        date: b.test_date,
        type: "biomarker",
        title: b.test_name,
        subtitle: b.results,
        href: "/biomarkers",
      });
    });

    (txRes.data || []).forEach((t) => {
      if (t.start_date) {
        merged.push({
          date: t.start_date,
          type: "treatment",
          title: t.name,
          subtitle: t.treatment_type,
          href: "/treatments",
        });
      }
    });

    (docRes.data || []).forEach((doc) => {
      merged.push({
        date: (doc.uploaded_at || "").slice(0, 10),
        type: "document",
        title: doc.file_name,
        subtitle: doc.category,
        href: "/documents",
      });
    });

    (extractedRes.data || []).forEach((ev) => {
      merged.push({
        date: ev.event_date,
        type: "extracted",
        title: ev.title,
        subtitle: "From an uploaded document",
        href: "/documents",
      });
    });

    (symptomRes.data || []).forEach((log) => {
      const entries = log.entries || [];
      merged.push({
        date: log.log_date,
        type: "symptom",
        title: entries.length > 0 ? entries.map((e) => e.symptom).join(", ") : "Check-in",
        subtitle: log.note || "Symptom check-in",
        href: "/symptoms",
      });
    });

    merged.sort((a, b) => new Date(a.date) - new Date(b.date));

    setEvents(merged);
    setLoading(false);
  }

  const iconFor = {
    diagnosis: Activity,
    biomarker: Dna,
    treatment: Pill,
    document: FileText,
    extracted: Sparkles,
    symptom: Smile,
  };

    const colorFor = {
    diagnosis: "#2F5675",
    biomarker: "#5B4B8A",
    treatment: "#1F6F5C",
    document: "#A8431F",
    extracted: "#8A5A00",
    symptom: "#9A3B5B",
  };

  const labelFor = {
    diagnosis: "Diagnosis",
    biomarker: "Genetic testing",
    treatment: "Treatment",
    document: "Document",
    extracted: "AI extracted",
    symptom: "Symptom check-in",
  };

  return (
    <div style={styles.page}>
      <h1 style={styles.heading}>Timeline</h1>
      <p style={styles.subheading}>
        Everything in your journey merged into one browsable history : diagnosis, treatments,
        biomarkers, documents, and symptom check-ins. Tap anything to jump there. Different from
        the printable{" "}
        <a href="/summary" style={styles.subheadingLink}>Care Summary</a>: this is for browsing
        in the app; that's a static snapshot to print or share with others.
      </p>

      {loading && <p style={styles.empty}>Loading...</p>}
      {!loading && events.length === 0 && (
        <p style={styles.empty}>
          Nothing to show yet. Add diagnosis events, biomarkers, treatments, or
          documents to see them here.
        </p>
      )}

      {!loading && events.length > 0 && (
        <div style={styles.timeline}>
          <div style={styles.timelineLine} />
          {events.map((ev, i) => {
            const Icon = iconFor[ev.type];
            return (
              <div
                key={i}
                style={styles.timelineItem}
                onClick={() => router.push(ev.href)}
              >
                <div style={{ ...styles.dot, background: colorFor[ev.type] }} />
                <div style={styles.eventDate}>{ev.date}</div>
                <div style={styles.eventTitle}>
                  <Icon
                    size={14}
                    style={{ marginRight: "6px", verticalAlign: "-2px", color: colorFor[ev.type] }}
                  />
                  {ev.title}
                </div>
                <div style={{ ...styles.eventType, color: colorFor[ev.type] }}>
                  {labelFor[ev.type]}
                </div>
                {ev.subtitle && <div style={styles.eventSubtitle}>{ev.subtitle}</div>}
              </div>
            );
          })}
        </div>
      )}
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
    margin: "0 0 6px",
  },
  subheading: { fontSize: "13.5px", color: theme.muted, marginBottom: "20px", lineHeight: 1.6 },
  subheadingLink: { color: theme.slate, fontWeight: 600 },
  empty: { color: theme.muted, fontSize: "14px", textAlign: "center", marginTop: "40px" },
  timeline: { position: "relative", paddingLeft: "28px" },
  timelineLine: {
    position: "absolute",
    left: "7px",
    top: "6px",
    bottom: "6px",
    width: "2px",
    background: theme.navy,
    opacity: 0.35,
  },
  timelineItem: {
    position: "relative",
    marginBottom: "14px",
    cursor: "pointer",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "16px",
    padding: "12px 14px",
  },
  dot: {
    position: "absolute",
    left: "-28px",
    top: "16px",
    width: "14px",
    height: "14px",
    borderRadius: "50%",
    border: `2px solid ${theme.navy}`,
    boxSizing: "border-box",
  },
  eventDate: { fontSize: "12.5px", color: theme.muted, marginBottom: "2px" },
  eventTitle: {
    fontFamily: fonts.heading,
    fontSize: "17px",
    fontWeight: 600,
    color: theme.navy,
  },
  eventType: { fontSize: "12.5px", fontWeight: 600, marginTop: "2px" },
  eventSubtitle: { fontSize: "13px", color: theme.muted, marginTop: "2px" },
};
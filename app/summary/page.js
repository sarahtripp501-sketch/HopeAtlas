"use client";

import { useState, useEffect } from "react";
import { Printer, ArrowLeft } from "lucide-react";
import { supabase, getOrCreateSessionId, getProfile, getSavedOrgs } from "../../lib/supabase";
import { theme, skyGradient, fonts } from "../../lib/theme";

const SEVERITY_LEVELS = [
  { level: 1, emoji: "😊", label: "Mild" },
  { level: 2, emoji: "🙂", label: "Noticeable" },
  { level: 3, emoji: "😐", label: "Moderate" },
  { level: 4, emoji: "😟", label: "Significant" },
  { level: 5, emoji: "😣", label: "Severe" },
];

function severityInfo(level) {
  return SEVERITY_LEVELS.find((s) => s.level === level) || SEVERITY_LEVELS[2];
}

function formatTime(t) {
  if (!t) return "";
  if (/am|pm/i.test(t)) return t;
  const [h, m] = String(t).split(":");
  const hour = parseInt(h, 10);
  if (isNaN(hour)) return t;
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 === 0 ? 12 : hour % 12}:${(m || "00").slice(0, 2)} ${suffix}`;
}

function formatDate(d) {
  if (!d) return "";
  const date = new Date(`${String(d).slice(0, 10)}T00:00:00`);
  if (isNaN(date.getTime())) return d;
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function SummaryPage() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [nextAppointment, setNextAppointment] = useState(null);
  const [activeMeds, setActiveMeds] = useState([]);
  const [savedOrgs, setSavedOrgs] = useState([]);
  const [savedTrials, setSavedTrials] = useState([]);
  const [savedGrants, setSavedGrants] = useState([]);
  const [diagnosisEvents, setDiagnosisEvents] = useState([]);
  const [biomarkers, setBiomarkers] = useState([]);
  const [symptomLogs, setSymptomLogs] = useState([]);
  const [selectedMonth, setSelectedMonth] = useState(() => new Date().toISOString().slice(0, 7));

  useEffect(() => {
    (async () => {
      const sessionId = await getOrCreateSessionId();
      const today = new Date().toISOString().slice(0, 10);

      const [profileData, apptRes, medRes, orgsRes, trialsRes, grantsRes, diagnosisRes, biomarkersRes, symptomRes] = await Promise.all([
        getProfile(sessionId).catch(() => null),
        supabase
          .from("appointments")
          .select("*")
          .eq("session_id", sessionId)
          .gte("appt_date", today)
          .order("appt_date", { ascending: true })
          .limit(1),
        supabase.from("medications").select("*").eq("session_id", sessionId).eq("status", "Active"),
        getSavedOrgs(sessionId).catch(() => []),
        supabase.from("saved_trials").select("*").eq("session_id", sessionId),
        supabase.from("saved_grants").select("*").eq("session_id", sessionId),
        supabase.from("diagnosis_events").select("*").eq("session_id", sessionId).order("event_date", { ascending: true }),
        supabase.from("biomarkers").select("name, status").eq("session_id", sessionId),
        supabase.from("symptom_logs").select("*").eq("session_id", sessionId).order("log_date", { ascending: true }),
      ]);

      setProfile(profileData);
      setNextAppointment(apptRes.data && apptRes.data.length > 0 ? apptRes.data[0] : null);
      setActiveMeds(medRes.data || []);
      setSavedOrgs(orgsRes || []);
      setSavedTrials(trialsRes.data || []);
      setSavedGrants(grantsRes.data || []);
      setDiagnosisEvents(diagnosisRes.data || []);
      setBiomarkers(biomarkersRes.data || []);
      setSymptomLogs(symptomRes.data || []);
      setLoading(false);
    })();
  }, []);

  if (loading) {
    return <div style={styles.page}>Loading...</div>;
  }

  return (
        <div className="summary-page" style={styles.page}>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          nav, header { display: none !important; }
          body { background: #fff !important; }
          .summary-page { background: #fff !important; padding: 0 !important; }
        }
      `}</style>

      <div className="no-print" style={styles.toolbar}>
        <a href="/discover" style={styles.backLink}>
          <ArrowLeft size={16} style={{ marginRight: "6px" }} />
          Back to My Journey
        </a>
        <button style={styles.printButton} onClick={() => window.print()}>
          <Printer size={15} style={{ marginRight: "6px" }} />
          Print / Save as PDF
        </button>
      </div>

      <div style={styles.sheet}>
        <h1 style={styles.title}>Care Summary</h1>
        <p style={styles.generatedDate}>
          Generated {new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
        </p>
        <p style={styles.intro}>
          A snapshot of everything you have put in Hope Atlas. Bring this to appointments,
          share it with a new provider, or hand it to a caregiver who needs to get up to speed
          quickly. We hope to make your care journey easier and more organized, and this summary is one way to do that.
        </p>

        <Section title="Profile">
          <Field label="Name" value={profile?.name} />
          <Field label="Diagnosis" value={profile?.diagnosis} />
          <Field label="Stage" value={profile?.stage} />
          <Field label="Grade" value={profile?.grade} />
          <Field label="Genetic Variants" value={profile?.genetic_variants} />
          <Field label="Age" value={profile?.age} />
          <Field label="Insurance" value={profile?.insurance} />
          <Field label="Current Treatment" value={profile?.current_treatment} />
          <Field label="Past Treatment" value={profile?.past_treatment} />
        </Section>

        <Section title="Diagnosis History">
          {diagnosisEvents.length > 0 ? (
            <ul style={styles.plainList}>
              {diagnosisEvents.map((ev) => (
                <li key={ev.id}>
                  {formatDate(ev.event_date)} — {ev.title}
                  {ev.details ? `: ${ev.details}` : ""}
                  {ev.event_type === "progression" ? " (progression)" : ""}
                </li>
              ))}
            </ul>
          ) : (
            <p style={styles.emptyText}>No diagnosis history on file.</p>
          )}
        </Section>

        <Section title="Biomarkers">
          {biomarkers.length > 0 ? (
            <ul style={styles.plainList}>
              {biomarkers.map((b, i) => (
                <li key={i}>{b.name}: {b.status}</li>
              ))}
            </ul>
          ) : (
            <p style={styles.emptyText}>No biomarkers on file.</p>
          )}
        </Section>

        <Section title="Symptom History">
          {(() => {
            const months = Array.from(new Set(symptomLogs.map((l) => l.log_date.slice(0, 7)))).sort();
            const currentMonth = new Date().toISOString().slice(0, 7);
            if (!months.includes(currentMonth)) months.push(currentMonth);
            months.sort();

            const monthLogs = symptomLogs.filter((l) => l.log_date.slice(0, 7) === selectedMonth);

            return (
              <>
                <select
                  className="no-print"
                  style={styles.monthSelect}
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(e.target.value)}
                >
                  {months.map((m) => (
                    <option key={m} value={m}>
                      {new Date(m + "-01T00:00:00").toLocaleDateString("en-US", { month: "long", year: "numeric" })}
                    </option>
                  ))}
                </select>

                {monthLogs.length > 0 ? (
                  <ul style={styles.plainList}>
                    {monthLogs.map((log) => (
                      <li key={log.id}>
                        {formatDate(log.log_date)}
                        {(log.entries || []).length > 0 && (
                          <>
                            {" — "}
                            {log.entries.map((e) => `${e.symptom} (${severityInfo(e.severity).label})`).join(", ")}
                          </>
                        )}
                        {log.note ? `. Note: ${log.note}` : ""}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p style={styles.emptyText}>No check-ins logged for this month.</p>
                )}
              </>
            );
          })()}
        </Section>

        <Section title="Next Appointment" editHref="/appointments">
          {nextAppointment ? (
            <p style={styles.plainText}>
              {nextAppointment.title} — {formatDate(nextAppointment.appt_date)}{nextAppointment.appt_time ? ` at ${formatTime(nextAppointment.appt_time)}` : ""}
            </p>
          ) : (
            <p style={styles.emptyText}>No upcoming appointment on file.</p>
          )}
        </Section>

        <Section title="Active Medications" editHref="/medications">
          {activeMeds.length > 0 ? (
            <ul style={styles.plainList}>
              {activeMeds.map((m) => (
                <li key={m.id}>
                  {m.name}
                  {(m.dosage || m.frequency) ? ` — ${[m.dosage, m.frequency].filter(Boolean).join(", ")}` : ""}
                </li>
              ))}
            </ul>
          ) : (
            <p style={styles.emptyText}>No active medications on file.</p>
          )}
        </Section>

        <Section title="Saved Organizations">
          {savedOrgs.length > 0 ? (
            <ul style={styles.plainList}>
              {savedOrgs.map((o) => (
                <li key={o.url}>
                  {o.name} — {o.url}
                </li>
              ))}
            </ul>
          ) : (
            <p style={styles.emptyText}>None saved yet.</p>
          )}
        </Section>

        <Section title="Saved Clinical Trials">
          {savedTrials.length > 0 ? (
            <ul style={styles.plainList}>
              {savedTrials.map((t) => (
                <li key={t.id}>
                  {t.trial_name} — {t.trial_url}
                  {t.match_reason ? ` (${t.match_reason})` : ""}
                </li>
              ))}
            </ul>
          ) : (
            <p style={styles.emptyText}>None saved yet.</p>
          )}
        </Section>

        <Section title="Saved Financial Assistance">
          {savedGrants.length > 0 ? (
            <ul style={styles.plainList}>
              {savedGrants.map((g) => (
                <li key={g.id}>
                  {g.name} — {g.url}
                </li>
              ))}
            </ul>
          ) : (
            <p style={styles.emptyText}>None saved yet.</p>
          )}
        </Section>

        <p style={styles.disclaimer}>
          This summary is generated from information you've entered into Hope Atlas, for your own
          reference and to share with your care team. It is not medical advice.
        </p>
      </div>
    </div>
  );
}

function Section({ title, editHref, children }) {
  return (
    <div style={styles.section}>
      <div style={styles.sectionHead}>
        <h2 style={styles.sectionTitle}>{title}</h2>
        {editHref && (
          <a href={editHref} className="no-print" style={styles.editLink}>
            Edit
          </a>
        )}
      </div>
      {children}
    </div>
  );
}

function Field({ label, value }) {
  if (!value) return null;
  return (
    <div style={styles.fieldRow}>
      <span style={styles.fieldLabel}>{label}:</span> {value}
    </div>
  );
}
const styles = {
  page: {
    minHeight: "100vh",
    background: skyGradient,
    backgroundAttachment: "fixed",
    padding: "16px",
    paddingBottom: "120px", // clears the fixed tab bar
    fontFamily: fonts.body,
  },
  toolbar: {
    maxWidth: "700px",
    margin: "0 auto 16px",
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "10px",
  },
  backLink: {
    display: "flex",
    alignItems: "center",
    minHeight: "44px",
    fontSize: "14px",
    fontWeight: 600,
    color: theme.slate,
    textDecoration: "underline",
  },
  printButton: {
    display: "flex",
    alignItems: "center",
    minHeight: "44px",
    padding: "9px 16px",
    borderRadius: "14px",
    border: "none",
    background: theme.navy,
    color: "#FFFFFF",
    fontSize: "14px",
    fontWeight: 600,
    fontFamily: "inherit",
    cursor: "pointer",
  },
  sheet: {
    maxWidth: "700px",
    margin: "0 auto",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "28px",
    color: theme.navy,
    fontFamily: fonts.body,
  },
  title: { fontFamily: fonts.heading, fontSize: "30px", fontWeight: 600, margin: 0, color: theme.navy },
  generatedDate: { fontSize: "13px", color: theme.muted, marginTop: "4px", marginBottom: "10px" },
  intro: { fontSize: "14px", color: theme.muted, lineHeight: 1.6, marginBottom: "22px" },
  section: { marginBottom: "22px" },
  sectionHead: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: "12px",
    borderBottom: `1.5px solid ${theme.navy}`,
    marginBottom: "10px",
  },
  sectionTitle: {
    fontSize: "13px",
    fontWeight: 700,
    textTransform: "uppercase",
    letterSpacing: "0.06em",
    color: theme.slate,
    margin: 0,
    paddingBottom: "6px",
  },
  editLink: {
    display: "inline-flex",
    alignItems: "center",
    minHeight: "44px",
    padding: "0 4px",
    fontSize: "14px",
    fontWeight: 600,
    color: theme.slate,
    textDecoration: "underline",
  },
  fieldRow: { fontSize: "14.5px", color: theme.navy, marginBottom: "4px" },
  fieldLabel: { fontWeight: 600 },
  plainText: { fontSize: "14.5px", color: theme.navy, margin: 0 },
  plainList: { fontSize: "14.5px", color: theme.navy, margin: 0, paddingLeft: "20px", lineHeight: 1.7 },
  emptyText: { fontSize: "14px", color: theme.muted, margin: 0 },
  monthSelect: {
    fontSize: "16px",
    minHeight: "44px",
    padding: "6px 10px",
    borderRadius: "12px",
    border: `1px solid ${theme.mountain}`,
    marginBottom: "10px",
    fontFamily: "inherit",
    color: theme.navy,
    background: "#FFFFFF",
  },
  disclaimer: { fontSize: "12.5px", color: theme.muted, marginTop: "20px", lineHeight: 1.5 },
};
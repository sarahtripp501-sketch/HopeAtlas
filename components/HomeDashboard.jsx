"use client";

import { useState, useEffect } from "react";
import {
  FlaskConical,
  HandCoins,
  Pill,
  Star,
  FileText,
  Loader2,
  Heart,
  X,
  ChevronRight,
  Plus,
} from "lucide-react";
import { getOrCreateSessionId, getProfile, getAccessToken, supabase } from "../lib/supabase";
import { theme, skyGradient, fonts, card } from "../lib/theme";

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const PROFILE_FIELDS = ["name", "diagnosis", "stage", "age", "insurance", "zip_code", "current_treatment"];

function buildQuestions(profile) {
  const qs = [
    "What are my treatment options given my diagnosis?",
    "Should I repeat biomarker testing?",
  ];

  if (profile && profile.current_treatment) {
    qs.push(
      "What side effects should I watch for with " +
        profile.current_treatment +
        "?"
    );
  } else {
    qs.push("Am I eligible for immunotherapy?");
  }

  return qs;
}

function profilePercent(profile) {
  if (!profile) return 0;
  const filled = PROFILE_FIELDS.filter(function (f) {
    return profile[f] !== null && profile[f] !== undefined && String(profile[f]).trim() !== "";
  }).length;
  return Math.round((filled / PROFILE_FIELDS.length) * 100);
}

function todayLabel() {
  return new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
}

function greetingWord() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export default function HomeDashboard() {
  const [profile, setProfile] = useState(null);
  const [showWelcome, setShowWelcome] = useState(false);

  useEffect(function () {
    if (typeof window !== "undefined" && !localStorage.getItem("hopeatlas_welcome_dismissed")) {
      setShowWelcome(true);
    }
  }, []);

  function dismissWelcome() {
    setShowWelcome(false);
    if (typeof window !== "undefined") {
      localStorage.setItem("hopeatlas_welcome_dismissed", "true");
    }
  }
  const [loaded, setLoaded] = useState(false);
  const [matchState, setMatchState] = useState({
    status: "idle",
    trialCount: 0,
    grantCount: 0,
  });
  const [nextAppointment, setNextAppointment] = useState(null);
  const [careCircle, setCareCircle] = useState({
    memberCount: 0,
    lastUpdate: null,
  });
  const [activeMeds, setActiveMeds] = useState([]);
  const [applications, setApplications] = useState([]);
  const [askedQuestions, setAskedQuestions] = useState([]);

  useEffect(function () {
    (async function () {
      const id = await getOrCreateSessionId();

      getProfile(id)
        .then(function (p) {
          setProfile(p);
        })
        .catch(function () {})
        .finally(function () {
          setLoaded(true);
        });

      loadNextAppointment(id);
      loadCareCircle(id);
      loadMedications(id);
      loadApplications(id);
      loadAskedQuestions(id);
    })();
  }, []);

  async function loadNextAppointment(sessionId) {
    const today = new Date().toISOString().slice(0, 10);

    const { data, error } = await supabase
      .from("appointments")
      .select("*")
      .eq("session_id", sessionId)
      .gte("appt_date", today)
      .order("appt_date", { ascending: true })
      .order("appt_time", { ascending: true })
      .limit(1);

    if (!error && data && data.length > 0) {
      setNextAppointment(data[0]);
    }
  }

  async function loadCareCircle(sessionId) {
    const [membersRes, updatesRes] = await Promise.all([
      supabase
        .from("care_circle_members")
        .select("id", { count: "exact" })
        .eq("session_id", sessionId),
      supabase
        .from("care_updates")
        .select("*")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: false })
        .limit(1),
    ]);

    setCareCircle({
      memberCount: membersRes.count || 0,
      lastUpdate:
        updatesRes.data && updatesRes.data.length > 0
          ? updatesRes.data[0]
          : null,
    });
  }

  async function loadMedications(sessionId) {
    const { data, error } = await supabase
      .from("medications")
      .select("*")
      .eq("session_id", sessionId)
      .eq("status", "Active")
      .order("id", { ascending: true });

    if (!error) setActiveMeds(data || []);
  }

  async function loadApplications(sessionId) {
    const { data, error } = await supabase
      .from("applications")
      .select("*")
      .eq("session_id", sessionId)
      .order("id", { ascending: true });

    if (!error) setApplications(data || []);
  }

  async function loadAskedQuestions(sessionId) {
    const { data, error } = await supabase
      .from("ai_conversations")
      .select("message")
      .eq("session_id", sessionId)
      .eq("role", "user");

    if (!error) setAskedQuestions((data || []).map((r) => r.message));
  }

  async function checkMatches() {
    setMatchState({
      status: "loading",
      trialCount: 0,
      grantCount: 0,
    });

    try {
      const sessionId = await getOrCreateSessionId();
      const accessToken = await getAccessToken();

      // Pull the same extra profile info the Clinical Trials page uses, so
      // trial-match gets identical inputs here and there.
      const [bioRes, txRes] = await Promise.all([
        supabase.from("biomarkers").select("name, status").eq("session_id", sessionId),
        supabase.from("treatments").select("name, treatment_stage").eq("session_id", sessionId),
      ]);

      const biomarkersList = (bioRes.data || []).map((b) => `${b.name}: ${b.status}`);
      const previousTreatments = (txRes.data || []).filter((t) => t.treatment_stage === "Completed").map((t) => t.name);

      const [matchData, trialData] = await Promise.all([
        fetch("/api/personalized-match", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            sessionId,
            cancerType: (profile && profile.diagnosis) || "",
            stage: (profile && profile.stage) || "",
            age: (profile && profile.age) || "",
            insurance: (profile && profile.insurance) || "",
            zip: (profile && profile.zip_code) || "",
            financialNeed: true,
          }),
        }).then((r) => r.json()),
        fetch("/api/trial-match", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            sessionId,
            cancerType: (profile && profile.diagnosis) || "",
            stage: (profile && profile.stage) || "",
            biomarkers: biomarkersList,
            currentTreatment: (profile && profile.current_treatment) || "",
            previousTreatments,
            zip: (profile && profile.zip_code) || "",
          }),
        }).then((r) => r.json()),
      ]);

      setMatchState({
        status: "done",
        trialCount: (trialData.trials || []).length,
        grantCount: (matchData.grants || []).length,
      });
    } catch {
      setMatchState({
        status: "error",
        trialCount: 0,
        grantCount: 0,
      });
    }
  }

  if (!loaded) return null;

  const hasProfile = profile && (profile.diagnosis || profile.name);
  const questions = buildQuestions(profile).filter((q) => !askedQuestions.includes(q));
  const pct = profilePercent(profile);
  const circumference = 138.2;
  const activeApps = applications.filter(
    (a) => a.status !== "Awarded" && a.status !== "Denied"
  );

  const stepsDone = [
    matchState.status === "done",
    !!nextAppointment,
    activeMeds.length > 0,
    activeApps.length > 0,
    careCircle.memberCount > 0,
  ].filter(Boolean).length;
  const stepsTotal = 5;

  let apptMonth = "";
  let apptDay = "";
  if (nextAppointment && nextAppointment.appt_date) {
    const parts = String(nextAppointment.appt_date).split("-");
    if (parts.length === 3) {
      apptMonth = MONTHS[parseInt(parts[1], 10) - 1] || "";
      apptDay = String(parseInt(parts[2], 10));
    }
  }

  return (
    <main style={styles.page}>
      {showWelcome && (
        <div style={styles.welcomeOverlay}>
          <div
            style={styles.welcomeCard}
            role="dialog"
            aria-modal="true"
            aria-labelledby="welcome-title"
          >
            <button style={styles.welcomeClose} onClick={dismissWelcome} aria-label="Close">
              <X size={18} />
            </button>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/logo-pin.png" alt="" width={48} height={60} style={styles.welcomeMark} />
            <h2 id="welcome-title" style={styles.welcomeHeading}>Welcome to HopeAtlas</h2>
            <p style={styles.welcomeText}>
              We built this to help you navigate a cancer diagnosis with a little more clarity
              and a little less alone. Start by creating your profile — it only takes a
              minute — so we can find clinical trials, financial assistance, and support
              tailored to your situation. Or jump straight into Resources to see what's out
              there right now.
            </p>
            <div style={styles.welcomeButtonRow}>
              <a href="/profile" style={styles.welcomePrimaryButton} onClick={dismissWelcome}>
                Create my profile
              </a>
              <a href="/resources" style={styles.welcomeSecondaryButton} onClick={dismissWelcome}>
                Explore resources
              </a>
            </div>
          </div>
        </div>
      )}

      <div style={styles.wrap}>
        {/* Greeting */}
        <div style={styles.headerRow}>
          <div>
            <div style={styles.dateLine}>{todayLabel()}</div>
            <h1 style={styles.greeting}>
              {profile && profile.name
                ? `${greetingWord()}, ${profile.name}!`
                : `${greetingWord()}!`}
            </h1>
            {profile && (profile.diagnosis || profile.stage) && (
              <div style={styles.diagnosisLine}>
                {[
                  profile.diagnosis,
                  profile.stage
                    ? /^stage/i.test(String(profile.stage))
                      ? String(profile.stage)
                      : "Stage " + profile.stage
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </div>
            )}
          </div>
        </div>

        {/* Finish-your-profile card */}
        {pct < 100 && (
          <a href="/profile" style={{ ...card, marginBottom: "14px" }}>
            <div style={styles.ringWrap}>
              <svg width="52" height="52" viewBox="0 0 52 52" aria-hidden="true">
                <circle cx="26" cy="26" r="22" fill="none" stroke={theme.track} strokeWidth="6" />
                <circle
                  cx="26"
                  cy="26"
                  r="22"
                  fill="none"
                  stroke={theme.slate}
                  strokeWidth="6"
                  strokeLinecap="round"
                  strokeDasharray={`${(pct / 100) * circumference} ${circumference}`}
                  transform="rotate(-90 26 26)"
                />
              </svg>
              <span style={styles.ringText}>{pct}%</span>
            </div>
            <div style={{ flex: 1 }}>
              <div style={styles.cardTitle}>
                {hasProfile ? "Let's finish your profile" : "Set up your profile"}
              </div>
              <div style={styles.cardSub}>
                Add your details to get better trial and support matches.
              </div>
            </div>
            <ChevronRight size={20} color={theme.navy} />
          </a>
        )}

        {/* Your path for today (hero) */}
        <section style={styles.hero}>
                    <svg
            viewBox="0 0 354 120"
            style={styles.heroArt}
            aria-hidden="true"
          >
            <circle cx="292" cy="58" r="28" fill={theme.gold} />
            <path d="M150 120 L150 100 L228 40 L306 100 L306 120 Z" fill={theme.mountain} />
            <path d="M0 120 L0 88 L96 14 L212 120 Z" fill={theme.slate} />
            <path
              d="M0 88 L96 14 L212 120"
              fill="none"
              stroke={theme.navy}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <path
              d="M150 100 L228 40 L306 100"
              fill="none"
              stroke={theme.navy}
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
          </svg>

          <div style={styles.heroContent}>
            <div style={styles.heroEyebrow}>Your path for today</div>
            <div style={styles.heroTitle}>
              {stepsDone} of {stepsTotal} steps set up
            </div>
            <div style={styles.progressTrack}>
              <div
                style={{
                  ...styles.progressFill,
                  width: `${(stepsDone / stepsTotal) * 100}%`,
                }}
              />
            </div>

            <button
              style={styles.heroRow}
              onClick={matchState.status !== "loading" ? checkMatches : undefined}
            >
              <FlaskConical size={18} color={theme.gold} />
              <span style={styles.heroRowText}>
                {matchState.status === "idle" && "Tap to check clinical trial matches"}
                {matchState.status === "loading" && (
                  <>
                    <Loader2
                      size={14}
                      className="spin"
                      style={{ verticalAlign: "middle", marginRight: "6px" }}
                    />
                    Checking your matches…
                  </>
                )}
                {matchState.status === "done" &&
                  `${matchState.trialCount} clinical trial${
                    matchState.trialCount !== 1 ? "s" : ""
                  } found for your profile`}
                {matchState.status === "error" && "Couldn't check right now — tap to retry"}
              </span>
            </button>

            <div style={styles.heroRowStatic}>
              <HandCoins size={18} color={theme.gold} />
              <span style={styles.heroRowText}>
                {matchState.status === "done"
                  ? `${matchState.grantCount} financial assistance program${
                      matchState.grantCount !== 1 ? "s" : ""
                    } found`
                  : "Financial assistance matches will show here too"}
              </span>
            </div>

            {matchState.status === "done" && (
              <div style={styles.heroLinks}>
                <a href="/clinical-trials" style={styles.heroLink}>
                  View trials →
                </a>
                <a href="/financial-assistance" style={styles.heroLink}>
                  View financial assistance →
                </a>
              </div>
            )}
          </div>
        </section>

        {/* Coming up */}
        <a href="/appointments" style={styles.cardGap}>
          <div style={card}>
            {nextAppointment ? (
              <>
                <div style={styles.dateBadge}>
                  <span style={styles.dateBadgeMonth}>{apptMonth}</span>
                  <span style={styles.dateBadgeDay}>{apptDay}</span>
                </div>
                <div style={{ flex: 1 }}>
                  <div style={styles.cardEyebrow}>Coming up</div>
                  <div style={styles.cardTitle}>{nextAppointment.title}</div>
                  <div style={styles.cardSub}>
                    {nextAppointment.appt_date} at {nextAppointment.appt_time}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div style={styles.iconCircle}>
                  <Plus size={20} color={theme.navy} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={styles.cardEyebrow}>Coming up</div>
                  <div style={styles.cardTitle}>No upcoming appointments</div>
                  <div style={styles.cardSub}>Tap to add one</div>
                </div>
              </>
            )}
            <ChevronRight size={20} color={theme.navy} />
          </div>
        </a>

        {/* Medications */}
        <a href="/medications" style={styles.cardGap}>
          <div style={card}>
            <div style={styles.iconCircle}>
              <Pill size={20} color={theme.navy} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={styles.cardTitle}>
                {activeMeds.length > 0
                  ? `${activeMeds.length} active medication${activeMeds.length !== 1 ? "s" : ""}`
                  : "No medications tracked yet"}
              </div>
              <div style={styles.cardSub}>
                {activeMeds.length > 0
                  ? activeMeds
                      .slice(0, 2)
                      .map((m) => m.name)
                      .join(", ") +
                    (activeMeds.length > 2 ? `, +${activeMeds.length - 2} more` : "")
                  : "Tap to add your first one"}
              </div>
            </div>
            <ChevronRight size={20} color={theme.navy} />
          </div>
        </a>

        {/* Applications */}
        <a href="/application-tracker" style={styles.cardGap}>
          <div style={card}>
            <div style={styles.iconCircle}>
              <Star size={20} color={theme.navy} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={styles.cardTitle}>
                {activeApps.length > 0
                  ? `${activeApps.length} application${activeApps.length !== 1 ? "s" : ""} in progress`
                  : "No applications in progress"}
              </div>
              <div style={styles.cardSub}>
                {activeApps.length > 0
                  ? activeApps
                      .slice(0, 2)
                      .map((a) => a.name)
                      .join(", ") +
                    (activeApps.length > 2 ? `, +${activeApps.length - 2} more` : "")
                  : "Trials and assistance you apply to will show up here"}
              </div>
            </div>
            <ChevronRight size={20} color={theme.navy} />
          </div>
        </a>

        {/* Care Circle */}
        <a href="/care-circle" style={styles.cardGap}>
          <div style={card}>
            <div style={{ ...styles.iconCircle, background: theme.navy }}>
              <Heart size={20} color={theme.gold} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={styles.cardTitle}>
                {careCircle.memberCount > 0
                  ? `Care Circle · ${careCircle.memberCount} member${
                      careCircle.memberCount !== 1 ? "s" : ""
                    }`
                  : "Set up your Care Circle"}
              </div>
              <div style={styles.cardSub}>
                {careCircle.lastUpdate
                  ? `Last update: ${careCircle.lastUpdate.message.slice(0, 60)}${
                      careCircle.lastUpdate.message.length > 60 ? "…" : ""
                    }`
                  : careCircle.memberCount > 0
                  ? "Send an update to your circle"
                  : "Invite loved ones to stay informed"}
              </div>
            </div>
            <ChevronRight size={20} color={theme.navy} />
          </div>
        </a>

        {/* Ask your oncologist */}
        <div style={{ ...card, flexDirection: "column", alignItems: "stretch", gap: "10px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div style={styles.iconCircle}>
              <FileText size={20} color={theme.navy} />
            </div>
            <div style={styles.cardTitle}>Ask your oncologist</div>
          </div>
          <ul style={styles.qList}>
            {questions.map(function (q) {
              return (
                <li key={q}>
                  <a href={`/ai-navigator?q=${encodeURIComponent(q)}`} style={styles.qLink}>
                    {q}
                  </a>
                </li>
              );
            })}
            {questions.length === 0 && (
              <li style={styles.qEmpty}>
                You've already asked about these, nice work!{" "}
                <a
                  href={`/ai-navigator?q=${encodeURIComponent("Generate a few new questions I should ask my oncologist at my next appointment")}`}
                  style={styles.qLink}
                >
                  Generate more questions to ask →
                </a>
              </li>
            )}
          </ul>
        </div>
      </div>
    </main>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: skyGradient,
    backgroundAttachment: "fixed",
    paddingBottom: "120px", // keeps the last card clear of the fixed tab bar
    fontFamily: fonts.body,
    color: theme.navy,
  },
  wrap: {
    maxWidth: "600px",
    margin: "0 auto",
    padding: "28px 20px 0",
  },

  headerRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "16px",
  },
  dateLine: {
    fontSize: "13px",
    fontWeight: 500,
    color: theme.slate,
  },
  greeting: {
    margin: "2px 0 0",
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "30px",
    lineHeight: 1.1,
    color: theme.navy,
  },
  diagnosisLine: {
    fontSize: "13px",
    color: theme.muted,
    marginTop: "4px",
  },
  avatar: {
    width: "44px",
    height: "44px",
    borderRadius: "50%",
    background: theme.navy,
    color: theme.gold,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "20px",
    textDecoration: "none",
    flexShrink: 0,
  },

  ringWrap: {
    position: "relative",
    width: "52px",
    height: "52px",
    flexShrink: 0,
  },
  ringText: {
    position: "absolute",
    inset: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontSize: "13px",
    fontWeight: 600,
  },

  hero: {
    position: "relative",
    overflow: "hidden",
    borderRadius: "24px",
    background: `linear-gradient(180deg, ${theme.navy} 0%, ${theme.navyLight} 100%)`,
    color: "#FFFFFF",
    marginBottom: "14px",
  },
    heroArt: {
    display: "block",
    width: "100%",
    height: "auto",
    marginTop: "-6px",
    pointerEvents: "none",
  },
  heroContent: {
    position: "relative",
    padding: "18px 18px 20px",
  },
  heroEyebrow: {
    fontSize: "12px",
    fontWeight: 600,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    color: theme.gold,
  },
  heroTitle: {
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "24px",
    marginTop: "2px",
  },
  progressTrack: {
    height: "8px",
    borderRadius: "4px",
    background: "rgba(255,255,255,0.2)",
    margin: "12px 0 16px",
  },
  progressFill: {
    height: "8px",
    borderRadius: "4px",
    background: theme.gold,
    transition: "width 0.4s ease",
  },
  heroRow: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    width: "100%",
    background: "rgba(255,255,255,0.08)",
    border: "1px solid rgba(255,255,255,0.18)",
    borderRadius: "14px",
    padding: "12px 14px",
    color: "#FFFFFF",
    fontFamily: fonts.body,
    fontSize: "14px",
    fontWeight: 600,
    textAlign: "left",
    cursor: "pointer",
    minHeight: "44px",
  },
  heroRowStatic: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    padding: "12px 14px 0",
    fontSize: "14px",
    color: "#D6E3F0",
  },
  heroRowText: {
    flex: 1,
  },
  heroLinks: {
    display: "flex",
    gap: "16px",
    flexWrap: "wrap",
    padding: "12px 14px 0",
  },
  heroLink: {
    color: theme.gold,
    fontWeight: 600,
    fontSize: "13px",
    textDecoration: "none",
  },

  cardGap: {
    display: "block",
    textDecoration: "none",
    marginBottom: "14px",
  },
  cardEyebrow: {
    fontSize: "12px",
    fontWeight: 600,
    letterSpacing: "0.06em",
    textTransform: "uppercase",
    color: theme.slate,
  },
  cardTitle: {
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "18px",
    color: theme.navy,
  },
  cardSub: {
    fontSize: "13px",
    color: theme.muted,
    marginTop: "2px",
  },
  iconCircle: {
    width: "44px",
    height: "44px",
    borderRadius: "50%",
    background: theme.goldSoft,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  dateBadge: {
    width: "48px",
    height: "52px",
    borderRadius: "12px",
    background: theme.paleBlue,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  dateBadgeMonth: {
    fontSize: "12px",
    fontWeight: 600,
    color: theme.slate,
  },
  dateBadgeDay: {
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "22px",
    lineHeight: 1,
    color: theme.navy,
  },

  qList: {
    margin: "0 0 0 8px",
    paddingLeft: "18px",
    fontSize: "14px",
    color: theme.muted,
    lineHeight: 1.4,
  },
  qLink: {
    color: theme.slate,
    textDecoration: "underline",
    cursor: "pointer",
    display: "inline-block",
    padding: "6px 0",
  },
  qEmpty: {
    listStyle: "none",
    marginLeft: "-18px",
    color: theme.muted,
    fontStyle: "italic",
  },

  welcomeOverlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(28,43,72,0.55)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
    padding: "20px",
  },
  welcomeCard: {
    position: "relative",
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "28px 24px 24px",
    width: "100%",
    maxWidth: "380px",
    textAlign: "center",
  },
  welcomeClose: {
    position: "absolute",
    top: "6px",
    right: "6px",
    width: "44px",
    height: "44px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "none",
    border: "none",
    cursor: "pointer",
    color: theme.muted,
  },
  welcomeMark: {
    display: "block",
    margin: "0 auto 12px",
  },
  welcomeHeading: {
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "24px",
    color: theme.navy,
    margin: "0 0 12px",
  },
  welcomeText: {
    fontSize: "14px",
    color: theme.muted,
    lineHeight: 1.6,
    margin: "0 0 22px",
  },
  welcomeButtonRow: {
    display: "flex",
    flexDirection: "column",
    gap: "10px",
  },
  welcomePrimaryButton: {
    display: "block",
    padding: "13px",
    borderRadius: "12px",
    background: theme.navy,
    color: "#FFFFFF",
    fontWeight: 600,
    fontSize: "14px",
    textDecoration: "none",
  },
  welcomeSecondaryButton: {
    display: "block",
    padding: "13px",
    borderRadius: "12px",
    background: "transparent",
    border: `1.5px solid ${theme.navy}`,
    color: theme.navy,
    fontWeight: 600,
    fontSize: "14px",
    textDecoration: "none",
  },
};
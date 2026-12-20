"use client";

import { useState, useEffect } from "react";
import {
  HandCoins,
  FlaskConical,
  Check,
  FileText,
  Loader2,
  X,
  ChevronRight,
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

function formatTime(t) {
  if (!t) return "";
  const parts = String(t).split(":");
  let h = parseInt(parts[0], 10);
  if (isNaN(h)) return String(t);
  const m = parts[1] || "00";
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return h + ":" + m + " " + ampm;
}

function localDateString(d) {
  return (
    d.getFullYear() +
    "-" +
    String(d.getMonth() + 1).padStart(2, "0") +
    "-" +
    String(d.getDate()).padStart(2, "0")
  );
}

function apptWhen(dateStr) {
  if (!dateStr) return "";
  const now = new Date();
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  if (dateStr === localDateString(now)) return "Today";
  if (dateStr === localDateString(tomorrow)) return "Tomorrow";
  const parts = String(dateStr).split("-");
  if (parts.length !== 3) return String(dateStr);
  const mon = MONTHS[parseInt(parts[1], 10) - 1] || "";
  return mon.charAt(0) + mon.slice(1).toLowerCase() + " " + parseInt(parts[2], 10);
}

// One tick per medication per reminder time per day, e.g. "12|08:00".
// Meds without reminder times use an empty time: "12|".
function doseKey(medId, doseTime) {
  return String(medId) + "|" + (doseTime || "");
}

function timeToMinutes(t) {
  const parts = String(t || "").split(":");
  if (parts.length < 2) return null;
  const h = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10);
  if (isNaN(h) || isNaN(m)) return null;
  return h * 60 + m;
}

function CheckMark({ done, light }) {
  return (
    <span
      style={done ? styles.checkDone : light ? styles.checkOpenLight : styles.checkOpen}
      aria-hidden="true"
    >
      {done && <Check size={14} color={theme.navy} strokeWidth={3} />}
    </span>
  );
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
  const [todayAppts, setTodayAppts] = useState([]);
  const [checkedInToday, setCheckedInToday] = useState(false);
  const [takenToday, setTakenToday] = useState([]);
  const [showAllSteps, setShowAllSteps] = useState(false);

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
      loadToday(id);
    })();
  }, []);

  async function loadNextAppointment(sessionId) {
    const today = localDateString(new Date());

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

  async function loadToday(sessionId) {
    const today = localDateString(new Date());
    const [apptRes, symRes, logRes] = await Promise.all([
      supabase
        .from("appointments")
        .select("*")
        .eq("session_id", sessionId)
        .eq("appt_date", today)
        .order("appt_time", { ascending: true }),
      supabase
        .from("symptom_logs")
        .select("id")
        .eq("session_id", sessionId)
        .eq("log_date", today)
        .limit(1),
      supabase
        .from("medication_logs")
        .select("medication_id, dose_time")
        .eq("session_id", sessionId)
        .eq("taken_date", today),
    ]);

    if (!apptRes.error) setTodayAppts(apptRes.data || []);
    if (!symRes.error) setCheckedInToday((symRes.data || []).length > 0);
    if (!logRes.error) setTakenToday((logRes.data || []).map((r) => doseKey(r.medication_id, r.dose_time)));
  }

  async function toggleMed(med, doseTime) {
    const key = doseKey(med.id, doseTime);
    const medId = String(med.id);
    const wasTaken = takenToday.includes(key);
    setTakenToday((prev) => (wasTaken ? prev.filter((x) => x !== key) : [...prev, key]));

    const sessionId = await getOrCreateSessionId();
    const today = localDateString(new Date());
    const result = wasTaken
      ? await supabase
          .from("medication_logs")
          .delete()
          .eq("session_id", sessionId)
          .eq("medication_id", medId)
          .eq("taken_date", today)
          .eq("dose_time", doseTime || "")
      : await supabase
          .from("medication_logs")
          .upsert(
            {
              session_id: sessionId,
              medication_id: medId,
              taken_date: today,
              dose_time: doseTime || "",
            },
            { onConflict: "session_id,medication_id,taken_date,dose_time" }
          );

    if (result.error) {
      setTakenToday((prev) => (wasTaken ? [...prev, key] : prev.filter((x) => x !== key)));
    }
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
    !!nextAppointment,
    activeMeds.length > 0,
    activeApps.length > 0,
    careCircle.memberCount > 0,
  ].filter(Boolean).length;
  const stepsTotal = 4;

  const apptTime = nextAppointment ? formatTime(nextAppointment.appt_time) : "";
  const apptSub = nextAppointment
    ? apptWhen(nextAppointment.appt_date) + (apptTime ? " · " + apptTime : "")
    : "";

  const steps = [
    {
      key: "appointment",
      href: "/appointments",
      done: !!nextAppointment,
      label: nextAppointment ? nextAppointment.title : "Add your next appointment",
      sub: apptSub,
    },
    {
      key: "meds",
      href: "/medications",
      done: activeMeds.length > 0,
      label:
        activeMeds.length > 0
          ? `${activeMeds.length} active medication${activeMeds.length !== 1 ? "s" : ""}`
          : "Add your medications",
      sub:
        activeMeds.length > 0
          ? activeMeds
              .slice(0, 2)
              .map((m) => m.name)
              .join(", ") + (activeMeds.length > 2 ? `, +${activeMeds.length - 2} more` : "")
          : "",
    },
    {
      key: "apps",
      href: "/application-tracker",
      done: activeApps.length > 0,
      label:
        activeApps.length > 0
          ? `${activeApps.length} application${activeApps.length !== 1 ? "s" : ""} in progress`
          : "Track a trial or assistance application",
      sub:
        activeApps.length > 0
          ? activeApps
              .slice(0, 2)
              .map((a) => a.name)
              .join(", ") + (activeApps.length > 2 ? `, +${activeApps.length - 2} more` : "")
          : "",
    },
    {
      key: "circle",
      href: "/care-circle",
      done: careCircle.memberCount > 0,
      label:
        careCircle.memberCount > 0
          ? `Care Circle · ${careCircle.memberCount} member${careCircle.memberCount !== 1 ? "s" : ""}`
          : "Set up your Care Circle",
      sub: careCircle.lastUpdate
        ? `Last update: ${careCircle.lastUpdate.message.slice(0, 60)}${
            careCircle.lastUpdate.message.length > 60 ? "…" : ""
          }`
        : careCircle.memberCount > 0
        ? "Send an update to your circle"
        : "",
    },
  ];

  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const todayStr = localDateString(now);

  // sortKey: untimed items first (negative), then timed items by minutes of the day,
  // then the evening Care Circle row last.
  const timeline = [];
  activeMeds.forEach(function (m) {
    const times = (m.reminder_times || []).filter(Boolean).slice().sort();
    const slots = times.length > 0 ? times : [""];
    slots.forEach(function (t) {
      const mins = timeToMinutes(t);
      timeline.push({
        key: "med-" + m.id + "-" + t,
        kind: "med",
        med: m,
        doseTime: t,
        done: takenToday.includes(doseKey(m.id, t)),
        time: t ? formatTime(t) : "",
        sortKey: mins === null ? -3 : mins,
        label: m.name,
        sub: [m.dosage, m.frequency].filter(Boolean).join(" · "),
      });
    });
  });
  timeline.push({
    key: "checkin",
    kind: "link",
    href: "/symptoms",
    done: checkedInToday,
    time: "",
    sortKey: -2,
    label: "Daily symptom check-in",
    sub: checkedInToday ? "Logged today" : "Takes about a minute",
  });
  todayAppts.forEach(function (a) {
    const mins = timeToMinutes(a.appt_time);
    timeline.push({
      key: "appt-" + a.id,
      kind: "link",
      href: "/appointments",
      done: mins !== null && mins < nowMinutes,
      time: formatTime(a.appt_time),
      sortKey: mins === null ? -1 : mins,
      label: a.title,
      sub: a.location || "",
    });
  });
  if (careCircle.memberCount > 0) {
    const updatedToday =
      careCircle.lastUpdate &&
      careCircle.lastUpdate.created_at &&
      localDateString(new Date(careCircle.lastUpdate.created_at)) === todayStr;
    timeline.push({
      key: "circle",
      kind: "link",
      href: "/care-circle?view=updates",
      done: !!updatedToday,
      time: "Evening",
      sortKey: 5000,
      label: "Update your Care Circle",
      sub: updatedToday ? "Sent today" : "Share how today went",
    });
  }
  timeline.sort(function (x, y) {
    return x.sortKey - y.sortKey;
  });

  const timelineMode = activeMeds.length > 0 || todayAppts.length > 0;
  const timelineDone = timeline.filter((t) => t.done).length;
  const nextIndex = timeline.findIndex((t) => !t.done);
  const visibleTimeline = showAllSteps ? timeline : timeline.slice(0, 5);
  const todayLabel = now.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const trialsRow = (
    <li>
      <button
        type="button"
        style={styles.checkRow}
        onClick={matchState.status !== "loading" ? checkMatches : undefined}
      >
        <span style={styles.matchIcon} aria-hidden="true">
          <FlaskConical size={20} color={theme.gold} />
        </span>
        <span style={styles.checkText}>
          <span style={styles.checkLabel}>
            {matchState.status === "idle" && "Check clinical trial matches"}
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
            {matchState.status === "error" &&
              "Couldn't check right now — tap to retry"}
          </span>
        </span>
      </button>
    </li>
  );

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
            <h1 style={styles.greeting}>
              {profile && profile.name ? (
                <>
                  {greetingWord()},{" "}
                  <em style={styles.greetingName}>{profile.name.split(" ")[0]}!</em>
                </>
              ) : (
                `${greetingWord()}!`
              )}
            </h1>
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
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/home-landscape.png" alt="" aria-hidden="true" style={styles.heroArt} />

          <div style={styles.heroContent}>
            {(
              <>
                <div style={styles.heroEyebrow}>{todayLabel}</div>
                <div style={styles.heroTitle}>
                  Today, <em style={styles.heroTitleEm}>step by step</em>
                </div>
                <div style={styles.heroCount}>
                  {timelineDone} of {timeline.length} done
                </div>
                <div style={styles.progressTrack}>
                  <div
                    style={{
                      ...styles.progressFill,
                      width: `${(timelineDone / timeline.length) * 100}%`,
                    }}
                  />
                </div>

                <ul style={styles.checklist}>
                  {visibleTimeline.map(function (item, i) {
                    const isNext = i === nextIndex;
                    const isLast = i === visibleTimeline.length - 1;
                    const dotStyle = item.done
                      ? styles.tlDotDone
                      : isNext
                      ? styles.tlDotNext
                      : styles.tlDotOpen;
                    const inner = (
                      <>
                        <span style={styles.tlRail} aria-hidden="true">
                          <span style={dotStyle}>
                            {item.done && <Check size={14} color={theme.navy} strokeWidth={3} />}
                          </span>
                          {!isLast && (
                            <span
                              style={{
                                ...styles.tlLine,
                                background: item.done ? theme.gold : "rgba(255,255,255,0.25)",
                              }}
                            />
                          )}
                        </span>
                        <span style={styles.tlBody}>
                          {(item.time || isNext) && (
                            <span style={styles.tlMeta}>
                              {item.time ? <span>{item.time}</span> : null}
                              {isNext ? <span style={styles.tlNextTag}>Next</span> : null}
                            </span>
                          )}
                          <span style={styles.checkLabel}>
                            <span style={styles.srOnly}>{item.done ? "Done: " : "To do: "}</span>
                            {item.label}
                          </span>
                          {item.sub ? <span style={styles.checkSub}>{item.sub}</span> : null}
                        </span>
                      </>
                    );
                    return (
                      <li key={item.key}>
                        {item.kind === "med" ? (
                          <button
                            type="button"
                            style={styles.tlRow}
                            aria-pressed={item.done}
                            onClick={function () {
                              toggleMed(item.med, item.doseTime);
                            }}
                          >
                            {inner}
                          </button>
                        ) : (
                          <a href={item.href} style={styles.tlRow}>
                            {inner}
                          </a>
                        )}
                      </li>
                    );
                  })}
                </ul>

                {timeline.length > 5 && (
                  <button
                    type="button"
                    style={styles.tlMore}
                    onClick={function () {
                      setShowAllSteps(!showAllSteps);
                    }}
                  >
                    {showAllSteps ? "Show fewer" : `Show all ${timeline.length} steps`}
                  </button>
                )}

                {!timelineMode && (
                  <p style={styles.tlHint}>
                    Add a medication or appointment and it will show up here.
                  </p>
                )}

                <ul style={{ ...styles.checklist, ...styles.matchDivider }}>{trialsRow}</ul>
              </>
            )}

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

        {/* Get set up */}
        {stepsDone < stepsTotal && (
          <section style={styles.setupCard} aria-labelledby="setup-title">
            <div style={styles.setupHead}>
              <h2 id="setup-title" style={styles.setupTitle}>Get set up</h2>
              <span style={styles.setupCount}>
                {stepsDone} of {stepsTotal}
              </span>
            </div>
            <div style={styles.setupTrack}>
              <div
                style={{
                  ...styles.setupFill,
                  width: `${(stepsDone / stepsTotal) * 100}%`,
                }}
              />
            </div>
            <ul style={styles.checklist}>
              {steps.map(function (step) {
                return (
                  <li key={step.key}>
                    <a href={step.href} style={styles.setupRow}>
                      <CheckMark done={step.done} light />
                      <span style={styles.checkText}>
                        <span style={styles.setupLabel}>
                          <span style={styles.srOnly}>{step.done ? "Done: " : "To do: "}</span>
                          {step.label}
                        </span>
                        {step.sub ? <span style={styles.setupSub}>{step.sub}</span> : null}
                      </span>
                      <ChevronRight size={18} color={theme.slate} aria-hidden="true" />
                    </a>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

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
  greeting: {
    margin: "2px 0 0",
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "30px",
    lineHeight: 1.1,
    color: theme.navy,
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
    background: "#2A3D5F", // matches the landscape image so its base blends into the card
    color: "#FFFFFF",
    marginBottom: "14px",
  },
  heroArt: {
    display: "block",
    width: "100%",
    height: "auto",
    marginTop: "28px",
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
  heroTitleEm: {
    fontStyle: "italic",
    color: theme.gold,
  },
  heroCount: {
    fontSize: "13px",
    color: "#D6E3F0",
    marginTop: "4px",
  },
  tlRow: {
    display: "flex",
    alignItems: "stretch",
    gap: "12px",
    width: "100%",
    padding: 0,
    background: "none",
    border: "none",
    color: "#FFFFFF",
    fontFamily: fonts.body,
    textAlign: "left",
    textDecoration: "none",
    cursor: "pointer",
    boxSizing: "border-box",
  },
  tlRail: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    width: "24px",
    flexShrink: 0,
    paddingTop: "12px",
  },
  tlLine: {
    width: "2px",
    flex: 1,
    marginTop: "4px",
    marginBottom: "-8px",
    borderRadius: "1px",
  },
  tlDotDone: {
    width: "24px",
    height: "24px",
    borderRadius: "50%",
    background: theme.gold,
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  tlDotNext: {
    width: "24px",
    height: "24px",
    borderRadius: "50%",
    border: `2px solid ${theme.gold}`,
    background: theme.gold,
    boxShadow: "inset 0 0 0 4px #2A3D5F",
    boxSizing: "border-box",
    flexShrink: 0,
  },
  tlDotOpen: {
    width: "24px",
    height: "24px",
    borderRadius: "50%",
    border: "2px solid rgba(255,255,255,0.8)",
    boxSizing: "border-box",
    flexShrink: 0,
  },
  tlBody: {
    flex: 1,
    minWidth: 0,
    minHeight: "48px",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    padding: "8px 0 12px",
  },
  tlMeta: {
    display: "flex",
    alignItems: "center",
    gap: "8px",
    fontSize: "13px",
    color: "#D6E3F0",
    marginBottom: "2px",
  },
  tlNextTag: {
    fontSize: "12px",
    fontWeight: 600,
    background: theme.gold,
    color: theme.navy,
    padding: "1px 8px",
    borderRadius: "10px",
  },
  tlMore: {
    minHeight: "44px",
    padding: "0 0 0 36px",
    background: "none",
    border: "none",
    color: theme.gold,
    fontFamily: fonts.body,
    fontSize: "14px",
    fontWeight: 600,
    textDecoration: "underline",
    cursor: "pointer",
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
  heroRowStatic: {
    display: "flex",
    alignItems: "center",
    gap: "15px",
    padding: "10px 0 0 3px",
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
    padding: "10px 0 0 36px",
  },
  heroLink: {
    color: theme.gold,
    fontWeight: 600,
    fontSize: "13px",
    textDecoration: "none",
  },

  greetingName: {
    fontStyle: "italic",
    color: theme.slate,
  },
  checklist: {
    listStyle: "none",
    margin: "0",
    padding: "0",
  },
  checkRow: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    width: "100%",
    minHeight: "48px",
    padding: "6px 0",
    background: "none",
    border: "none",
    color: "#FFFFFF",
    fontFamily: fonts.body,
    textAlign: "left",
    textDecoration: "none",
    cursor: "pointer",
    boxSizing: "border-box",
  },
  checkOpen: {
    width: "24px",
    height: "24px",
    borderRadius: "50%",
    border: "2px solid rgba(255,255,255,0.8)",
    boxSizing: "border-box",
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  checkOpenLight: {
    width: "24px",
    height: "24px",
    borderRadius: "50%",
    border: `2px solid ${theme.slate}`,
    boxSizing: "border-box",
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  matchIcon: {
    width: "24px",
    height: "24px",
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  matchDivider: {
    marginTop: "8px",
    paddingTop: "6px",
    borderTop: "1px solid rgba(255,255,255,0.18)",
  },
  tlHint: {
    margin: "0 0 4px 36px",
    fontSize: "13px",
    color: "#D6E3F0",
    lineHeight: 1.4,
  },
  setupCard: {
    background: "#FFFFFF",
    border: `1.5px solid ${theme.navy}`,
    borderRadius: "20px",
    padding: "16px 16px 8px",
    marginBottom: "14px",
  },
  setupHead: {
    display: "flex",
    alignItems: "baseline",
    justifyContent: "space-between",
  },
  setupTitle: {
    fontFamily: fonts.heading,
    fontWeight: 600,
    fontSize: "18px",
    color: theme.navy,
    margin: 0,
  },
  setupCount: {
    fontSize: "14px",
    fontWeight: 600,
    color: theme.muted,
  },
  setupTrack: {
    height: "8px",
    borderRadius: "4px",
    background: theme.track,
    margin: "10px 0 8px",
  },
  setupFill: {
    height: "8px",
    borderRadius: "4px",
    background: theme.slate,
    transition: "width 0.4s ease",
  },
  setupRow: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    minHeight: "52px",
    padding: "6px 0",
    color: theme.navy,
    textDecoration: "none",
    boxSizing: "border-box",
  },
  setupLabel: {
    fontSize: "15px",
    fontWeight: 600,
    lineHeight: 1.3,
    color: theme.navy,
  },
  setupSub: {
    fontSize: "13px",
    color: theme.muted,
    marginTop: "2px",
    lineHeight: 1.3,
  },
  checkDone: {
    width: "24px",
    height: "24px",
    borderRadius: "50%",
    background: theme.gold,
    flexShrink: 0,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  checkText: {
    flex: 1,
    minWidth: 0,
    display: "flex",
    flexDirection: "column",
  },
  checkLabel: {
    fontSize: "15px",
    fontWeight: 600,
    lineHeight: 1.3,
  },
  checkSub: {
    fontSize: "13px",
    color: "#D6E3F0",
    marginTop: "2px",
    lineHeight: 1.3,
  },
  srOnly: {
    position: "absolute",
    width: "1px",
    height: "1px",
    padding: 0,
    margin: "-1px",
    overflow: "hidden",
    clip: "rect(0,0,0,0)",
    whiteSpace: "nowrap",
    border: 0,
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
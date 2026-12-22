// Phone notifications for medications and appointments.
//
// This only does anything inside the iPhone app. On the website every
// function here quietly returns, so nothing changes for web visitors.
//
// Reminders are scheduled on the phone itself (local notifications), so they
// still arrive with no signal and don't need an email address or phone number.
//
// Privacy: notification text is deliberately generic. Medication names and
// appointment titles can reveal a diagnosis, and a lock screen can be seen by
// other people, so we never put them in a notification.

import { Capacitor } from "@capacitor/core";
import { supabase } from "./supabase";

// iOS keeps at most 64 pending local notifications per app. Stay under it.
const MAX_PENDING = 60;
const MED_ID_BASE = 1000;
const APPT_ID_BASE = 5000;
const APPT_WINDOW_DAYS = 30;

export function isNativeApp() {
  try {
    return Capacitor.isNativePlatform();
  } catch (e) {
    return false;
  }
}

function pad(n) {
  return n < 10 ? "0" + n : String(n);
}

function formatClock(h, m) {
  const ampm = h >= 12 ? "PM" : "AM";
  return (h % 12 || 12) + ":" + pad(m) + " " + ampm;
}

function parseTime(t) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t || ""));
  if (!m) return null;
  const h = parseInt(m[1], 10);
  const mi = parseInt(m[2], 10);
  if (h > 23 || mi > 59) return null;
  return { h: h, mi: mi };
}

function parseDate(d) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(d || ""));
  if (!m) return null;
  return { y: parseInt(m[1], 10), mo: parseInt(m[2], 10), d: parseInt(m[3], 10) };
}

function localDateString(d) {
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
}

// One notification per distinct reminder time (not per medication), repeating
// every day at that time.
function buildMedicationNotifications(meds) {
  const times = {};
  (meds || []).forEach(function (med) {
    if (med.status !== "Active") return;
    (med.reminder_times || []).forEach(function (t) {
      const parsed = parseTime(t);
      if (parsed) times[pad(parsed.h) + ":" + pad(parsed.mi)] = parsed;
    });
  });

  return Object.keys(times)
    .sort()
    .map(function (key, i) {
      const t = times[key];
      return {
        id: MED_ID_BASE + i,
        title: "Medication reminder",
        body: "It's " + formatClock(t.h, t.mi) + ". Open HopeAtlas to check it off.",
        schedule: { on: { hour: t.h, minute: t.mi }, allowWhileIdle: true },
        extra: { route: "/" }, // tapping it opens Home, where today's checklist is
      };
    });
}

// For each upcoming appointment: a heads-up the evening before, plus either
// an hour-before reminder (if it has a time) or a morning-of reminder.
function buildAppointmentNotifications(appts, maxCount) {
  const now = new Date();
  const earliest = now.getTime() + 60 * 1000; // never schedule in the past
  const latest = now.getTime() + APPT_WINDOW_DAYS * 86400000;
  const candidates = [];

  (appts || []).forEach(function (appt) {
    const d = parseDate(appt.appt_date);
    if (!d) return;
    const tm = parseTime(appt.appt_time);
    const eveningBefore = new Date(d.y, d.mo - 1, d.d - 1, 18, 0, 0);

    if (tm) {
      const clock = formatClock(tm.h, tm.mi);
      const start = new Date(d.y, d.mo - 1, d.d, tm.h, tm.mi, 0);
      candidates.push({
        at: new Date(start.getTime() - 60 * 60 * 1000),
        body: "Your appointment is in 1 hour, at " + clock + ".",
      });
      candidates.push({
        at: eveningBefore,
        body: "You have an appointment tomorrow at " + clock + ".",
      });
    } else {
      candidates.push({
        at: new Date(d.y, d.mo - 1, d.d, 8, 0, 0),
        body: "You have an appointment today.",
      });
      candidates.push({
        at: eveningBefore,
        body: "You have an appointment tomorrow.",
      });
    }
  });

  return candidates
    .filter(function (c) {
      const t = c.at.getTime();
      return t >= earliest && t <= latest;
    })
    .sort(function (a, b) {
      return a.at.getTime() - b.at.getTime();
    })
    .slice(0, Math.max(0, maxCount))
    .map(function (c, i) {
      return {
        id: APPT_ID_BASE + i,
        title: "Appointment reminder",
        body: c.body,
        schedule: { at: c.at, allowWhileIdle: true },
        extra: { route: "/appointments" }, // tapping it opens the Appointments page
      };
    });
}

async function doSync(sessionId, ask) {
  if (!isNativeApp()) return { status: "web" };

  const { LocalNotifications } = await import("@capacitor/local-notifications");

  // Permission. We only show the iPhone's permission prompt when the person
  // has just done something that needs it (saved a reminder or appointment).
  let display = (await LocalNotifications.checkPermissions()).display;
  if (display === "prompt" || display === "prompt-with-rationale") {
    if (!ask) return { status: "not-asked" };
    display = (await LocalNotifications.requestPermissions()).display;
  }
  if (display !== "granted") return { status: "denied" };

  const today = localDateString(new Date());
  const [medsRes, apptsRes] = await Promise.all([
    supabase
      .from("medications")
      .select("status, reminder_times")
      .eq("session_id", sessionId),
    supabase
      .from("appointments")
      .select("appt_date, appt_time")
      .eq("session_id", sessionId)
      .gte("appt_date", today),
  ]);

  // If we couldn't read the data, leave whatever is already scheduled alone
  // rather than wiping the person's reminders.
  if (medsRes.error || apptsRes.error) return { status: "error" };

  const medNotifs = buildMedicationNotifications(medsRes.data || []);
  const apptNotifs = buildAppointmentNotifications(
    apptsRes.data || [],
    MAX_PENDING - medNotifs.length
  );
  const all = medNotifs.concat(apptNotifs);

  // Replace everything we scheduled before with the current set.
  const pending = await LocalNotifications.getPending();
  if (pending.notifications && pending.notifications.length > 0) {
    await LocalNotifications.cancel({
      notifications: pending.notifications.map(function (n) {
        return { id: n.id };
      }),
    });
  }
  if (all.length > 0) {
    await LocalNotifications.schedule({ notifications: all });
  }

  return { status: "ok", medications: medNotifs.length, appointments: apptNotifs.length };
}

// Syncs run one at a time so two quick saves can't trample each other.
let queue = Promise.resolve();

// Rebuilds the phone's reminders from the saved medications and appointments.
// Pass { ask: true } right after the person saves something that needs
// reminders, so the permission prompt appears at that moment. Never throws.
export function syncReminders(sessionId, options) {
  const ask = !!(options && options.ask);
  queue = queue
    .then(function () {
      return doSync(sessionId, ask);
    })
    .catch(function (e) {
      console.error("syncReminders failed", e);
      return { status: "error" };
    });
  return queue;
}

// Calls onRoute("/some-page") when the person taps one of our notifications.
// If the app was closed, the tap is delivered as soon as this is set up.
// Returns a function that stops listening. Does nothing on the website.
export async function listenForNotificationTaps(onRoute) {
  if (!isNativeApp()) return function () {};
  const { LocalNotifications } = await import("@capacitor/local-notifications");
  const handle = await LocalNotifications.addListener(
    "localNotificationActionPerformed",
    function (event) {
      const route =
        event && event.notification && event.notification.extra && event.notification.extra.route;
      // Only follow paths inside our own app.
      if (typeof route === "string" && route.charAt(0) === "/" && route.charAt(1) !== "/") {
        onRoute(route);
      }
    }
  );
  return function () {
    handle.remove();
  };
}
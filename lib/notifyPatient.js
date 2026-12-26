import { supabaseAdmin } from "./supabaseAdmin";
import { Resend } from "resend";
import { sendTextNotification } from "../app/actions/sendTextNotification";

const resend = new Resend(process.env.RESEND_API_KEY);

// The message can include text typed by a Care Circle member (a document
// name, an appointment title), so it is escaped before going into HTML.
function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Notifies the patient by email and/or text, respecting their notification
// preferences — used whenever a Care Circle member does something the
// patient should hear about right away, rather than making them check the
// app to find out.
//
// textMessage (optional) is a shorter, more private wording used for the
// text message only — for example, a reminder that doesn't name a medication.
// Texts are also capped in length so a long message can't turn into a
// string of paid text segments.
const MAX_TEXT_LENGTH = 300;

export async function notifyPatient({ sessionId, subject, message, textMessage }) {
  const [profileRes, prefsRes] = await Promise.all([
    supabaseAdmin.from("profiles").select("name, email, phone").eq("session_id", sessionId).maybeSingle(),
    supabaseAdmin.from("preferences").select("notify_email, notify_text").eq("session_id", sessionId).maybeSingle(),
  ]);

  const profile = profileRes.data;
  const prefs = prefsRes.data;
  let emailSent = false;
  let textSent = false;

  // Default email to on if no preference row exists yet, matching how
  // other notification flows in the app already default.
  if (profile?.email && (prefs?.notify_email ?? true)) {
    try {
      await resend.emails.send({
        from: "updates@hopeatlas.co",
        to: profile.email,
        subject,
        html: `<p>${escapeHtml(message)}</p>`,
      });
      emailSent = true;
    } catch (err) {
      console.error("notifyPatient email error:", err);
    }
  }

  // Texts only go out when the patient has switched on Text notifications
  // (the opt-in checkbox on the Alerts page) and has a phone number.
  if (profile?.phone && prefs?.notify_text === true) {
    try {
      let smsBody = String(textMessage ?? message ?? "");
      if (smsBody.length > MAX_TEXT_LENGTH) {
        smsBody = smsBody.slice(0, MAX_TEXT_LENGTH - 1).trimEnd() + "…";
      }
      const result = await sendTextNotification({
        recipients: [{ name: profile.name, phone: profile.phone }],
        message: smsBody,
        category: null,
      });
      textSent = !!result.success && result.sent > 0;
    } catch (err) {
      console.error("notifyPatient text error:", err);
    }
  }

  return { emailSent, textSent };
}
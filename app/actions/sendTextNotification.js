// Server-only helper. This file is intentionally NOT a "use server" action:
// server actions are public endpoints anyone can call from a browser, and
// this one spends your Twilio account. As a plain module it can only be
// imported by other server code (lib/notifyPatient.js), which looks the
// recipient up in the database and checks their notification preferences.

import twilio from "twilio";

let client = null;
function getClient() {
  if (!client) {
    client = twilio(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
  }
  return client;
}

// Turns "(310) 555-1234", "310-555-1234", "1 310 555 1234" or "+13105551234"
// into E.164 (+13105551234). Returns null if it doesn't look like a real number.
function toE164(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  const digits = s.replace(/\D/g, "");
  if (s.startsWith("+")) {
    return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  }
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return null;
}

// recipients: [{ name, phone }]
export async function sendTextNotification({ recipients, message, category }) {
  if (!recipients || recipients.length === 0 || !message) {
    return { success: true, sent: 0, failed: 0 };
  }

  const body = category
    ? `Hope Atlas: New update (${category}) — ${message} Reply STOP to unsubscribe.`
    : `Hope Atlas: ${message} Reply STOP to unsubscribe.`;

  const valid = recipients
    .map((r) => toE164(r.phone))
    .filter(Boolean);

  if (valid.length === 0) {
    console.error("sendTextNotification: no valid phone numbers");
    return { success: false, sent: 0, failed: recipients.length, error: "No valid phone number" };
  }

  try {
    const twilioClient = getClient();
    const results = await Promise.allSettled(
      valid.map((to) =>
        twilioClient.messages.create({
          from: process.env.TWILIO_PHONE_NUMBER,
          to,
          body,
        })
      )
    );

    const sent = results.filter((r) => r.status === "fulfilled").length;
    const failed = results.length - sent;
    results
      .filter((r) => r.status === "rejected")
      .forEach((r) => console.error("Text send error:", r.reason?.message || r.reason));

    return { success: sent > 0, sent, failed };
  } catch (error) {
    console.error("Text notification error:", error);
    return { success: false, sent: 0, failed: valid.length, error: error.message };
  }
}
import { NextResponse } from "next/server";
import twilio from "twilio";
import { supabaseAdmin } from "../../../lib/supabaseAdmin";

// Keeps only the last 10 digits of a phone number, regardless of how it was
// typed (with dashes, parentheses, a leading +1, spaces, etc.) — this lets
// us reliably match Twilio's strict +1XXXXXXXXXX format against whatever a
// person actually typed into their Profile's free-text phone field.
function normalizePhone(raw) {
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  return digits.slice(-10);
}

// The address Twilio calls must match what is saved in the Twilio Console
// (Messaging Service > Integration), because it is part of the signature.
// Both addresses are accepted so the console can be switched from the www
// address to the app address without a gap in which STOP replies stop being
// honored. Once the console points at the app address, the www entry can be
// deleted.
const ALLOWED_WEBHOOK_URLS = [
  "https://app.hopeatlas.co/api/twilio-inbound",
  "https://www.hopeatlas.co/api/twilio-inbound",
];

export async function POST(request) {
  const rawBody = await request.text();
  const params = new URLSearchParams(rawBody);

  // Verify this request genuinely came from Twilio, not someone spoofing a
  // fake STOP reply to silently disable a stranger's notifications.
  const signature = request.headers.get("x-twilio-signature");
  const paramsObject = Object.fromEntries(params.entries());

  const isValid = ALLOWED_WEBHOOK_URLS.some((url) =>
    twilio.validateRequest(process.env.TWILIO_AUTH_TOKEN, signature, url, paramsObject)
  );

  if (!isValid) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 403 });
  }

  const from = params.get("From");
  const optOutType = params.get("OptOutType");
  const body = (params.get("Body") || "").trim().toUpperCase();

  const STOP_KEYWORDS = ["STOP", "STOPALL", "UNSUBSCRIBE", "CANCEL", "END", "QUIT"];
  const START_KEYWORDS = ["START", "YES", "UNSTOP"];

  let action = null;
  if (optOutType === "STOP") action = "stop";
  else if (optOutType === "START") action = "start";
  else if (STOP_KEYWORDS.includes(body)) action = "stop";
  else if (START_KEYWORDS.includes(body)) action = "start";

  const normalizedFrom = normalizePhone(from);

  const { data: profiles } = await supabaseAdmin
    .from("profiles")
    .select("session_id, phone")
    .not("phone", "is", null);

  const matches = (profiles || []).filter((p) => normalizePhone(p.phone) === normalizedFrom);

  if (!action || !from) {
    // Nothing to sync (likely a HELP reply, or an unrelated message) —
    // still return valid empty TwiML so Twilio doesn't treat this as an error.
    return new NextResponse("<Response></Response>", {
      headers: { "Content-Type": "text/xml" },
    });
  }

  // Update every session tied to this phone number, not just the first
  // match — the same number can legitimately appear on multiple sessions
  // (shared households, someone using the app on more than one device),
  // and a STOP reply should be honored everywhere that number appears.
  for (const m of matches) {
    await supabaseAdmin
      .from("preferences")
      .upsert(
        { session_id: m.session_id, notify_text: action === "start" },
        { onConflict: "session_id" }
      );
  }

  return new NextResponse("<Response></Response>", {
    headers: { "Content-Type": "text/xml" },
  });
}
import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../lib/supabaseAdmin";
import { notifyPatient } from "../../../lib/notifyPatient";

const MAX_REPLY_LENGTH = 500;
const MAX_NAME_LENGTH = 60;
// At most this many support-wall messages per patient in the window below —
// stops a shared link from flooding the patient's inbox and phone.
const MAX_MESSAGES_PER_WINDOW = 10;
const WINDOW_MINUTES = 10;

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { token, replyName, replyText } = body || {};

  if (!token || typeof token !== "string" || typeof replyText !== "string" || !replyText.trim()) {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

  const text = replyText.trim().slice(0, MAX_REPLY_LENGTH);
  const senderName =
    (typeof replyName === "string" && replyName.trim().slice(0, MAX_NAME_LENGTH)) || null;

  const { data: member, error: memberError } = await supabaseAdmin
    .from("care_circle_members")
    .select("*")
    .eq("share_token", token)
    .maybeSingle();

  if (memberError || !member || member.revoked) {
    return NextResponse.json({ error: "Invalid link" }, { status: 403 });
  }

  if (member.expires_at && new Date(member.expires_at) < new Date()) {
    return NextResponse.json({ error: "Link expired" }, { status: 403 });
  }

  const since = new Date(Date.now() - WINDOW_MINUTES * 60 * 1000).toISOString();
  const { count } = await supabaseAdmin
    .from("support_wall_messages")
    .select("id", { count: "exact", head: true })
    .eq("session_id", member.session_id)
    .gte("created_at", since);

  if ((count ?? 0) >= MAX_MESSAGES_PER_WINDOW) {
    return NextResponse.json(
      { error: "Lots of messages just came in. Please try again in a few minutes." },
      { status: 429 }
    );
  }

  const displayName = senderName || member.name;

  const { error } = await supabaseAdmin.from("support_wall_messages").insert({
    session_id: member.session_id,
    member_name: displayName,
    message: text,
  });

  if (error) {
    console.error("family-reply error:", error);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }

  // This must be awaited, not fire-and-forget — Vercel's serverless
  // functions can freeze or tear down the moment a response is returned,
  // which would silently kill this notification mid-flight if we didn't
  // wait for it first.
  try {
    await notifyPatient({
      sessionId: member.session_id,
      subject: "A message from your Care Circle",
      message: `${displayName}: ${text}`,
    });
  } catch (err) {
    console.error("notifyPatient error:", err);
  }

  return NextResponse.json({ success: true });
}
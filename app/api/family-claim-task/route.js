import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../lib/supabaseAdmin";
import { notifyPatient } from "../../../lib/notifyPatient";

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const { token, taskId } = body || {};

  if (!token || !taskId || typeof token !== "string") {
    return NextResponse.json({ error: "Missing fields" }, { status: 400 });
  }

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

  if (!member.create_tasks) {
    return NextResponse.json({ error: "Not permitted" }, { status: 403 });
  }

  // Only allow claiming a task that belongs to this member's patient AND is
  // still open, so two people can't both claim the same request (and
  // re-claiming can't keep re-notifying the patient).
  const { data: updatedTask, error } = await supabaseAdmin
    .from("care_tasks")
    .update({ status: "claimed", claimed_by: member.name })
    .eq("id", taskId)
    .eq("session_id", member.session_id)
    .eq("status", "open")
    .select("title")
    .single();

  if (error) {
    // PGRST116 = no row matched: already claimed, or not this patient's task.
    if (error.code === "PGRST116") {
      return NextResponse.json({ error: "This request was already claimed." }, { status: 409 });
    }
    console.error("family-claim-task error:", error);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }

  // This must be awaited, not fire-and-forget — Vercel's serverless
  // functions can freeze or tear down the moment a response is returned,
  // which would silently kill this notification mid-flight if we didn't
  // wait for it first.
  try {
    await notifyPatient({
      sessionId: member.session_id,
      subject: "Someone from your Care Circle can help",
      message: `${member.name} can help with: ${updatedTask.title}`,
    });
  } catch (err) {
    console.error("notifyPatient error:", err);
  }

  return NextResponse.json({ success: true });
}
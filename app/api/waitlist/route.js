import { NextResponse } from "next/server";
import { supabaseAdmin } from "../../../lib/supabaseAdmin";

// Launch-notification signup for the hopeatlas.co landing page.
// Emails go into the "waitlist" table, which has row-level security turned on
// and no public rules, so only server code (this route, using the service key)
// can read or write it.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// The exact wording the person agreed to, stored with their address as a
// record of consent (Canada's anti-spam law asks for this).
const CONSENT_TEXT =
  "Yes, email me once when Hope Atlas launches on the App Store. I can unsubscribe at any time.";

const MAX_PER_HOUR = 100;

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const { email, consent, company } = body || {};

  // Hidden field that real people never fill in. Pretend it worked.
  if (company) {
    return NextResponse.json({ ok: true });
  }

  if (consent !== true) {
    return NextResponse.json(
      { error: "Please tick the box so we know it's okay to email you." },
      { status: 400 }
    );
  }

  const clean = String(email || "").trim().toLowerCase();
  if (clean.length > 254 || !EMAIL_RE.test(clean)) {
    return NextResponse.json({ error: "Please enter a valid email address." }, { status: 400 });
  }

  try {
    // Simple overall limit so a script can't flood the table.
    const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count } = await supabaseAdmin
      .from("waitlist")
      .select("id", { count: "exact", head: true })
      .gte("created_at", since);

    if ((count ?? 0) >= MAX_PER_HOUR) {
      return NextResponse.json(
        { error: "We're getting a lot of sign-ups right now. Please try again in a little while." },
        { status: 429 }
      );
    }

    const { error } = await supabaseAdmin
      .from("waitlist")
      .upsert(
        { email: clean, consent_text: CONSENT_TEXT, source: "landing" },
        { onConflict: "email", ignoreDuplicates: true }
      );

    if (error) {
      console.error("waitlist insert error:", error);
      return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
    }

    // Same answer whether or not the address was already on the list, so the
    // form can't be used to check who has signed up.
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("waitlist route error:", err);
    return NextResponse.json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

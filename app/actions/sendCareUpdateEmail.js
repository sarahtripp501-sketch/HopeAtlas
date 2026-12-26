'use server';

import { Resend } from 'resend';
import { supabaseAdmin } from '../../lib/supabaseAdmin';

const resend = new Resend(process.env.RESEND_API_KEY);

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Server actions are public endpoints, so this does NOT trust the browser
// to say who gets the email. The caller sends their sign-in token; we verify
// it, then look up THAT person's own Care Circle members in the database.
// Nobody can use this to email an arbitrary address.
export async function sendCareUpdateEmails({ accessToken, message, category }) {
  if (!accessToken || typeof message !== 'string' || !message.trim()) {
    return { success: false, sent: 0, error: 'Invalid request' };
  }
  const text = message.trim().slice(0, 1000);
  const label = typeof category === 'string' ? category.trim().slice(0, 60) : '';

  try {
    const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(accessToken);
    const userId = userData?.user?.id;
    if (userError || !userId) {
      return { success: false, sent: 0, error: 'Not signed in' };
    }

    const { data: members, error: membersError } = await supabaseAdmin
      .from('care_circle_members')
      .select('name, email, view_updates, revoked, expires_at')
      .eq('session_id', userId);
    if (membersError) throw membersError;

    const now = new Date();
    const recipients = (members || [])
      .filter(
        (m) =>
          m.view_updates &&
          m.email &&
          !m.revoked &&
          (!m.expires_at || new Date(m.expires_at) >= now)
      )
      .slice(0, 50);

    if (recipients.length === 0) {
      return { success: true, sent: 0 };
    }

    const results = await Promise.allSettled(
      recipients.map((r) =>
        resend.emails.send({
          from: 'updates@hopeatlas.co',
          to: r.email,
          subject: label ? `New update: ${label}` : 'New Care Circle update',
          html: `
            <p>Hi ${escapeHtml(r.name) || 'there'},</p>
            <p>There's a new update from your Care Circle:</p>
            <p style="padding: 12px; background: #f5f5f0; border-radius: 8px;">${escapeHtml(text)}</p>
          `,
        })
      )
    );

    const sent = results.filter((r) => r.status === 'fulfilled').length;
    results
      .filter((r) => r.status === 'rejected')
      .forEach((r) => console.error('Care update email error:', r.reason?.message || r.reason));

    return { success: sent > 0, sent };
  } catch (error) {
    console.error('Care update email error:', error);
    return { success: false, sent: 0, error: 'Could not send' };
  }
}
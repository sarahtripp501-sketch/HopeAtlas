'use server';

import { Resend } from 'resend';
import { supabaseAdmin } from '../../lib/supabaseAdmin';

const resend = new Resend(process.env.RESEND_API_KEY);

const ALLOWED_HOSTS = ['hopeatlas.co', 'www.hopeatlas.co', 'app.hopeatlas.co'];

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Emails the people in your Care Circle when you post a request for help.
// Like the other email actions, the browser only sends your sign-in token
// and the request text. The server verifies who you are, then looks up your
// own Care Circle itself, so it can't be used to email arbitrary addresses.
// Each person gets their own private link, so they can open the family page
// and claim the request.
export async function sendHelpRequestEmails({ accessToken, title, origin }) {
  if (!accessToken || typeof title !== 'string' || !title.trim()) {
    return { success: false, sent: 0, error: 'Invalid request' };
  }
  const request = title.trim().slice(0, 300);

  let siteOrigin = 'https://app.hopeatlas.co';
  try {
    const url = new URL(origin);
    if (url.protocol === 'https:' && ALLOWED_HOSTS.includes(url.hostname)) {
      siteOrigin = url.origin;
    }
  } catch {
    // keep the default
  }

  try {
    const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(accessToken);
    const userId = userData?.user?.id;
    if (userError || !userId) {
      return { success: false, sent: 0, error: 'Not signed in' };
    }

    const [membersRes, profileRes] = await Promise.all([
      supabaseAdmin
        .from('care_circle_members')
        .select('name, email, share_token, create_tasks, revoked, expires_at')
        .eq('session_id', userId),
      supabaseAdmin.from('profiles').select('name').eq('session_id', userId).maybeSingle(),
    ]);
    if (membersRes.error) throw membersRes.error;

    const patientName = (profileRes.data?.name || '').trim().split(/\s+/)[0] || 'Someone in your Care Circle';
    const now = new Date();
    const recipients = (membersRes.data || [])
      .filter(
        (m) =>
          m.create_tasks &&
          m.email &&
          m.share_token &&
          !m.revoked &&
          (!m.expires_at || new Date(m.expires_at) >= now)
      )
      .slice(0, 50);

    if (recipients.length === 0) {
      return { success: true, sent: 0 };
    }

    const subject = patientName === 'Someone in your Care Circle'
      ? `A request for help in your Care Circle`
      : `${patientName} could use help`;

    const results = await Promise.allSettled(
      recipients.map((r) => {
        const link = `${siteOrigin}/family/${encodeURIComponent(r.share_token)}`;
        return resend.emails.send({
          from: 'updates@hopeatlas.co',
          to: r.email,
          subject,
          html: `
            <p>Hi ${escapeHtml(r.name) || 'there'},</p>
            <p>${escapeHtml(patientName)} posted a request for help in your Care Circle:</p>
            <p style="padding: 12px; background: #f5f5f0; border-radius: 8px;">${escapeHtml(request)}</p>
            <p>If you can help, open your private link and claim it:</p>
            <p><a href="${link}">${link}</a></p>
          `,
        });
      })
    );

    const sent = results.filter((r) => r.status === 'fulfilled').length;
    results
      .filter((r) => r.status === 'rejected')
      .forEach((r) => console.error('Help request email error:', r.reason?.message || r.reason));

    return { success: sent > 0, sent };
  } catch (error) {
    console.error('Help request email error:', error);
    return { success: false, sent: 0, error: 'Could not send' };
  }
}
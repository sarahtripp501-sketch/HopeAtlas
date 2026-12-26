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

// Server actions are public endpoints, so the browser only tells us WHICH of
// its own Care Circle members to invite (by their private link token). We
// verify the caller's sign-in, find that member in the caller's own circle,
// and send to the email stored in the database — never to an address the
// browser supplies. The link is built here, from an allowed site address.
export async function sendInviteEmail({ accessToken, shareToken, origin }) {
  if (!accessToken || !shareToken || typeof shareToken !== 'string') {
    return { success: false, sent: 0, error: 'Invalid request' };
  }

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

    const { data: member, error: memberError } = await supabaseAdmin
      .from('care_circle_members')
      .select('name, email')
      .eq('session_id', userId)
      .eq('share_token', shareToken)
      .maybeSingle();
    if (memberError) throw memberError;
    if (!member || !member.email) {
      return { success: true, sent: 0 };
    }

    const shareUrl = `${siteOrigin}/family/${encodeURIComponent(shareToken)}`;

    await resend.emails.send({
      from: 'updates@hopeatlas.co',
      to: member.email,
      subject: `You've been invited to a Care Circle on Hope Atlas`,
      html: `
        <p>Hi ${escapeHtml(member.name) || 'there'},</p>
        <p>You've been invited to someone's Care Circle on Hope Atlas — a private way to
        stay updated on their journey and offer support.</p>
        <p style="padding: 12px; background: #f5f5f0; border-radius: 8px;">
          <a href="${shareUrl}">${shareUrl}</a>
        </p>
        <p>This link is personal to you — please don't share it with anyone else.</p>
      `,
    });
    return { success: true, sent: 1 };
  } catch (error) {
    console.error('Invite email error:', error);
    return { success: false, sent: 0, error: 'Could not send' };
  }
}
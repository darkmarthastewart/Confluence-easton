// Email out, through Resend (https://resend.com, free up to 3,000 emails a month).
// Netlify settings:
//   RESEND_API_KEY  the key from Resend (never written in the code)
//   MAIL_FROM       optional, like: Little Apple Easton <hello@littleappleeaston.com>  (the domain must be verified in Resend)
//   MAIL_REPLY_TO   optional, where replies go (Aerin's inbox)
// Without RESEND_API_KEY, nothing is sent and the caller is told why.
const env = k => (globalThis.Netlify && Netlify.env.get(k)) || process.env[k];

export const mailReady = () => !!env('RESEND_API_KEY');

export async function sendMail({ to, subject, html, text }) {
  const key = env('RESEND_API_KEY');
  if (!key) return { ok: false, error: 'Email sending isn’t set up yet.' };
  const from = env('MAIL_FROM') || 'Little Apple Easton <hello@littleappleeaston.com>', replyTo = env('MAIL_REPLY_TO');
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', signal: AbortSignal.timeout(10000),
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from, to: [to], subject, html, text, ...(replyTo ? { reply_to: replyTo } : {}) }),
    });
    if (r.ok) return { ok: true };
    const j = await r.json().catch(() => ({}));
    return { ok: false, error: `The email service said no: ${String(j.message || r.status).slice(0, 160)}` };
  } catch (e) { return { ok: false, error: 'Couldn’t reach the email service.' }; }
}

// The welcome email for an approved owner: the same page as /email/welcome/, with their first name in it.
const escH = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export async function welcomeEmail(origin, acct) {
  const r = await fetch(origin + '/email/welcome/', { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('Couldn’t load the welcome email page.');
  const first = String(acct.name || '').trim().split(/\s+/)[0] || '';
  let html = (await r.text()).replace(/<script\b[^>]*><\/script>/gi, '').replace(/<!--[\s\S]*?-->/g, '');
  if (first) html = html.replace('Welcome in,', `Welcome in, ${escH(first)},`);
  const text = `Welcome in${first ? ', ' + first : ''},

Your account is approved. Your listing${acct.listingName ? ` for ${acct.listingName}` : ''} in Little Apple Easton is now yours to run: your photos, your hours, your events and your specials. Anything you save shows in the app right away.

How to get in:
1. Go to littleappleeaston.com/owner
2. Tap Log in
3. Type the email and password you signed up with. You stay logged in on that phone.

What you can do now:
1. Photos: up to 3 photos and your logo.
2. Your listing: name, phone, website, Instagram, price range, description and hours for each day. Your hours run the live OPEN sign.
3. Your events: trivia, live music, classes, pop-ups. One date, a few dates, or every week.
4. Happy hours and specials: the ones you already run. They show in Small Bites on the home screen while they're on.

Forgot your password? Tap "Forgot password?" on the log-in screen. Anything else, just reply to this email.

Thanks, neighbor,
Aerin Soroka
Dark Martha Stewart · littleappleeaston.com`;
  return { subject: 'You’re in: your Little Apple listing is yours to run', html, text };
}

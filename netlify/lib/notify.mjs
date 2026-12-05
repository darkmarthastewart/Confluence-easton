// Admin alerts, sent to the owner's phone through ntfy (https://ntfy.sh, free, no account).
// The owner subscribes to the topic in the ntfy app; the topic name lives in Netlify as ADMIN_NTFY_TOPIC and
// works like a password, so it's never written in the code. Alerts carry no private details (no emails, phones
// or messages), only what's needed to know something happened; the details stay in /admin/, Netlify and Stripe.
// Without the topic set, nothing is sent.
export async function notify({ title, message, tags = [], click, priority = 3 }) {
  const topic = process.env.ADMIN_NTFY_TOPIC;
  if (!topic) return false;
  try {
    const r = await fetch('https://ntfy.sh/', {
      method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(5000),
      body: JSON.stringify({ topic, title, message, tags, click, priority, icon: 'https://littleappleeaston.com/icon-192.png' }),
    });
    return r.ok;
  } catch (e) { return false; }
}

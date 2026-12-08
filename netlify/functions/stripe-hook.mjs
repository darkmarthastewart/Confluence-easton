// Stripe tells the site about payments here (a webhook set up in Stripe → Developers → Webhooks).
// Each one becomes a push to the owner's phone. Stripe signs every call with STRIPE_WEBHOOK_SECRET;
// anything without a good signature is refused.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { notify } from '../lib/notify.mjs';

const WHAT = { 2500: 'Seed', 2000: 'Day plan spot', 5000: 'Week takeover', 7500: 'Week takeover', 10000: 'Slice', 120000: 'Slice (whole year)' };
const PLANS = { date: 'Date night', kids: "Kids' day", family: 'Family in from out of town', rainy: 'Rainy afternoon', art: 'Art walk', night: 'Night out with friends' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function verify(raw, header, secret, now = Date.now() / 1000) {
  if (!header || !secret) return false;
  const parts = Object.fromEntries(header.split(',').map(x => x.split('=')).filter(x => x[0] === 't').map(x => [x[0], x[1]]));
  const sigs = header.split(',').filter(x => x.startsWith('v1=')).map(x => x.slice(3));
  if (!parts.t || Math.abs(now - Number(parts.t)) > 600) return false;
  const want = Buffer.from(createHmac('sha256', secret).update(`${parts.t}.${raw}`).digest('hex'));
  return sigs.some(s => { const b = Buffer.from(s); return b.length === want.length && timingSafeEqual(b, want); });
}

export function describe(ev) {
  const o = ev.data && ev.data.object || {};
  if (ev.type === 'checkout.session.completed') {
    const fields = Object.fromEntries((o.custom_fields || []).map(f => [f.key, (f.text && f.text.value) || (f.dropdown && f.dropdown.value) || '']));
    const what = WHAT[o.amount_total] || 'Payment', who = fields.business || fields.name || fields.listname || '';
    const week = o.metadata && o.metadata.week, wk = week ? ` (week of ${MONTHS[+week.slice(5, 7) - 1]} ${+week.slice(8)})` : '';
    const plan = fields.dayplan ? ` (${PLANS[fields.dayplan] || fields.dayplan})` : '';
    return { title: `Paid: $${(o.amount_total || 0) / 100} ${what}`, message: `${what}${wk}${plan}${who ? ' · ' + who : ''}. Add them to the app.`, tags: ['moneybag'], priority: 4 };
  }
  if (ev.type === 'customer.subscription.deleted') {
    const amt = o.items && o.items.data && o.items.data[0] && o.items.data[0].price && o.items.data[0].price.unit_amount;
    return { title: `Canceled: ${WHAT[amt] || 'a subscription'}`, message: `A ${WHAT[amt] || 'monthly'} subscription ended${o.description ? ' (' + o.description + ')' : ''}. Take them out of the app.`, tags: ['wave'] };
  }
  if (ev.type === 'invoice.payment_failed') return { title: 'A monthly payment failed', message: `$${(o.amount_due || 0) / 100} didn't go through. Stripe will retry and email them.`, tags: ['warning'] };
  return null;
}

export default async (req) => {
  if (req.method !== 'POST') return new Response('POST only', { status: 405 });
  const raw = await req.text();
  if (!verify(raw, req.headers.get('stripe-signature'), process.env.STRIPE_WEBHOOK_SECRET)) return new Response('bad signature', { status: 400 });
  let ev; try { ev = JSON.parse(raw); } catch { return new Response('bad json', { status: 400 }); }
  const say = describe(ev);
  if (say) await notify({ ...say, click: 'https://dashboard.stripe.com/payments' });
  return new Response('ok');
};

export const config = { path: '/api/stripe-hook' };

// Little Apple checkout. /api/pay?for=seed|slice|dayplan|week[&week=YYYY-MM-DD]
// Spots are counted as: entries in takeovers.json not marked "stripe": true, plus what's paid in Stripe.
// So when you add someone who paid through Stripe to takeovers.json, give their entry "stripe": true.
// With STRIPE_SECRET_KEY set in Netlify (a restricted key: Checkout Sessions write, PaymentIntents read),
// (add Subscriptions read too, for counting Slices) this opens a Stripe Checkout dressed in Little Apple's colors, logo and name.
// Without the key it sends people to the plain Stripe payment links in /data/takeovers.json (payLinks).
const SITE = 'https://littleappleeaston.com';
const PRICES = { seed: 'price_1UjMs49Dj7vukAU21Qpdfs4w', slice: 'price_1UjN1g9Dj7vukAU24Ssv4m2E', dayplan: 'price_1UjMs59Dj7vukAU2b3wKiKA4', week: 'price_1UjMs69Dj7vukAU2LbkmTBNT' };
const PLANS = [['date', 'Date night'], ['kids', "Kids' day"], ['family', 'Family in from out of town'], ['rainy', 'Rainy afternoon'], ['art', 'Art walk'], ['night', 'Night out with friends']];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const BRAND = {
  'branding_settings[display_name]': 'Little Apple Easton',
  'branding_settings[background_color]': '#F4E2CE',
  'branding_settings[button_color]': '#941818',
  'branding_settings[border_style]': 'rounded',
  'branding_settings[font_family]': 'nunito',
  'branding_settings[logo][type]': 'url', 'branding_settings[logo][url]': SITE + '/img/logo.png',
  'branding_settings[icon][type]': 'url', 'branding_settings[icon][url]': SITE + '/icon-512.png',
  'adaptive_pricing[enabled]': 'false',
};
const go = url => new Response(null, { status: 303, headers: { location: url, 'cache-control': 'no-store' } });
const field = (i, key, label, extra = {}) => ({ [`custom_fields[${i}][key]`]: key, [`custom_fields[${i}][label][type]`]: 'custom', [`custom_fields[${i}][label][custom]`]: label, [`custom_fields[${i}][type]`]: 'text', ...Object.fromEntries(Object.entries(extra).map(([k, v]) => [`custom_fields[${i}][${k}]`, v])) });
const nyToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());

export default async (req) => {
  const q = new URL(req.url).searchParams, what = q.get('for'), week = q.get('week') || '', yearly = q.get('term') === 'year';
  if (!PRICES[what]) return go(SITE + '/takeovers/');
  if (what === 'week') {
    const w = new Date(week + 'T12:00:00Z');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(week) || isNaN(w) || w.getUTCDay() !== 1 || week <= nyToday() || w - new Date() > 183 * 864e5) return go(SITE + '/takeovers/#weeks-h');
  }
  const t = await fetch(new URL('/data/takeovers.json', req.url)).then(r => r.json()).catch(() => ({}));
  // the old per-week payment links charge $75, so a week never falls back to them
  const links = t.payLinks || {}, fallback = what === 'week' ? SITE + '/takeovers/#weeks-h' : what === 'slice' && yearly ? SITE + '/takeovers/#sponsor' : links[what];
  const key = process.env.STRIPE_SECRET_KEY || process.env.Stripe_Secret_Key;
  const stripe = (path, body, method = 'POST') => fetch('https://api.stripe.com/v1/' + path, {
    method, headers: { authorization: 'Bearer ' + key, 'content-type': 'application/x-www-form-urlencoded' }, body: body && new URLSearchParams(body),
  }).then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error && d.error.message); return d; });
  const plain = () => go(fallback || SITE + '/takeovers/?full=' + encodeURIComponent(week) + '#weeks-h');
  if (!key) return plain();

  const weekCents = Math.round(((t.prices || {}).businessWeek || 0) * 100);
  const s = { mode: 'payment', 'line_items[0][quantity]': '1', ...BRAND, 'metadata[for]': what };
  // the week charges the price in takeovers.json, so the page and the checkout always agree
  if (what === 'week' && weekCents > 0) Object.assign(s, { 'line_items[0][price_data][currency]': 'usd', 'line_items[0][price_data][unit_amount]': String(weekCents), 'line_items[0][price_data][product_data][name]': 'Week takeover' });
  else s['line_items[0][price]'] = PRICES[what];
  if (what === 'seed') Object.assign(s, field(0, 'listname', 'Name for the thank-you list', { 'text[maximum_length]': '60' }), {
    submit_type: 'donate', success_url: SITE + '/thanks/?paid=seed', cancel_url: SITE + '/takeovers/#sponsor',
    'custom_text[submit][message]': 'Your name goes on the "Kept free by" list at the bottom of Today. A person, a family or a shop are all welcome.',
    'payment_intent_data[description]': 'Seed: keeps Little Apple free',
  });
  if (what === 'slice') {
    const max = (t.prices || {}).sponsorSlices || 5, today = nyToday();
    const listed = (t.sponsors || []).filter(x => x && x.tier === 'slice' && !x.example && !x.stripe && (!x.until || today <= x.until)).length;
    let paid = 0;
    try { paid = (await stripe(`subscriptions/search?limit=10&query=${encodeURIComponent(`status:'active' AND metadata['for']:'slice'`)}`, null, 'GET')).data.length; } catch (e) { /* the key can't read subscriptions: count what's in takeovers.json only (the old plain link didn't count either) */ }
    if (listed + paid >= max) return go(SITE + '/takeovers/?full=slice#sponsor');
    Object.assign(s, field(0, 'name', 'Your name, as it should read', { 'text[maximum_length]': '60' }), field(1, 'link', 'Link to your listing or site', { optional: 'true' }), {
      mode: 'subscription', success_url: SITE + '/thanks/?paid=slice', cancel_url: SITE + '/takeovers/#sponsor',
      'custom_text[submit][message]': 'Your name goes right under the Little Apple sign with the other Slices, and on the thank-you list. Billed monthly. Cancel any time.',
      'subscription_data[description]': 'Slice sponsor', 'subscription_data[metadata][for]': 'slice',
    });
    // the whole year: one payment now, then once a year (price from takeovers.json prices.sponsorYear.slice)
    const yearCents = Math.round((((t.prices || {}).sponsorYear || {}).slice || 0) * 100);
    if (yearly && yearCents > 0) {
      delete s['line_items[0][price]'];
      Object.assign(s, { 'line_items[0][price_data][currency]': 'usd', 'line_items[0][price_data][unit_amount]': String(yearCents),
        'line_items[0][price_data][recurring][interval]': 'year', 'line_items[0][price_data][product_data][name]': 'Slice sponsor · whole year',
        'custom_text[submit][message]': 'Your name goes right under the Little Apple sign with the other Slices, and on the thank-you list, for a whole year. Billed once a year. Cancel any time.',
        'subscription_data[description]': 'Slice sponsor · whole year' });
    }
  }
  if (what === 'dayplan') {
    Object.assign(s, field(0, 'business', 'Business name'), {
      mode: 'subscription', success_url: SITE + '/thanks/?paid=dayplan', cancel_url: SITE + '/takeovers/#dayplan',
      'custom_fields[1][key]': 'dayplan', 'custom_fields[1][label][type]': 'custom', 'custom_fields[1][label][custom]': 'Which day plan?', 'custom_fields[1][type]': 'dropdown',
      'custom_text[submit][message]': 'Your stop goes in the day plan you pick, all month. Cancel any time.',
      'subscription_data[description]': 'Day plan spot',
    });
    PLANS.forEach(([v, l], i) => { s[`custom_fields[1][dropdown][options][${i}][value]`] = v; s[`custom_fields[1][dropdown][options][${i}][label]`] = l; });
  }
  if (what === 'week') {
    // four spots a week: count what's booked in takeovers.json and what's already paid, whichever is more
    const per = t.businessesPerWeek || 4, listed = (t.businesses || []).filter(b => b.weekOf === week && !b.example && !b.stripe).length;
    let paid = 0;
    try { paid = (await stripe(`payment_intents/search?limit=10&query=${encodeURIComponent(`status:'succeeded' AND metadata['week']:'${week}'`)}`, null, 'GET')).data.length; } catch (e) { return plain(); }
    if (listed + paid >= per) return go(SITE + '/takeovers/?full=' + week + '#weeks-h');
    const w = new Date(week + 'T12:00:00Z'), end = new Date(w); end.setUTCDate(end.getUTCDate() + 6);
    const when = `${MONTHS[w.getUTCMonth()]} ${w.getUTCDate()} to ${end.getUTCMonth() === w.getUTCMonth() ? '' : MONTHS[end.getUTCMonth()] + ' '}${end.getUTCDate()}, ${end.getUTCFullYear()}`;
    Object.assign(s, field(0, 'business', 'Business name'), field(1, 'offer', 'Your offer or news, in your words', { 'text[maximum_length]': '255' }), {
      success_url: SITE + '/thanks/?paid=week&week=' + week, cancel_url: SITE + '/takeovers/#weeks-h',
      'custom_text[submit][message]': `Week of ${when}. Four businesses share Today that week.`,
      'payment_intent_data[description]': `Week takeover: week of ${week}`, 'payment_intent_data[metadata][week]': week, 'metadata[week]': week,
      expires_at: String(Math.floor(Date.now() / 1000) + 30 * 60),
    });
  }
  try { return go((await stripe('checkout/sessions', s)).url); } catch (e) { console.log('checkout', e.message); return plain(); }
};

export const config = { path: '/api/pay' };

// Runs by itself each time someone sends a form (Netlify calls a function with this name for every verified,
// non-spam submission). It saves the submission for review at /admin/: the answers, the photo (saved now, because
// Netlify's photo links expire), the address placed on the map, and the hours turned into the app's format.

import { getStore } from '@netlify/blobs';
import { parseHours, cleanHours, geocode, slug } from '../lib/listing-tools.mjs';
import { notify } from '../lib/notify.mjs';

// Netlify calls this with the submission as the request body ({ payload: { form_name, data, ... } }).
// Written in the current functions format so the store connects by itself (the older handler(event) format
// lost the connection to storage, and nothing was ever saved).
export default async (req) => {
  let body;
  try { body = await req.json(); } catch { return new Response('bad request', { status: 400 }); }
  try {
    const r = await save(body, getStore({ name: 'listings', consistency: 'strong' }));
    await alert(body && body.payload);
    return new Response(r.body, { status: r.statusCode });
  } catch (e) {
    console.error('submission-created failed:', e && e.stack || e);
    return new Response('error', { status: 500 });
  }
};

// a push to the owner's phone: what came in, and a tap opens the admin page
const KINDS = { 'business-week': 'Week takeover', 'artist-month': 'Artist month', 'vendor-spot': 'Holiday vendor', 'day-plan': 'Day plan spot', sponsor: 'Sponsor', 'january-50': 'January 50% off' };
export async function alert(s) {
  if (!s) return;
  const d = s.data || {}, f = s.form_name || 'listing', name = String(d.name || '').slice(0, 60);
  const say = {
    listing: ['New listing to approve', `${name || 'Someone'} wants to be on Little Apple.`, ['apple']],
    takeover: ['Takeover request', `${KINDS[d.kind] || 'A takeover'}${name ? ': ' + name : ''}.`, ['star']],
    nominate: ['New nomination', 'Someone sent a nomination.', ['raised_hands']],
    bite: ['Small Bite to approve', `${name || 'A business'}: ${String(d.offer || '').slice(0, 60)}.`, ['ticket']],
    hours: ['Hours to check', `${d.who === 'owner' ? 'The owner' : 'A regular'} sent hours for ${String(d.place_name || 'a spot').slice(0, 60)}.`, ['clock3']],
    note: d.kind === 'polaroid' ? ['Polaroid to pin', `Someone pinned a Polaroid${d.place_name ? ' at ' + String(d.place_name).slice(0, 60) : ''}.`, ['camera']] : ['Note for the board', String(d.text || 'Someone left a note.').slice(0, 90), ['pushpin']],
    comment: d.topic ? [`Nomination: ${String(d.topic).slice(0, 40)}`, `${String(d.nominee || 'Someone').slice(0, 60)} was nominated on a comment card.`, ['raised_hands']] : ['New comment', 'Someone left a comment for you.', ['speech_balloon']],
  }[f] || ['New form', `The ${f} form was sent.`, ['envelope']];
  await notify({ title: say[0], message: say[1] + ' Tap to open admin.', tags: say[2], click: 'https://littleappleeaston.com/admin/' });
}

export async function save(body, store) {
  const s = body && body.payload;
  if (!s || !s.data) return { statusCode: 400, body: 'no submission' };
  const d = s.data;
  const id = `${new Date(s.created_at || Date.now()).toISOString().slice(0, 10)}-${slug(d.name || d.place_name || 'listing')}-${String(s.id || Math.random()).slice(-6)}`;

  // the pictures (logo, photo, photo2, photo3): saved now, while Netlify's links still work
  const keep = async (field, key) => {
    const u = d[field] && (typeof d[field] === 'string' ? d[field] : d[field].url);
    if (!u || !/^https:\/\//.test(u)) return null;
    try {
      const r = await fetch(u, { signal: AbortSignal.timeout(15000) });
      if (!r.ok) return null;
      const type = r.headers.get('content-type') || 'image/jpeg';
      if (!type.startsWith('image/')) return null;
      await store.set(`photos/pending/${key}`, await r.arrayBuffer(), { metadata: { type } });
      return `/api/photo/pending/${key}`;
    } catch (e) { return null; /* keep going without it */ }
  };
  const [photo, photo2, photo3, logo] = await Promise.all([keep('photo', id), keep('photo2', `${id}-2`), keep('photo3', `${id}-3`), keep('logo', `${id}-logo`)]);
  const photos = [photo2, photo3].filter(Boolean);

  const form = s.form_name || 'listing';
  const entry = { id, form, received: s.created_at || new Date().toISOString(), data: d, photo: photo || photos.shift() || null, photos, logo };
  if (form === 'listing') {
    entry.hours = d.hours ? parseHours(d.hours) : null;
    const where = d.address || '';
    if (where && (d.listing_type === 'business' || d.listing_type === 'event' || d.listing_type === 'creative' || d.listing_type === 'service')) entry.geo = await geocode(where);
  }
  if (form === 'hours') entry.hours = cleanHours(d.hours_json);
  await store.setJSON(`pending/${id}`, entry);
  return { statusCode: 200, body: 'saved' };
}

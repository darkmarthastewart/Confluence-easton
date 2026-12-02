// Runs by itself each time someone sends a form (Netlify calls a function with this name for every verified,
// non-spam submission). It saves the submission for review at /admin/: the answers, the photo (saved now, because
// Netlify's photo links expire), the address placed on the map, and the hours turned into the app's format.

import { getStore, connectLambda } from '@netlify/blobs';
import { parseHours, geocode, slug } from '../lib/listing-tools.mjs';

// Netlify calls event functions in its classic format: handler(event), with the submission in event.body
export const handler = async (event) => {
  connectLambda(event);
  let body;
  try { body = JSON.parse(event.body || '{}'); } catch { return { statusCode: 400, body: 'bad request' }; }
  return save(body, getStore({ name: 'listings', consistency: 'strong' }));
};

export async function save(body, store) {
  const s = body && body.payload;
  if (!s || !s.data) return { statusCode: 400, body: 'no submission' };
  const d = s.data;
  const id = `${new Date(s.created_at || Date.now()).toISOString().slice(0, 10)}-${slug(d.name || 'listing')}-${String(s.id || Math.random()).slice(-6)}`;

  // the photo: saved now, while the link still works
  let photo = null;
  const ph = d.photo && (typeof d.photo === 'string' ? d.photo : d.photo.url);
  if (ph && /^https:\/\//.test(ph)) {
    try {
      const r = await fetch(ph, { signal: AbortSignal.timeout(15000) });
      if (r.ok) {
        const type = r.headers.get('content-type') || 'image/jpeg';
        if (type.startsWith('image/')) { await store.set(`photos/pending/${id}`, await r.arrayBuffer(), { metadata: { type } }); photo = `/api/photo/pending/${id}`; }
      }
    } catch (e) { /* keep going without the photo */ }
  }

  const form = s.form_name || 'listing';
  const entry = { id, form, received: s.created_at || new Date().toISOString(), data: d, photo };
  if (form === 'listing') {
    entry.hours = d.hours ? parseHours(d.hours) : null;
    const where = d.address || '';
    if (where && (d.listing_type === 'business' || d.listing_type === 'event' || d.listing_type === 'creative')) entry.geo = await geocode(where);
  }
  await store.setJSON(`pending/${id}`, entry);
  return { statusCode: 200, body: 'saved' };
}

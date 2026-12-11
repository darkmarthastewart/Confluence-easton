// Likes on the bulletin board.
//   GET  /api/likes   { counts: { "<note id>": 3, ... } }
//   POST /api/likes   { id: "<note id>", on: true }  adds a like (on: false takes one back)
// Only notes and Polaroids that are pinned (published in /admin/) can be liked.
// Nothing personal is kept: the app remembers on the phone itself which pins it liked,
// so a like is one per phone, not one per person. Treat the numbers as friendly, not exact.

import { getStore } from '@netlify/blobs';

const SAFE_ID = /^[a-z0-9][a-z0-9-]{0,120}$/;
const KEY = 'counts';
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

export async function like(likes, listings, body) {
  const id = body && typeof body.id === 'string' ? body.id : '';
  if (!SAFE_ID.test(id)) return { error: 'bad id', status: 400 };
  if (!(await listings.get(`live/note-${id}`, { type: 'json' }))) return { error: 'not on the board', status: 404 };
  const counts = (await likes.get(KEY, { type: 'json' })) || {};
  counts[id] = Math.max(0, (counts[id] || 0) + (body.on === false ? -1 : 1));
  await likes.setJSON(KEY, counts);
  return { id, count: counts[id] };
}

export default async (req, context,
  likes = getStore({ name: 'likes', consistency: 'strong' }),
  listings = getStore({ name: 'listings', consistency: 'strong' })) => {
  if (req.method === 'GET') return json({ counts: (await likes.get(KEY, { type: 'json' })) || {} });
  if (req.method !== 'POST') return json({ error: 'GET or POST' }, 405);
  let body; try { body = JSON.parse(await req.text()); } catch { return json({ error: 'bad json' }, 400); }
  const r = await like(likes, listings, body);
  return r.error ? json({ error: r.error }, r.status) : json(r);
};

export const config = { path: '/api/likes' };

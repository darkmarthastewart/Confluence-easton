// Calendar events for the businesses in the registry, as review candidates.
// Reads the merged downtown calendar the app already uses (/api/downtown-events, built by
// netlify/functions/downtown-events.mjs, unchanged), keeps the events at a registered business, and saves each
// new one once. Feed events are already structured, so they skip the AI step.
import { registry, businessFor } from './registry.mjs';
import { fromFeed } from './records.mjs';

export async function runFeeds(store, { origin, fetchImpl = fetch } = {}) {
  const reg = (await registry(store)).filter(r => r.enabled);
  const status = { source: 'calendars', at: new Date().toISOString(), ok: false, looked: 0, matched: 0, added: 0, error: null };
  try {
    const r = await fetchImpl(new URL('/api/downtown-events', origin), { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error('calendars answered ' + r.status);
    const { events = [] } = await r.json();
    status.looked = events.length;
    for (const e of events) {
      const biz = businessFor(e, reg); if (!biz) continue;
      status.matched++;
      const c = fromFeed(e, biz);
      if (await store.get(`candidate/${c.id}`, { type: 'json' })) continue; // already in the inbox (or decided)
      await store.setJSON(`candidate/${c.id}`, c); status.added++;
    }
    status.ok = true;
  } catch (e) { status.error = String(e.message || e).slice(0, 200); }
  // a source that fails three runs in a row shows as broken on the inbox page
  const was = (await store.get('status/calendars', { type: 'json' })) || {};
  status.failsInARow = status.ok ? 0 : (was.failsInARow || 0) + 1;
  await store.setJSON('status/calendars', status);
  return status;
}

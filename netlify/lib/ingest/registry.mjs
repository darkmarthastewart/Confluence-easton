// The master list of businesses the pipeline watches: where each one posts, and what it has agreed to.
// One record per business at registry/<place id>, keyed by the same id as site/data/places.json.
// The pilot starts with the five below. Permissions all start off: they are switched on only once the
// business has said yes (who said it, and when, is kept with the switch).
import { all } from './store.mjs';

export const PILOT = [
  { place: 'market', name: 'Easton Public Market', website: 'https://eastonpublicmarket.com',
    feeds: [], // its calendar already comes in through downtown-events.mjs
    match: ['easton public market', 'public market', '325 n 4th', '325 n. 4th'], tests: 'duplicates between Instagram and its calendar' },
  { place: 'lafayette-bar', name: 'Lafayette Bar', website: 'https://www.lafayettebarjazz.com',
    match: ['lafayette bar', '15 n 4th', '15 n. 4th', '15 n. fourth'], tests: 'repeating weekly music nights' },
  { place: 'albanesi', name: 'Albanesi', website: 'https://www.albanesiwithgusto.com/',
    match: ['albanesi', '235 ferry'], tests: 'a dinner menu that changes and has to expire' },
  { place: 'la-bamba-mexican-restaurant-and-pasteleria', name: 'La Bamba', website: null,
    match: ['la bamba', '900 walnut'], tests: 'flyer and screenshot uploads' },
  { place: 'quadrant-book-mart-and-coffee-house', name: 'Quadrant Book Mart & Coffee House', website: null,
    facebook: 'https://www.facebook.com/QuadrantBookMartCoffeeHouse', instagram: 'thequadrantbookmart',
    match: ['quadrant'], tests: 'one-off events at a shop' },
];

const blank = p => ({
  place: p.place, name: p.name, website: p.website || null, instagram: p.instagram || null, facebook: p.facebook || null,
  feeds: p.feeds || [], match: p.match || [], tests: p.tests || '',
  permissions: {
    readPosts: { on: false, by: null, at: null },      // read their posts for events and specials
    showPhotos: { on: false, by: null, at: null },     // show their images in the app (off: facts and a link only)
    autoPublish: { on: false, by: null, at: null },    // skip review (off for everyone in the pilot)
  },
  checkEveryHours: 6, enabled: true, added: new Date().toISOString().slice(0, 10),
});

// writes the pilot entries that aren't there yet (never overwrites one that exists)
export async function seedRegistry(store) {
  let added = 0;
  for (const p of PILOT) {
    if (await store.get(`registry/${p.place}`, { type: 'json' })) continue;
    await store.setJSON(`registry/${p.place}`, blank(p)); added++;
  }
  return added;
}

export const registry = store => all(store, 'registry/').then(r => r.map(({ key, ...v }) => v));

// which registered business a calendar event belongs to, from its place id or its venue words
export function businessFor(e, reg) {
  if (e.place) { const r = reg.find(x => x.place === e.place); if (r) return r; }
  const where = String(e.where || '').toLowerCase().replace(/\s+/g, ' ');
  if (!where) return null;
  return reg.find(r => r.match.some(m => where.includes(m))) || null;
}

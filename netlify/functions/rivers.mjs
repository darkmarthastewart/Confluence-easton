// The two rivers, live: the Delaware at Easton and the Lehigh at Glendon, just above where it meets the Delaware.
// Read from NOAA's National Water Prediction Service (the river gauges are run with the USGS) and served to the app
// at /api/rivers. Netlify's CDN keeps a copy for 15 minutes; the gauges report every 15 minutes or so.

const GAUGES = [
  { id: 'delaware', name: 'Delaware', where: 'at Easton', lid: 'ESTN4' },
  { id: 'lehigh', name: 'Lehigh', where: 'at Glendon', lid: 'GLDP1' },
];
const API = 'https://api.water.noaa.gov/nwps/v1/gauges/';
const UA = 'ConfluenceEaston/1.0 (+https://confluence-easton.netlify.app)';
const ok = v => typeof v === 'number' && v > -900;

async function get(url) {
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 8000);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' }, signal: ctl.signal });
    if (!r.ok) throw new Error(url + ' ' + r.status);
    return r.json();
  } finally { clearTimeout(t); }
}

export function summarize(g, info, observed) {
  const pts = (observed.data || []).filter(d => ok(d.primary)).map(d => ({ t: Date.parse(d.validTime), stage: d.primary, flow: ok(d.secondary) ? d.secondary : null }))
    .filter(d => !Number.isNaN(d.t)).sort((a, b) => a.t - b.t);
  if (!pts.length) return null;
  const now = pts[pts.length - 1];
  const near = ms => { let best = null; for (const p of pts) if (p.t <= now.t - ms) best = p; return best; };
  const before = near(3 * 3600e3);
  const change3h = before ? +(now.stage - before.stage).toFixed(2) : null;
  const trend = change3h == null ? null : change3h > 0.05 ? 'rising' : change3h < -0.05 ? 'falling' : 'steady';
  // the last two days, one reading an hour, for the little line on the card
  const since = now.t - 48 * 3600e3, spark = [];
  let lastHour = -1;
  for (const p of pts) { if (p.t < since) continue; const h = Math.floor(p.t / 3600e3); if (h !== lastHour) { spark.push(+p.stage.toFixed(2)); lastHour = h; } }
  const cats = (info.flood && info.flood.categories) || {};
  const status = (info.status && info.status.observed) || {};
  return {
    id: g.id, name: g.name, where: g.where, gauge: info.name || g.name,
    stage: +now.stage.toFixed(2), unit: 'ft', at: new Date(now.t).toISOString(),
    flow: now.flow != null ? Math.round(now.flow * 1000) : null, // kcfs -> cubic feet a second
    change3h, trend,
    floodStage: cats.minor && ok(cats.minor.stage) ? cats.minor.stage : null,
    actionStage: cats.action && ok(cats.action.stage) ? cats.action.stage : null,
    floodCategory: status.floodCategory || null,
    spark,
    page: `https://water.noaa.gov/gauges/${g.lid}`,
  };
}

export default async () => {
  const results = await Promise.allSettled(GAUGES.map(async g => {
    const [info, observed] = await Promise.all([get(API + g.lid), get(API + g.lid + '/stageflow/observed')]);
    return summarize(g, info, observed);
  }));
  const rivers = results.map(r => r.status === 'fulfilled' ? r.value : null).filter(Boolean);
  return new Response(JSON.stringify({ updated: new Date().toISOString(), source: 'NOAA National Water Prediction Service and USGS river gauges', rivers }), {
    status: rivers.length ? 200 : 502,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=0, must-revalidate',
      'Netlify-CDN-Cache-Control': rivers.length ? 'public, durable, s-maxage=900, stale-while-revalidate=3600' : 'no-store',
    },
  });
};

export const config = { path: '/api/rivers' };

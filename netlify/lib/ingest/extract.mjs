// Reads a flyer, screenshot or caption with Claude and returns events and specials in a fixed format.
// The API key is ANTHROPIC_API_KEY, set in Netlify (or, for the pilot, injected by the session's network);
// it is only ever used here, server side.
// Spending is capped before every call: INGEST_MONTHLY_USD_CAP (default $10) and INGEST_DAILY_USD_CAP
// (default $2). At a cap this refuses to call and says so; nothing is read until the next day or month.
// The same image is never read twice (see the image hash check in the ingest function).
import Anthropic from '@anthropic-ai/sdk';
import { jsonSchemaOutputFormat } from '@anthropic-ai/sdk/helpers/json-schema';
import { eastonYmd, DAYS } from './records.mjs';

const env = k => (globalThis.Netlify && Netlify.env.get(k)) || process.env[k];
export const MODEL = () => env('INGEST_MODEL') || 'claude-opus-5-5';
// list prices, dollars per million tokens (input, output); the Batch API bills half
const PRICE = { 'claude-opus-5-5': [4, 20], 'claude-haiku-5-5': [0.1, 0.5], 'claude-sonnet-5-5': [2, 10] };
const caps = () => ({ month: Number(env('INGEST_MONTHLY_USD_CAP') || 10), day: Number(env('INGEST_DAILY_USD_CAP') || 2) });

export const costOf = (model, usage, batch = false) => {
  const [i, o] = PRICE[model] || PRICE['claude-opus-5-5'];
  const inTok = (usage.input_tokens || 0) + (usage.cache_creation_input_tokens || 0) * 1.25 + (usage.cache_read_input_tokens || 0) * 0.1;
  return ((inTok * i + (usage.output_tokens || 0) * o) / 1e6) * (batch ? 0.5 : 1);
};

export async function spend(store) {
  const month = eastonYmd().slice(0, 7), day = eastonYmd();
  const u = (await store.get(`usage/${month}`, { type: 'json' })) || { month, usd: 0, calls: 0, days: {} };
  return { u, month, day, today: (u.days[day] || { usd: 0 }).usd, caps: caps() };
}
async function record(store, model, usage, ok) {
  const { u, month, day } = await spend(store);
  const usd = costOf(model, usage);
  u.usd = +(u.usd + usd).toFixed(4); u.calls++;
  const d = u.days[day] || { usd: 0, calls: 0, failed: 0 };
  d.usd = +(d.usd + usd).toFixed(4); d.calls++; if (!ok) d.failed++;
  u.days[day] = d; u.model = model;
  await store.setJSON(`usage/${month}`, u);
  return usd;
}

const SCHEMA = {
  type: 'object', additionalProperties: false, required: ['items', 'note'],
  properties: {
    note: { type: 'string', description: 'One short line for the reviewer: what this image or text is, or why nothing was found.' },
    items: { type: 'array', items: {
      type: 'object', additionalProperties: false,
      required: ['kind', 'title', 'offer', 'details', 'dates', 'weekdays', 'start', 'end', 'until', 'price', 'free', 'happy_hour', 'confidence', 'unsure'],
      properties: {
        kind: { type: 'string', enum: ['event', 'special'] },
        title: { type: ['string', 'null'], description: 'Event name as posted, or a short name for a special.' },
        offer: { type: ['string', 'null'], description: 'For a special: what the deal is, in a few plain words.' },
        details: { type: ['string', 'null'], description: 'One short line of conditions or what to know, in your own words. Never copy long text.' },
        dates: { type: 'array', items: { type: 'string', description: 'YYYY-MM-DD' } },
        weekdays: { type: 'array', items: { type: 'string', enum: DAYS } },
        start: { type: ['string', 'null'], description: '24-hour HH:MM' },
        end: { type: ['string', 'null'], description: '24-hour HH:MM' },
        until: { type: ['string', 'null'], description: 'YYYY-MM-DD the repeat or special ends, only if the post says so' },
        price: { type: ['string', 'null'] },
        free: { type: ['boolean', 'null'] },
        happy_hour: { type: 'boolean', description: 'True only for a drink or food discount limited to posted happy-hour times.' },
        confidence: { type: 'number', description: '0 to 1: how sure you are this item is read correctly.' },
        unsure: { type: 'array', items: { type: 'string' }, description: 'Names of fields you had to guess.' },
      } } },
  },
};

const system = `You read flyers, screenshots and social posts from businesses in downtown Easton, Pennsylvania, and pull out events and specials for a local guide.
Rules:
- Only report what the image or text actually says. Never invent dates, times, prices or names. If a field is not stated, use null (or an empty list) and add its name to "unsure" if you had to guess anything.
- An event is a thing that happens at a time (music, trivia, a reading, a class). A special is an ongoing deal or menu item (a daily special, happy hour, a seasonal menu).
- Something every week, or on named weekdays, goes in "weekdays" with no dates. One-off or a few set dates go in "dates".
- Resolve words like "this Friday" or "Dec 31" against today's date. A date with no year is the next one on or after today.
- Times are 24-hour HH:MM in Easton time.
- Keep titles as the business wrote them; keep "details" to one short line in your own words.
- If there is nothing that is an event or a special, return an empty "items" list and say why in "note".`;

// image: { mediaType, base64 } or null; text: a caption or note, or null
export async function extract(store, { image, text, businessName, today = eastonYmd() }) {
  const { u, today: spentToday, caps: cap } = await spend(store);
  if (u.usd >= cap.month) return { ok: false, capped: 'month', error: `Monthly AI cap of $${cap.month} reached` };
  if (spentToday >= cap.day) return { ok: false, capped: 'day', error: `Daily AI cap of $${cap.day} reached` };
  const model = MODEL();
  const content = [];
  if (image) content.push({ type: 'image', source: { type: 'base64', media_type: image.mediaType, data: image.base64 } });
  content.push({ type: 'text', text: `Today is ${today}. Business: ${businessName || 'unknown'}.${text ? `\n\nPost text:\n${String(text).slice(0, 4000)}` : ''}\n\nList the events and specials.` });
  const client = new Anthropic({ timeout: 60_000, maxRetries: 1 });
  let res;
  try {
    res = await client.beta.messages.create({
      model, max_tokens: 4000,
      output_config: { effort: 'low', format: jsonSchemaOutputFormat(SCHEMA) },
      // if the model declines (a safety classifier false positive), the API retries on a fallback model in the same call
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      system, messages: [{ role: 'user', content }],
    });
  } catch (e) {
    const status = e instanceof Anthropic.APIError ? e.status : null;
    return { ok: false, error: status === 429 ? 'AI service is busy; try again in a minute' : status ? `AI service error ${status}` : 'AI service could not be reached', status };
  }
  const usd = await record(store, model, res.usage || {}, res.stop_reason !== 'refusal');
  if (res.stop_reason === 'refusal') return { ok: false, needsHuman: true, error: 'The AI declined to read this one', usd };
  if (res.stop_reason === 'max_tokens') return { ok: false, needsHuman: true, error: 'The AI ran out of room reading this one', usd };
  const txt = (res.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
  let out; try { out = JSON.parse(txt); } catch { return { ok: false, needsHuman: true, error: 'The AI answer was not in the expected format', usd }; }
  if (!out || !Array.isArray(out.items)) return { ok: false, needsHuman: true, error: 'The AI answer was missing its list', usd };
  return { ok: true, items: out.items.slice(0, 12), note: String(out.note || '').slice(0, 200), usd, model: res.model || model, usage: res.usage };
}

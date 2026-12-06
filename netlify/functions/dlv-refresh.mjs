// Every hour: catch up on Discover Lehigh Valley's Easton events (see netlify/lib/dlv.mjs).
import { refreshDlv } from '../lib/dlv.mjs';

export default async () => {
  const r = await refreshDlv({ budgetMs: 22000 });
  console.log(`dlv: looked at ${r.looked}, ${r.waiting} waiting, ${r.events.length} Easton events`);
};

export const config = { schedule: '@hourly' };

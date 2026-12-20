// Runs the review inbox on this computer for the development pilot, with nothing deployed:
//   node scripts/ingest-dev.mjs        then open http://localhost:8790/admin/inbox/  (password: dev)
// It serves site/ from this folder, runs netlify/functions/ingest.mjs against a local folder store
// (.ingest-dev/, never committed), and reads the live site's public data (/api/listings,
// /api/downtown-events) read-only, so duplicates are checked against what the app really shows.
// AI reading needs ANTHROPIC_API_KEY in the environment (or a network that adds it).
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.env.INGEST_STORE_DIR ||= path.join(root, '.ingest-dev');
process.env.ADMIN_PASSWORD ||= 'dev';
const LIVE = 'https://littleappleeaston.com';
const PORT = Number(process.env.PORT || 8790);
const { default: ingest } = await import(path.join(root, 'netlify/functions/ingest.mjs'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.woff2': 'font/woff2' };

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  try {
    if (url.pathname.startsWith('/api/ingest/')) {
      const chunks = []; for await (const c of req) chunks.push(c);
      const r = await ingest(new Request(url, { method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks) }), {});
      res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(Buffer.from(await r.arrayBuffer())); return;
    }
    if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/.netlify/')) { // the live site's public data, read-only
      if (req.method !== 'GET') { res.writeHead(405); res.end(); return; }
      const r = await fetch(LIVE + url.pathname + url.search);
      res.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') || 'application/octet-stream' }); res.end(Buffer.from(await r.arrayBuffer())); return;
    }
    let f = path.join(root, 'site', decodeURIComponent(url.pathname));
    if (!f.startsWith(path.join(root, 'site'))) { res.writeHead(403); res.end(); return; }
    if ((await fs.stat(f).catch(() => null))?.isDirectory()) f = path.join(f, 'index.html');
    const body = await fs.readFile(f);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); res.end(body);
  } catch (e) { res.writeHead(e.code === 'ENOENT' ? 404 : 500); res.end(String(e.code === 'ENOENT' ? 'not found' : e.message)); }
}).listen(PORT, () => console.log(`inbox: http://localhost:${PORT}/admin/inbox/  (password: ${process.env.ADMIN_PASSWORD === 'dev' ? 'dev' : 'from ADMIN_PASSWORD'})`));

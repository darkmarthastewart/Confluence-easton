// Where the pipeline keeps its data.
// On Netlify it is its own Blobs store, `ingest`, which nothing in the live app reads.
// For the development pilot, INGEST_STORE_DIR points at a folder instead, and every record is a file there,
// so the pilot never writes to the live site. Both sides answer the same small set of calls.
import { getStore } from '@netlify/blobs';
import fs from 'node:fs/promises';
import path from 'node:path';

const env = k => (globalThis.Netlify && Netlify.env.get(k)) || process.env[k];

function fileStore(dir) {
  const file = key => path.join(dir, ...String(key).split('/').map(encodeURIComponent));
  const read = async key => { try { return await fs.readFile(file(key)); } catch { return null; } };
  return {
    local: true,
    async get(key, opts = {}) {
      const b = await read(key); if (!b) return null;
      return opts.type === 'json' ? JSON.parse(b.toString('utf8')) : opts.type === 'arrayBuffer' ? b : b.toString('utf8');
    },
    async set(key, value) { await fs.mkdir(path.dirname(file(key)), { recursive: true }); await fs.writeFile(file(key), Buffer.isBuffer(value) ? value : Buffer.from(value)); },
    async setJSON(key, value) { await this.set(key, JSON.stringify(value, null, 1)); },
    async delete(key) { await fs.rm(file(key), { force: true }); },
    async list({ prefix = '' } = {}) {
      const out = [];
      const walk = async (d, parts) => {
        let names; try { names = await fs.readdir(d, { withFileTypes: true }); } catch { return; }
        for (const n of names) {
          const p = [...parts, decodeURIComponent(n.name)];
          if (n.isDirectory()) await walk(path.join(d, n.name), p); else out.push({ key: p.join('/') });
        }
      };
      await walk(dir, []);
      return { blobs: out.filter(b => b.key.startsWith(prefix)).sort((a, b) => a.key.localeCompare(b.key)) };
    },
  };
}

export const ingestStore = () => {
  const dir = env('INGEST_STORE_DIR');
  return dir ? fileStore(dir) : getStore({ name: 'ingest', consistency: 'strong' });
};

// every record under a prefix, as [{ key, ...value }]
export async function all(store, prefix) {
  const { blobs } = await store.list({ prefix });
  return (await Promise.all(blobs.map(b => store.get(b.key, { type: 'json' }).then(v => v && { key: b.key, ...v }).catch(() => null)))).filter(Boolean);
}

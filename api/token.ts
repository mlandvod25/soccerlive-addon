import type { VercelRequest, VercelResponse } from '@vercel/node';
import { seal } from '../src/crypto.js';
export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).end();
  const b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  const cfg = { iptvs: (b.iptvs || (b.iptv ? [b.iptv] : [])).slice(0, 6), tz: b.tz || 'UTC', favs: b.favs || [], sports: b.sports || [], mv: !!b.mv };
  const host = req.headers['x-forwarded-host'] || req.headers.host, t = seal(cfg);
  res.json({ url: `https://${host}/${t}/manifest.json`, stremio: `stremio://${host}/${t}/manifest.json` });
}

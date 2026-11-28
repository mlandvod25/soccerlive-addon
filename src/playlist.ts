import { createHash } from 'crypto';
import { cached } from './cache.js';
export interface Ch { name: string; group: string; id: string; url: string; n: string; src?: string }
export interface Prog { ch: string; s: number; e: number; t: string }
export const norm = (s: string) => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9 ]/g, ' ').replace(/\b(fc|cf|afc|sc|the)\b/g, ' ').replace(/\s+/g, ' ').trim();
const hash = (o: any) => createHash('sha1').update(JSON.stringify(o)).digest('hex').slice(0, 16);
const base = (h: string) => h.replace(/\/+$/, '').replace(/^(?!https?:)/, 'http://');

export function loadChannels(i: any): Promise<Ch[]> {
  return cached(`pl:${hash(i)}`, 6 * 3600, async () => {
    if (i.type === 'xtream') {
      const h = base(i.host), q = `username=${encodeURIComponent(i.user)}&password=${encodeURIComponent(i.pass)}`;
      const cats: any[] = await (await fetch(`${h}/player_api.php?${q}&action=get_live_categories`)).json().catch(() => []);
      const cm = new Map(cats.map((c: any) => [String(c.category_id), c.category_name]));
      const s: any[] = await (await fetch(`${h}/player_api.php?${q}&action=get_live_streams`)).json();
      return s.map(x => ({ name: x.name, group: cm.get(String(x.category_id)) || '', id: x.epg_channel_id || '',
        url: `${h}/live/${i.user}/${i.pass}/${x.stream_id}.m3u8`, n: norm(x.name) }));
    }
    const txt = await (await fetch(i.m3u)).text(), out: Ch[] = [];
    const lines = txt.split(/\r?\n/);
    for (let k = 0; k < lines.length; k++) {
      if (!lines[k].startsWith('#EXTINF')) continue;
      const a = lines[k], name = a.slice(a.lastIndexOf(',') + 1).trim();
      let u = k + 1; while (u < lines.length && lines[u].startsWith('#')) u++;
      if (lines[u]) out.push({ name, group: /group-title="([^"]*)"/.exec(a)?.[1] || '', id: /tvg-id="([^"]*)"/.exec(a)?.[1] || '', url: lines[u].trim(), n: norm(name) });
    }
    return out;
  });
}
const ts = (s: string, z: string) => Date.parse(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T${s.slice(8, 10)}:${s.slice(10, 12)}:${s.slice(12, 14)}${z.slice(0, 3)}:${z.slice(3)}`);
export function loadEpg(i: any): Promise<Prog[]> {
  const url = i.epg || (i.type === 'xtream' ? `${base(i.host)}/xmltv.php?username=${encodeURIComponent(i.user)}&password=${encodeURIComponent(i.pass)}` : '');
  if (!url) return Promise.resolve([]);
  return cached(`epg:${hash(url)}`, 3600, async () => {
    try {
      const x = await (await fetch(url)).text(), out: Prog[] = [], lo = Date.now() - 6 * 36e5, hi = Date.now() + 72 * 36e5;
      const re = /<programme start="(\d{14}) ([+-]\d{4})" stop="(\d{14}) ([+-]\d{4})" channel="([^"]+)">\s*<title[^>]*>([^<]*)/g;
      let m; while ((m = re.exec(x))) { const s = ts(m[1], m[2]), e = ts(m[3], m[4]); if (e > lo && s < hi) out.push({ ch: m[5], s, e, t: norm(m[6]) }); }
      return out;
    } catch { return []; }
  });
}

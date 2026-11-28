import type { VercelRequest, VercelResponse } from '@vercel/node';
import { unseal } from '../src/crypto.js';
import { getEvents, debugEvents, isLive, LEAGUES, Ev } from '../src/events.js';
import { loadChannels, loadEpg, norm } from '../src/playlist.js';
import { matchEvent } from '../src/matcher.js';

const dayLabel = (t: number, tz: string) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short' }).format(t);
const timeLabel = (t: number, tz: string) => new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', weekday: 'short' }).format(t);

function manifest(cfg: any) {
  const days = [...Array(7)].map((_, i) => dayLabel(Date.now() + i * 864e5, cfg.tz));
  const leagues = [...new Set(LEAGUES.filter(l => cfg.sports.includes(l.sport)).map(l => l.name))];
  const cat = (id: string, name: string, genres?: string[]) => ({ type: 'tv', id, name,
    extra: genres ? [{ name: 'genre', options: genres, isRequired: false }] : [] });
  return { id: 'community.mla.livesports', version: '1.0.0', name: 'MLA LIVE SPORTS',
    description: 'Event-first sports catalog matched to your own IPTV playlist.', resources: ['catalog', 'meta', 'stream'],
    types: ['tv'], idPrefixes: ['mla:'], behaviorHints: { configurable: true },
    catalogs: [cat('mla-live', 'MLA • Live Now'), cat('mla-upcoming', 'MLA • Upcoming', days), cat('mla-fav', 'MLA • My Teams'),
      cat('mla-sport', 'MLA • By Sport', cfg.sports), cat('mla-league', 'MLA • By League', leagues)] };
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json');
  try {
    const path = new URL(req.url!, 'http://x').pathname.replace(/\.json$/, '');
    const [token, resource, , rawId, rawExtra] = path.split('/').filter(Boolean).map(decodeURIComponent);
    const cfg = unseal(token);
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    if (resource === 'manifest') { res.setHeader('Cache-Control', 'max-age=300'); return res.json(manifest(cfg)); }

    if (resource === 'debug') return res.json({ sports: cfg.sports, leagues: await debugEvents(cfg.sports) });
    const events = await getEvents(cfg.sports);
    const srcs: any[] = cfg.iptvs || [cfg.iptv];
    const [lists, epgs] = await Promise.all([
      Promise.all(srcs.map(i => loadChannels(i).catch(() => []))),
      Promise.all(srcs.map(i => loadEpg(i).catch(() => []))),
    ]);
    const chs = lists.flatMap((l, k) => l.map(c => ({ ...c, src: srcs[k].label || `Playlist ${k + 1}` })));
    const epg = epgs.flat();
    const genre = rawExtra?.startsWith('genre=') ? rawExtra.slice(6) : '';

    const poster = (e: Ev) => {
      const n = matchEvent(e, chs, epg, 50).length;
      const p = new URLSearchParams({ t: e.title, l: e.league, s: e.sport, time: timeLabel(e.start, cfg.tz), live: isLive(e) ? '1' : '0', n: String(n) });
      if (e.logos[0]) p.set('h', e.logos[0]);
      if (e.logos[1]) p.set('a', e.logos[1]);
      return `https://${host}/api/poster?${p}`;
    };
    const meta = (e: Ev) => ({ id: e.id, type: 'tv', name: (isLive(e) ? '🔴 ' : '') + e.title, poster: poster(e), posterShape: 'poster',
      description: `${e.league} • ${timeLabel(e.start, cfg.tz)}${e.broadcasts.length ? '\nBroadcast: ' + e.broadcasts.join(', ') : ''}`, releaseInfo: e.league });

    if (resource === 'catalog') {
      res.setHeader('Cache-Control', rawId === 'mla-live' ? 'max-age=60' : 'max-age=300');
      let list = events.filter(e => e.state !== 'post' || isLive(e));
      if (rawId === 'mla-live') list = events.filter(isLive);
      else if (rawId === 'mla-upcoming') list = list.filter(e => !isLive(e) && e.start > Date.now() && (!genre || dayLabel(e.start, cfg.tz) === genre));
      else if (rawId === 'mla-fav') { const f = (cfg.favs as string[]).map(norm).filter(Boolean); list = list.filter(e => f.some(x => norm(`${e.title} ${e.league} ${e.teams.join(' ')}`).includes(x))); }
      else if (rawId === 'mla-sport' && genre) list = list.filter(e => e.sport === genre);
      else if (rawId === 'mla-league' && genre) list = list.filter(e => e.league === genre);
      list.sort((a, b) => +isLive(b) - +isLive(a) || a.start - b.start);
      return res.json({ metas: list.slice(0, 60).map(meta) });
    }
    const ev = events.find(e => e.id === rawId);
    if (resource === 'meta') return res.json({ meta: ev ? meta(ev) : null });
    if (resource === 'stream') {
      if (!ev) return res.json({ streams: [] });
      res.setHeader('Cache-Control', 'max-age=30');
      const streams = matchEvent(ev, chs, epg).map(m => ({
        name: `MLA ${m.hd ? 'HD' : ''}${cfg.mv ? ' [MV]' : ''}`.trim(),
        title: `${m.ch.name}${srcs.length > 1 ? ` · ${m.ch.src}` : ''}\n${m.high ? '✅ Likely match' : '❓ Possible match'}${m.eng ? '' : ' • non-English'}`,
        url: m.ch.url, behaviorHints: { notWebReady: true, bingeGroup: `mla-${ev.id}` } }));
      return res.json({ streams });
    }
    res.status(404).json({ error: 'not found' });
  } catch (e: any) { res.status(400).json({ error: String(e?.message || e) }); }
}

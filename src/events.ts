import { cached } from './cache.js';
export interface Ev {
  id: string; sport: string; league: string; title: string; teams: string[];
  start: number; state: 'pre' | 'in' | 'post'; broadcasts: string[]; logos: string[];
}
export const LEAGUES = [
  ...[['eng.1', 'Premier League'], ['esp.1', 'La Liga'], ['ger.1', 'Bundesliga'], ['ita.1', 'Serie A'], ['fra.1', 'Ligue 1'],
    ['uefa.champions', 'Champions League'], ['uefa.europa', 'Europa League'], ['usa.1', 'MLS'], ['eng.2', 'Championship'],
    ['eng.fa', 'FA Cup'], ['eng.league_cup', 'EFL Cup'], ['fifa.world', 'World Cup']].map(([c, n]) => ({ sport: 'Football', path: `soccer/${c}`, name: n })),
  { sport: 'NBA', path: 'basketball/nba', name: 'NBA' }, { sport: 'NFL', path: 'football/nfl', name: 'NFL' },
  { sport: 'MLB', path: 'baseball/mlb', name: 'MLB' }, { sport: 'NHL', path: 'hockey/nhl', name: 'NHL' },
  { sport: 'Formula 1', path: 'racing/f1', name: 'Formula 1' },
  { sport: 'Tennis', path: 'tennis/atp', name: 'ATP Tour' }, { sport: 'Tennis', path: 'tennis/wta', name: 'WTA Tour' },
];
export const SPORTS = [...new Set(LEAGUES.map(l => l.sport)), 'Cricket'];
const d8 = (x: Date) => x.toISOString().slice(0, 10).replace(/-/g, '');

type L = (typeof LEAGUES)[number];
const parse = (l: L, e: any): Ev | null => {
  try {
    const c = e.competitions?.[0], t = c?.competitors || [];
    const two = t.length === 2 && !!t[0]?.team;
    const home = t.find((x: any) => x.homeAway === 'home') || t[0], away = t.find((x: any) => x.homeAway === 'away') || t[1];
    const nm = (x: any) => x.team.shortDisplayName || x.team.displayName || x.team.name;
    const teams: string[] = two ? [home.team.displayName || nm(home), away.team.displayName || nm(away), nm(home), nm(away)] : [];
    return {
      id: `mla:${l.path.replace('/', '_')}:${e.id}`, sport: l.sport, league: l.name,
      title: two ? `${nm(home)} vs ${nm(away)}` : e.name || e.shortName, teams,
      start: Date.parse(e.date), state: e.status?.type?.state || c?.status?.type?.state || 'pre',
      broadcasts: [...(c?.broadcasts || []).flatMap((b: any) => b.names || []), ...(c?.geoBroadcasts || []).map((g: any) => g.media?.shortName)].filter(Boolean),
      logos: two ? [home.team.logo, away.team.logo].filter(Boolean) : [],
    };
  } catch { return null; }
};
async function espnGet(l: L, q: string): Promise<any[]> {
  const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${l.path}/scoreboard?${q}`, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${l.path} HTTP ${r.status}`);
  return ((await r.json()) as any).events || [];
}
async function espn(l: L): Promise<{ evs: Ev[]; n: number; err?: string }> {
  const day = (o: number) => d8(new Date(Date.now() + o * 864e5));
  let raw: any[] = [], err: string | undefined;
  try { raw = await espnGet(l, `dates=${day(-1)}-${day(7)}&limit=300`); } catch (e: any) { err = String(e.message || e); }
  if (!raw.length) { // fallback: single days (some leagues ignore ranges)
    const days = await Promise.all([0, 1, 2, 3].map(o => espnGet(l, `dates=${day(o)}`).catch((e: any) => { err = String(e.message || e); return []; })));
    raw = days.flat();
  }
  const seen = new Set<string>(), evs: Ev[] = [];
  for (const e of raw) { const v = parse(l, e); if (v && !seen.has(v.id) && !isNaN(v.start)) { seen.add(v.id); evs.push(v); } }
  return { evs, n: raw.length, err };
}
export async function debugEvents(sports: string[]) {
  const ls = LEAGUES.filter(l => sports.includes(l.sport));
  return Promise.all(ls.map(async l => { const r = await espn(l); return { league: l.name, raw: r.n, parsed: r.evs.length, err: r.err }; }));
}
async function cricket(): Promise<Ev[]> {
  const k = process.env.CRICAPI_KEY; if (!k) return [];
  try {
    const j: any = await (await fetch(`https://api.cricapi.com/v1/currentMatches?apikey=${k}&offset=0`)).json();
    return (j.data || []).map((m: any): Ev => ({
      id: `mla:cricket:${m.id}`, sport: 'Cricket', league: (m.matchType || 'Cricket').toUpperCase(),
      title: (m.teams || []).join(' vs ') || m.name, teams: m.teams || [], start: Date.parse(m.dateTimeGMT + 'Z'),
      state: m.matchEnded ? 'post' : m.matchStarted ? 'in' : 'pre', broadcasts: [], logos: (m.teamInfo || []).map((t: any) => t.img).filter(Boolean),
    }));
  } catch { return []; }
}
export async function getEvents(sports: string[]): Promise<Ev[]> {
  return cached(`ev:${sports.join(',')}`, 120, async () => {
        const all = await Promise.all([
      ...LEAGUES.filter(l => sports.includes(l.sport)).map(l => espn(l).then(r => r.evs)),
      sports.includes('Cricket') ? cricket() : Promise.resolve([]),
    ]);
    return all.flat().sort((a, b) => a.start - b.start);
  });
}
export const isLive = (e: Ev) => e.state === 'in' || (e.state === 'pre' && e.start <= Date.now() && Date.now() < e.start + 3 * 36e5);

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

async function espn(l: (typeof LEAGUES)[number], from: Date, to: Date): Promise<Ev[]> {
  try {
    const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/${l.path}/scoreboard?dates=${d8(from)}-${d8(to)}&limit=300`);
    const j: any = await r.json();
    return (j.events || []).map((e: any): Ev => {
      const c = e.competitions?.[0], t = c?.competitors || [];
      const two = t.length === 2 && t[0].team;
      const home = t.find((x: any) => x.homeAway === 'home') || t[0], away = t.find((x: any) => x.homeAway === 'away') || t[1];
      const teams = two ? [home.team.displayName, away.team.displayName] : [];
      if (two) for (const x of [home, away]) if (x.team.shortDisplayName) teams.push(x.team.shortDisplayName);
      return {
        id: `mla:${l.path.replace('/', '_')}:${e.id}`, sport: l.sport, league: l.name,
        title: two ? `${home.team.shortDisplayName || home.team.displayName} vs ${away.team.shortDisplayName || away.team.displayName}` : e.name,
        teams, start: Date.parse(e.date), state: e.status?.type?.state || 'pre',
        broadcasts: [...(c?.broadcasts || []).flatMap((b: any) => b.names || []), ...(c?.geoBroadcasts || []).map((g: any) => g.media?.shortName)].filter(Boolean),
        logos: two ? [home.team.logo, away.team.logo].filter(Boolean) : [],
      };
    });
  } catch { return []; }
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
    const from = new Date(Date.now() - 864e5), to = new Date(Date.now() + 7 * 864e5);
    const all = await Promise.all([
      ...LEAGUES.filter(l => sports.includes(l.sport)).map(l => espn(l, from, to)),
      sports.includes('Cricket') ? cricket() : Promise.resolve([]),
    ]);
    return all.flat().sort((a, b) => a.start - b.start);
  });
}
export const isLive = (e: Ev) => e.state === 'in' || (e.state === 'pre' && e.start <= Date.now() && Date.now() < e.start + 3 * 36e5);

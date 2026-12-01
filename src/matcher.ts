import { Ev } from './events.js';
import { Ch, Prog, norm } from './playlist.js';
import { broadcasterScore, isEventChannel, SPORT_KEY } from './broadcasters.js';
const BC: [string, RegExp][] = [
  ['espn', /espn/], ['tnt', /\btnt\b|bt sport/], ['nbc', /nbc|peacock|usa network/], ['cbs', /cbs|paramount/], ['fox', /fox|fs1|fs2/],
  ['abc', /\babc\b|espn/], ['nfl', /nfl|redzone/], ['mlb', /mlb/], ['nhl', /nhl/], ['sky', /sky sport/], ['bbc', /bbc/], ['itv', /itv/],
  ['amazon', /prime|amazon/], ['dazn', /dazn/], ['apple', /apple/], ['tennis', /tennis/], ['tsn', /tsn/], ['sportsnet', /sportsnet/],
  ['bein', /bein/], ['viaplay', /viaplay/], ['canal', /canal/],
];
const GEN: Record<string, RegExp> = { 'Formula 1': /f1|formula/, Tennis: /tennis|eurosport/, Cricket: /cricket|willow|star sports|ptv|ten sports/ };
const FOREIGN = /\b(es|fr|de|ar|it|pt|tr|ru|pl|nl|gr|ro|br|mx|latino|arabic|spanish|french|german|italian)\b/;
const ENG = /\b(uk|us|usa|en|eng|english|gb|ca|au)\b/, HD = /\b(hd|fhd|1080|uhd|4k)\b/;
export interface Match { ch: Ch; score: number; high: boolean; hd: boolean; eng: boolean }

export function matchEvent(ev: Ev, chs: Ch[], epg: Prog[], max = 12): Match[] {
  const teams = [...new Set(ev.teams.map(norm).filter(t => t.length > 2))];
  const pair = ev.teams.length >= 2 ? [norm(ev.teams[0]), norm(ev.teams[1])] : [];
  const has = (s: string, t: string) => s.includes(t) || t.split(' ').some(w => w.length >= 5 && s.includes(w));
  const both = (s: string) => pair.length === 2 && pair.every(t => has(s, t));
  const any = (s: string) => teams.some(t => has(s, t));
  const live = epg.filter(p => p.s <= ev.start + 36e5 && p.e >= ev.start + 6e5);
  const epgIds = new Set(live.filter(p => both(p.t)).map(p => p.ch));
  const bcs = ev.broadcasts.map(b => b.toLowerCase());
  const out: Match[] = [];
  for (const ch of chs) {
    const s = ch.n, g = norm(ch.group); let sc = 0;
    if (ch.id && epgIds.has(ch.id)) sc += 80;
    if (both(s)) sc += 90; else if (any(s)) sc += /vs|live|match|game|event|ppv/.test(s) ? 40 : 30;
    const dict = broadcasterScore(ch.name, ch.group, SPORT_KEY[ev.sport] || '');
    if (dict) sc += Math.round(20 + dict * 0.2);
    if (bcs.some(b => BC.some(([k, re]) => b.includes(k) && re.test(s)))) sc += dict ? 10 : 25;
    if (sc >= 30 && isEventChannel(ch.name) && any(s)) sc += 10;
    if (GEN[ev.sport]?.test(`${s} ${g}`)) sc += 25;
    if (sc < 30) continue;
    const txt = `${s} ${g}`, hd = HD.test(txt), eng = ENG.test(txt) || !FOREIGN.test(txt) || dict > 0;
    sc += eng ? 12 : -20;
    if (ENG.test(txt)) sc += 5;
    if (hd) sc += 8;
    out.push({ ch, score: sc, high: sc >= 70, hd, eng });
  }
  // order: high-confidence English → other English → lower-confidence / other languages
  const tier = (m: Match) => (m.high && m.eng ? 0 : m.eng ? 1 : 2);
  return out.sort((a, b) => tier(a) - tier(b) || b.score - a.score).slice(0, max);
}

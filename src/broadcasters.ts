// English-friendly sports broadcaster dictionary: [name variants, priority, sports it carries]
type B = [string[], number, string[]];
const FB = 'football', CR = 'cricket', F1 = 'f1', TN = 'tennis';
const DATA: B[] = [
  // UK / Sky / TNT
  [['sky sports main event', 'sky sports me', 'ss main event', 'sky main event'], 100, [FB, CR, F1, TN, 'nfl', 'nba']],
  [['sky sports premier league', 'sky sports pl', 'ss premier league'], 95, [FB]],
  [['sky sports football', 'ss football'], 90, [FB]],
  [['sky sports cricket', 'ss cricket'], 95, [CR]],
  [['sky sports f1', 'sky sports formula', 'ss f1'], 95, [F1]],
  [['sky sports tennis', 'ss tennis'], 90, [TN]],
  [['sky sports nfl', 'ss nfl'], 90, ['nfl']],
  [['sky sports arena', 'ss arena'], 70, [FB, 'nba', 'nhl']],
  [['sky sports action', 'ss action'], 70, [FB, 'nba']],
  [['sky sports mix', 'ss mix'], 60, [FB, CR, F1]],
  [['tnt sports 1', 'tnt sports1', 'tnts 1', 'bt sport 1'], 95, [FB, 'nba', 'nhl', TN]],
  [['tnt sports 2', 'tnt sports2', 'tnts 2', 'bt sport 2'], 90, [FB, 'nba']],
  [['tnt sports 3', 'tnt sports3', 'tnts 3', 'bt sport 3'], 85, [FB]],
  [['tnt sports 4', 'tnt sports4', 'tnts 4', 'bt sport 4'], 80, [FB]],
  [['tnt sports ultimate', 'tnts ultimate'], 85, [FB]],
  // US
  [['espn', 'espn us'], 95, ['nba', 'nfl', 'mlb', 'nhl', FB, F1, TN]],
  [['espn2', 'espn 2'], 90, ['nba', 'nfl', 'mlb', 'nhl', FB]],
  [['espnu', 'espn u'], 70, ['nba', 'nfl']],
  [['fox sports 1', 'fs1'], 90, ['nfl', 'mlb', 'nba', FB]],
  [['fox sports 2', 'fs2'], 85, ['nfl', 'mlb', 'nba']],
  [['nfl network', 'nfln'], 95, ['nfl']],
  [['nfl redzone', 'nfl red zone'], 100, ['nfl']],
  [['nba tv', 'nbatv'], 95, ['nba']],
  [['mlb network', 'mlbn'], 95, ['mlb']],
  [['nhl network', 'nhln'], 95, ['nhl']],
  [['cbs sports', 'cbssn'], 85, ['nba', 'nfl', FB]],
  [['nbc sports', 'nbcsn'], 85, ['nhl', FB, F1]],
  [['tennis channel'], 95, [TN]],
  [['acc network', 'accn'], 70, ['nba', 'nfl']],
  [['sec network', 'secn'], 70, ['nba', 'nfl']],
  [['big ten network', 'btn'], 70, ['nba', 'nfl']],
  // Cricket
  [['willow', 'willow cricket'], 100, [CR]],
  [['star sports 1', 'star sports1', 'ss1'], 90, [CR]],
  [['star sports 2', 'star sports2'], 85, [CR]],
  [['star sports select', 'star sports 3'], 80, [CR]],
  [['ptv sports'], 85, [CR]],
  [['fox cricket'], 95, [CR]],
  [['sky sport nz', 'sky sport 1 nz'], 80, [CR, FB]],
  [['super sport', 'supersport'], 85, [CR, FB]],
  [['ten sports'], 80, [CR]],
  // International English
  [['bein sports', 'beinsports', 'bein sport'], 85, [FB, TN]],
  [['dazn', 'dazn 1', 'dazn uk'], 90, [FB, 'nba', F1, TN]],
  [['premier sports 1', 'premier sports'], 80, [FB, 'nhl']],
  [['premier sports 2'], 75, [FB]],
  [['mutv'], 60, [FB]], [['lfctv', 'lfc tv'], 60, [FB]],
  // F1
  [['f1 tv', 'formula 1', 'f1 channel'], 95, [F1]],
];
const compiled = DATA.flatMap(([keys, p, sports]) =>
  keys.map(k => ({ re: new RegExp(`\\b${k.replace(/\s+/g, '\\s*')}\\b`), p, sports })));
const clean = (s: string) => s.toLowerCase().replace(/[|_.:\-]+/g, ' ').replace(/\b(hd|fhd|uhd|4k|sd|hq|hevc|h ?26[45])\b/g, '').replace(/\s+/g, ' ').trim();

export const SPORT_KEY: Record<string, string> = { Football: FB, Cricket: CR, NBA: 'nba', NFL: 'nfl', MLB: 'mlb', NHL: 'nhl', 'Formula 1': F1, Tennis: TN };
/** Best dictionary priority (0-100) for this channel if it carries the sport, else 0. */
export function broadcasterScore(name: string, group: string, sport: string): number {
  const n = clean(name), g = clean(group); let best = 0;
  for (const c of compiled) if (c.sports.includes(sport) && (c.re.test(n) || c.re.test(g))) best = Math.max(best, c.p + (c.re.test(n) ? 10 : 0));
  return best;
}
/** Channel name looks like a dedicated event / match channel. */
export const isEventChannel = (name: string) => /\b(vs|v)\b|\b(live|match|game|fixture|event|ppv)\b|\bsports?\s*\d+\b/.test(clean(name));

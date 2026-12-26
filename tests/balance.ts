/** Plays many CPU v CPU matches and prints pacing figures: `npm run balance`, or `node tests/balance.ts pro` for one level. */
import { TEAMS, type Team } from '../src/data/teams.ts';
import type { Difficulty, Match } from '../src/sim/types.ts';
import { stepMatch } from '../src/sim/match.ts';
import { newMatch } from './helpers.ts';

const MATCHES = 60;
const LONGEST_MATCH_STEPS = 60 * 60 * 20;

/** Cycles through every ordered pair of different teams. */
function pairing(seed: number): { home: Team; away: Team } {
  const count = TEAMS.length;
  const home = seed % count;
  const offset = 1 + (Math.floor(seed / count) % (count - 1));
  return { home: TEAMS[home]!, away: TEAMS[(home + offset) % count]! };
}

function playOut(match: Match): Record<string, number> {
  const counts: Record<string, number> = {};
  for (let step = 0; step < LONGEST_MATCH_STEPS && match.phase !== 'over'; step += 1) {
    stepMatch(match, []);
    for (const { kind } of match.events) counts[kind] = (counts[kind] ?? 0) + 1;
  }
  return counts;
}

const DIFFICULTIES: readonly Difficulty[] = ['rookie', 'pro', 'legend'];
const requested = DIFFICULTIES.filter((difficulty) => process.argv.includes(difficulty));

for (const difficulty of requested.length > 0 ? requested : DIFFICULTIES) {
  const totals: Record<string, number> = { minutes: 0, homeWins: 0, unfinished: 0 };
  const wins: Record<string, number> = Object.fromEntries(TEAMS.map(({ id }) => [id, 0]));
  for (let seed = 0; seed < MATCHES; seed += 1) {
    const { home, away } = pairing(seed);
    const match = newMatch({ seed, difficulty, home, away });
    for (const [kind, count] of Object.entries(playOut(match))) totals[kind] = (totals[kind] ?? 0) + count;
    const homeWon = match.teams.home.stats.goals > match.teams.away.stats.goals;
    totals.minutes! += match.elapsed / 60;
    totals.homeWins! += homeWon ? 1 : 0;
    totals.unfinished! += match.phase === 'over' ? 0 : 1;
    wins[homeWon ? home.id : away.id]! += 1;
  }
  const perMatch = Object.fromEntries(Object.entries(totals).map(([kind, total]) => [kind, +(total / MATCHES).toFixed(2)]));
  console.log(difficulty, perMatch, 'wins', wins);
}

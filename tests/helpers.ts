import { TEAMS, type Team } from '../src/data/teams.ts';
import { IDLE_PAD } from '../src/sim/controllers.ts';
import { createMatch, stepMatch } from '../src/sim/match.ts';
import type { EventKind, Match, MatchEvent, MatchSetup, PadState } from '../src/sim/types.ts';

export const team = (index: number): Team => TEAMS[index]!;

export const newMatch = (overrides: Partial<MatchSetup> = {}): Match => createMatch({
  home: team(0), away: team(1), controllerSides: [], difficulty: 'pro', seed: 1,
  rules: { goalsToWin: 5, duration: Infinity }, ...overrides,
});

export const pad = (overrides: Partial<PadState> = {}): PadState => ({ ...IDLE_PAD, ...overrides });

export function run(match: Match, seconds: number, pads: PadState[] = []): MatchEvent[] {
  const events: MatchEvent[] = [];
  for (let step = 0; step < seconds * 60; step += 1) {
    stepMatch(match, pads);
    events.push(...match.events);
  }
  return events;
}

export function runUntil(match: Match, kind: EventKind, limitSeconds = 10): MatchEvent {
  for (let step = 0; step < limitSeconds * 60; step += 1) {
    stepMatch(match, []);
    const found = match.events.find((event) => event.kind === kind);
    if (found) return found;
  }
  throw new Error(`No ${kind} within ${limitSeconds}s`);
}

/** Starts play with everybody parked out of the way, ready to stage one situation. */
export function stagedMatch(overrides: Partial<MatchSetup> = {}): Match {
  const match = newMatch(overrides);
  match.phase = 'play';
  match.nextCrateIn = Infinity;
  for (const player of match.players.filter((candidate) => !candidate.isKeeper)) {
    player.position = { x: player.side === 'home' ? -400 : 400, y: -190 + player.squadIndex * 30 };
    player.stance = 'frozen';
    player.stanceTime = Infinity;
  }
  match.ball.height = 0;
  return match;
}

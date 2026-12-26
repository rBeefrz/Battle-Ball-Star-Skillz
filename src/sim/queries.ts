import { distance, type Vec, vec } from '../core/vec.ts';
import { ITEM, PITCH, STAR_METER } from './tuning.ts';
import type { Match, MatchEvent, Player, TeamSide } from './types.ts';

export const attackDirection = (side: TeamSide): number => (side === 'home' ? 1 : -1);
export const opposite = (side: TeamSide): TeamSide => (side === 'home' ? 'away' : 'home');
export const targetGoal = (side: TeamSide): Vec => vec(attackDirection(side) * PITCH.halfLength, 0);
export const ownGoal = (side: TeamSide): Vec => targetGoal(opposite(side));

export function playerById(match: Match, id: number): Player {
  const player = match.players[id];
  if (!player) throw new Error(`No player with id ${id}`);
  return player;
}

export const ballOwner = (match: Match): Player | undefined =>
  match.ball.ownerId === undefined ? undefined : playerById(match, match.ball.ownerId);

export const hasBall = (match: Match, player: Player): boolean => match.ball.ownerId === player.id;

export const squadOf = (match: Match, side: TeamSide): Player[] => match.players.filter((player) => player.side === side);

export const outfielders = (match: Match, side: TeamSide): Player[] =>
  squadOf(match, side).filter((player) => !player.isKeeper);

export const teammates = (match: Match, player: Player): Player[] =>
  outfielders(match, player.side).filter((other) => other.id !== player.id);

export const opponents = (match: Match, player: Player): Player[] => outfielders(match, opposite(player.side));

/** Undefined while nobody is minding that goal. */
export const keeperOf = (match: Match, side: TeamSide): Player | undefined =>
  squadOf(match, side).find((player) => player.isKeeper);

export const nearestDistance = (from: Vec, players: readonly Player[]): number =>
  players.reduce((nearest, player) => Math.min(nearest, distance(from, player.position)), Infinity);

export const sortByDistance = (players: readonly Player[], to: Vec): Player[] =>
  [...players].sort((a, b) => distance(a.position, to) - distance(b.position, to));

export const isOnFeet = (player: Player): boolean => player.stance === 'active';

export function bodyScale(player: Player): number {
  if (player.titanTime > 0) return ITEM.titanScale;
  return player.shrinkTime > 0 ? ITEM.shrinkScale : 1;
}

export function emit(match: Match, event: MatchEvent): void {
  match.events.push({ ...event, at: { ...event.at } });
}

export function addStarPower(match: Match, side: TeamSide, reason: keyof typeof STAR_METER, amount = 1): void {
  const team = match.teams[side];
  const wasFull = team.starMeter >= 1;
  team.starMeter = Math.min(1, team.starMeter + STAR_METER[reason] * amount);
  if (!wasFull && team.starMeter >= 1) emit(match, { kind: 'starReady', at: match.ball.position, side });
}

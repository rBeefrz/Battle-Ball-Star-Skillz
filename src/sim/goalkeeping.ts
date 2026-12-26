import { distance } from '../core/vec.ts';
import { controllerOf } from './controllers.ts';
import { attackDirection, ballOwner, emit, hasBall, isOnFeet, keeperOf, ownGoal, sortByDistance, squadOf } from './queries.ts';
import type { Match, Player, TeamSide } from './types.ts';
import { GOAL_ZONE } from './tuning.ts';

const SIDES: readonly TeamSide[] = ['home', 'away'];

/** The first player to step into their own goal zone pulls on the gloves, and keeps them until they leave it. */
export function assignKeepers(match: Match): void {
  for (const side of SIDES) {
    const keeper = keeperOf(match, side);
    if (keeper && hasLeftZone(keeper)) keeper.isKeeper = false;
    if (keeper?.isKeeper) continue;
    const [first] = sortByDistance(squadOf(match, side).filter(isOnFeet).filter(isInOwnZone), ownGoal(side));
    if (first) putOnGloves(match, first);
  }
}

function putOnGloves(match: Match, player: Player): void {
  player.isKeeper = true;
  player.possessionTime = 0;
  player.charge = 0;
  player.brain.windup = 0;
  emit(match, { kind: 'gloves', at: player.position, side: player.side, playerId: player.id });
}

const isInOwnZone = (player: Player): boolean => isWithinZone(player, 0);

/** A little leeway stops a keeper on the edge from changing kit over and over. */
const hasLeftZone = (player: Player): boolean => player.stance !== 'dive' && !isWithinZone(player, GOAL_ZONE.leeway);

function isWithinZone({ position, side }: Player, leeway: number): boolean {
  const goal = ownGoal(side);
  return Math.abs(position.x - goal.x) < GOAL_ZONE.depth + leeway && Math.abs(position.y) < GOAL_ZONE.halfWidth + leeway;
}

/** The CPU player who looks after the goal: whoever is in it, or else whoever can get there first. */
export function isLastMan(match: Match, player: Player): boolean {
  const keeper = keeperOf(match, player.side);
  if (keeper) return keeper.id === player.id;
  const candidates = squadOf(match, player.side).filter((mate) =>
    !controllerOf(match, mate.id) && !hasBall(match, mate) && match.ball.passTargetId !== mate.id && isOnFeet(mate));
  return sortByDistance(candidates, ownGoal(player.side))[0]?.id === player.id;
}

/** The goal can be left empty only while the team is attacking in the other half. */
export function mustGuardGoal(match: Match, side: TeamSide): boolean {
  const { ball } = match;
  const sideOnTheBall = ballOwner(match)?.side ?? ball.lastTouchSide;
  return sideOnTheBall !== side || ball.position.x * attackDirection(side) < 0;
}

export function isFirstToLooseBall(match: Match, player: Player): boolean {
  const { ball } = match;
  if (ballOwner(match) || ball.isShot || ball.passTargetId !== undefined) return false;
  const gap = distance(player.position, ball.position);
  return match.players.every((other) => other.id === player.id || distance(other.position, ball.position) > gap);
}

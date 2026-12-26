import { clamp, distance, magnitude, scale, subtract, type Vec, vec } from '../core/vec.ts';
import { deflect } from './ball.ts';
import { passTo } from './kicking.ts';
import { recoverEnergy, runTowards } from './movement.ts';
import { takeBall } from './possession.ts';
import { addStarPower, attackDirection, ballOwner, emit, hasBall, nearestDistance, opponents, outfielders, ownGoal } from './queries.ts';
import type { Match, Player } from './types.ts';
import { GOAL, KEEPER, STAR_SHOT, STEP } from './tuning.ts';

/** A keeper run by the CPU. */
export function stepKeeper(match: Match, keeper: Player): void {
  recoverEnergy(keeper);
  if (keeper.stance === 'dive') return trySave(match, keeper);
  if (keeper.stance !== 'active') {
    keeper.velocity = scale(keeper.velocity, 0.85);
    return;
  }
  if (hasBall(match, keeper)) return distribute(match, keeper);
  if (isThreatenedByShot(match, keeper)) return reactToShot(match, keeper);
  moveTo(keeper, guardSpot(match, keeper));
  keeper.facing = vec(attackDirection(keeper.side), 0);
  smotherDribbler(match, keeper);
}

/** A keeper steered by a person: they do the running and diving, the gloves do the rest. */
export function assistKeeper(match: Match, keeper: Player): void {
  if (hasBall(match, keeper)) {
    if (keeper.possessionTime > KEEPER.longestHold) throwOut(match, keeper);
    return;
  }
  trySave(match, keeper);
  if (keeper.stance === 'active') smotherDribbler(match, keeper);
}

/** Dives the way the keeper is running, or else towards the ball. */
export function diveAcross(match: Match, keeper: Player): void {
  if (keeper.stance !== 'active') return;
  const isRunningAcross = Math.abs(keeper.velocity.y) > 20;
  startDive(keeper, Math.sign(isRunningAcross ? keeper.velocity.y : match.ball.position.y - keeper.position.y) || 1);
}

function distribute(match: Match, keeper: Player): void {
  moveTo(keeper, keeper.position);
  keeper.facing = vec(attackDirection(keeper.side), 0);
  if (keeper.possessionTime >= KEEPER.holdTime) throwOut(match, keeper);
}

function throwOut(match: Match, keeper: Player): void {
  const openness = (mate: Player): number => nearestDistance(mate.position, opponents(match, mate));
  const [mostOpen] = outfielders(match, keeper.side).sort((a, b) => openness(b) - openness(a));
  if (mostOpen) passTo(match, keeper, mostOpen);
}

const isThreatenedByShot = (match: Match, keeper: Player): boolean =>
  match.ball.isShot && match.ball.velocity.x * attackDirection(keeper.side) < 0;

/** Between the ball and the goal, or on the ball when it runs loose close by. */
export function guardSpot(match: Match, keeper: Player): Vec {
  const goal = ownGoal(keeper.side);
  const { ball } = match;
  const isLooseNearby = !ballOwner(match) && distance(ball.position, goal) < KEEPER.rushDistance;
  if (isLooseNearby) return ball.position;
  const ballAngle = ball.position.y / Math.max(60, Math.abs(ball.position.x - goal.x));
  return vec(
    goal.x + attackDirection(keeper.side) * KEEPER.lineOffset,
    clamp(ballAngle * KEEPER.angleCover, -1, 1) * (GOAL.halfMouth - 10),
  );
}

function moveTo(keeper: Player, target: Vec): void {
  const gap = subtract(target, keeper.position);
  const speed = Math.min(KEEPER.speed, magnitude(gap) * 12);
  runTowards(keeper, magnitude(gap) < 1 ? vec(0, 0) : scale(gap, speed / magnitude(gap)));
}

function reactToShot(match: Match, keeper: Player): void {
  const { ball } = match;
  trySave(match, keeper);
  const reaction = ball.effect === 'phantom' ? KEEPER.phantomReactionTime : KEEPER.reactionTime;
  if (ball.flightTime < reaction || !ball.isShot) return;
  const arrivalTime = Math.abs((keeper.position.x - ball.position.x) / ball.velocity.x);
  const target = vec(keeper.position.x, predictedY(match, keeper, arrivalTime));
  const gap = target.y - keeper.position.y;
  if (arrivalTime < KEEPER.diveTrigger && Math.abs(gap) > KEEPER.reach) startDive(keeper, Math.sign(gap));
  else moveTo(keeper, target);
}

function predictedY(match: Match, keeper: Player, arrivalTime: number): number {
  const { ball } = match;
  const decoy = ball.effect === 'splitter' ? keeper.splitGuess * STAR_SHOT.splitSpread * (ball.flightTime + arrivalTime) : 0;
  const landing = ball.position.y + ball.velocity.y * arrivalTime + decoy;
  return clamp(landing, -GOAL.halfMouth, GOAL.halfMouth);
}

function startDive(keeper: Player, direction: number): void {
  keeper.stance = 'dive';
  keeper.stanceTime = KEEPER.diveTime;
  keeper.velocity = vec(0, direction * KEEPER.diveSpeed);
  keeper.facing = vec(attackDirection(keeper.side), 0);
}

function trySave(match: Match, keeper: Player): void {
  const { ball } = match;
  if (!isThreatenedByShot(match, keeper) || keeper.judgedShot === ball.shotNumber) return;
  if (!canReach(match, keeper)) return;
  keeper.judgedShot = ball.shotNumber;
  if (match.random.chance(ball.saveDifficulty)) return beaten(match, keeper);
  save(match, keeper);
}

function canReach(match: Match, keeper: Player): boolean {
  const { ball } = match;
  const reach = keeper.stance === 'dive' ? KEEPER.diveReach : KEEPER.reach;
  const stride = Math.abs(ball.velocity.x) * STEP;
  return Math.abs(ball.position.x - keeper.position.x) < 6 + stride &&
    Math.abs(ball.position.y - keeper.position.y) < reach && ball.height < KEEPER.reachHeight;
}

function beaten(match: Match, keeper: Player): void {
  if (match.ball.effect === 'none') return;
  keeper.stance = 'down';
  keeper.stanceTime = KEEPER.floorTime;
  keeper.velocity = vec(-attackDirection(keeper.side) * 120, 0);
}

function save(match: Match, keeper: Player): void {
  const { ball } = match;
  match.teams[keeper.side].stats.saves += 1;
  addStarPower(match, keeper.side, 'save');
  emit(match, { kind: 'save', at: keeper.position, side: keeper.side });
  if (ball.saveDifficulty < KEEPER.catchDifficulty) takeBall(match, keeper);
  else deflect(match, keeper, 0.5);
}

function smotherDribbler(match: Match, keeper: Player): void {
  const owner = ballOwner(match);
  if (!owner || owner.side === keeper.side || owner.titanTime > 0) return;
  if (distance(match.ball.position, keeper.position) > KEEPER.reach + 4) return;
  if (!match.random.chance(KEEPER.smotherChancePerSecond * STEP)) return;
  owner.touchCooldown = 0.5;
  takeBall(match, keeper);
}

import { add, clamp, directionTo, distance, dot, magnitude, normalize, scale, subtract, type Vec, vec } from '../core/vec.ts';
import { attackDirection, addStarPower, bodyScale, emit, hasBall, opposite, squadOf, targetGoal, teammates } from './queries.ts';
import { knockDown } from './contact.ts';
import { releaseBall } from './possession.ts';
import type { Match, Player, ShotEffect } from './types.ts';
import { BALL, GOAL, PASS, PITCH, SHOT, STAR_SHOT } from './tuning.ts';

interface ShotProfile { speed: number; saveDifficulty: number; effect: ShotEffect }

const FIRE_SHOT: ShotProfile = { speed: 590, saveDifficulty: 0.8, effect: 'fire' };

const STAR_DIFFICULTY = { comet: 0.8, phantom: 0.72, splitter: 0.6, quake: 0.78, zigzag: 0.72 } as const;

export function choosePassTarget(match: Match, passer: Player, aim: Vec): Player {
  const direction = magnitude(aim) > 0 ? normalize(aim) : passer.facing;
  const score = (mate: Player): number =>
    dot(direction, directionTo(passer.position, mate.position)) -
    distance(passer.position, mate.position) * PASS.distancePenalty;
  const [best] = teammates(match, passer).sort((a, b) => score(b) - score(a));
  if (!best) throw new Error(`${passer.character.name} has nobody to pass to`);
  return best;
}

export function passTo(match: Match, passer: Player, receiver: Player): void {
  const { ball } = match;
  const lead = add(receiver.position, scale(receiver.velocity, PASS.leadTime));
  const target = vec(
    clamp(lead.x, 20 - PITCH.halfLength, PITCH.halfLength - 20),
    clamp(lead.y, 15 - PITCH.halfWidth, PITCH.halfWidth - 15),
  );
  const speed = Math.min(PASS.maxSpeed, PASS.baseSpeed + distance(ball.position, target) * PASS.speedPerPixel);
  releaseBall(match, passer, { velocity: scale(directionTo(ball.position, target), speed), climb: PASS.climb });
  if (passer.isKeeper) throwFromHands(match, distance(ball.position, target) / speed);
  ball.passTargetId = receiver.id;
  emit(match, { kind: 'pass', at: ball.position, side: passer.side });
}

/** Keepers throw over anyone standing close; the ball comes down just as it reaches its target. */
function throwFromHands({ ball }: Match, flightTime: number): void {
  const drop = PASS.throwHeight - PASS.throwLandingHeight;
  ball.height = PASS.throwHeight;
  ball.climb = (BALL.gravity * flightTime) / 2 - drop / Math.max(flightTime, 0.1);
}

export function shoot(match: Match, shooter: Player, charge: number, aimY: number): void {
  if (!hasBall(match, shooter)) return;
  const team = match.teams[shooter.side];
  const isStarShot = charge >= 1 && team.starMeter >= 1;
  const profile = isStarShot ? starProfile(shooter) : team.hasFireball ? FIRE_SHOT : regularProfile(shooter, charge);
  if (isStarShot) team.starMeter = 0;
  else team.hasFireball = false;

  launch(match, shooter, profile, aimPoint(match, shooter, aimY));
  if (profile.effect === 'none') liftShot(match, charge);
  bendStarShot(match, shooter);

  team.stats.shots += 1;
  if (!isStarShot) addStarPower(match, shooter.side, 'shot');
  emit(match, { kind: isStarShot ? 'starShot' : 'shot', at: shooter.position, side: shooter.side, playerId: shooter.id, strength: charge });
}

function regularProfile(shooter: Player, charge: number): ShotProfile {
  const { power } = shooter.character;
  const isOneTimer = shooter.possessionTime < SHOT.oneTimerWindow && charge > SHOT.quickestCharge;
  const size = bodyScale(shooter);
  return {
    speed: (SHOT.baseSpeed + charge * SHOT.speedPerCharge + power * SHOT.speedPerPower) * (0.7 + 0.3 * size),
    saveDifficulty: SHOT.baseDifficulty + charge * SHOT.difficultyPerCharge + power * SHOT.difficultyPerPower +
      (isOneTimer ? SHOT.oneTimerBonus : 0),
    effect: 'none',
  };
}

const starProfile = (shooter: Player): ShotProfile => ({
  speed: STAR_SHOT.speed,
  saveDifficulty: STAR_DIFFICULTY[shooter.character.starSkill],
  effect: shooter.character.starSkill,
});

function aimPoint(match: Match, shooter: Player, aimY: number): Vec {
  const goal = targetGoal(shooter.side);
  const error = SHOT.baseError - shooter.character.skill * SHOT.errorPerSkill;
  const corner = clamp(aimY, -1, 1) * GOAL.halfMouth * SHOT.cornerAim;
  return vec(goal.x, corner + match.random.between(-error, error));
}

function launch(match: Match, shooter: Player, profile: ShotProfile, target: Vec): void {
  const { ball } = match;
  releaseBall(match, shooter, { velocity: scale(directionTo(ball.position, target), profile.speed), climb: 0 });
  ball.isShot = true;
  ball.shotNumber += 1;
  ball.effect = profile.effect;
  ball.saveDifficulty = profile.saveDifficulty;
  ball.height = 6;
  ball.aftertouchTime = SHOT.aftertouchTime;
  const padIndex = match.controllers.findIndex((controller) => controller.playerId === shooter.id);
  ball.aftertouchPad = padIndex >= 0 ? padIndex : undefined;
  shooter.facing = normalize(ball.velocity);
  const splitGuess = match.random.pick([-1, 0, 1]);
  for (const rival of squadOf(match, opposite(shooter.side))) rival.splitGuess = splitGuess;
}

/** Lofts the ball so that it reaches the goal line under the bar. */
function liftShot(match: Match, charge: number): void {
  const { ball } = match;
  const time = timeToGoal(match);
  const climb = (BALL.gravity * time) / 2 + (charge * SHOT.liftAtFullCharge) / time;
  ball.climb = Math.min(SHOT.maxClimb, climb);
}

function timeToGoal(match: Match): number {
  const { ball } = match;
  const goalX = Math.sign(ball.velocity.x) * PITCH.halfLength;
  return Math.max(0.05, Math.abs(goalX - ball.position.x) / Math.max(1, Math.abs(ball.velocity.x)));
}

function bendStarShot(match: Match, shooter: Player): void {
  const { ball } = match;
  if (ball.effect === 'comet') {
    const swing = match.random.pick([-1, 1]) * STAR_SHOT.cometSwing;
    ball.velocity.y += swing;
    ball.curl = (-2 * swing) / timeToGoal(match);
  }
  if (ball.effect === 'quake') quake(match, shooter);
}

function quake(match: Match, source: Player): void {
  const victims = match.players.filter((player) =>
    player.side !== source.side && !player.isKeeper && distance(player.position, source.position) < STAR_SHOT.quakeRadius);
  for (const victim of victims) {
    knockDown(match, victim, { push: subtract(victim.position, source.position), stun: STAR_SHOT.quakeStun });
  }
}

export const aimYFromFacing = (player: Player): number =>
  clamp((player.position.y + player.facing.y * 120) / GOAL.halfMouth, -1, 1);

export const isGoalward = (side: Player['side'], direction: Vec): boolean => direction.x * attackDirection(side) > 0;

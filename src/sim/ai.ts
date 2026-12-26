import { add, clamp, directionTo, distance, dot, normalize, scale, subtract, type Vec, vec } from '../core/vec.ts';
import {
  attackDirection, ballOwner, hasBall, isOnFeet, nearestDistance, opponents, outfielders, ownGoal, sortByDistance, targetGoal, teammates,
} from './queries.ts';
import { isFirstToLooseBall, isLastMan, mustGuardGoal } from './goalkeeping.ts';
import { guardSpot } from './keeper.ts';
import type { Command, Difficulty, Intent, Match, Player } from './types.ts';
import { HIT, PITCH, SHOT, STEP } from './tuning.ts';

interface Temperament {
  thinkInterval: number;
  hitsPerSecond: number;
  slidesPerSecond: number;
  shootingRange: number;
  chargeAmbition: number;
  sprintBelow: number;
  pace: number;
}

const TEMPERAMENTS: Record<Difficulty, Temperament> = {
  rookie: { thinkInterval: 0.5, hitsPerSecond: 0.3, slidesPerSecond: 0.06, shootingRange: 215, chargeAmbition: 0.45, sprintBelow: 0, pace: 0.86 },
  pro: { thinkInterval: 0.3, hitsPerSecond: 0.55, slidesPerSecond: 0.2, shootingRange: 260, chargeAmbition: 0.7, sprintBelow: 0.5, pace: 0.96 },
  legend: { thinkInterval: 0.16, hitsPerSecond: 1, slidesPerSecond: 0.35, shootingRange: 290, chargeAmbition: 0.95, sprintBelow: 0.8, pace: 1 },
};

const NO_COMMAND: Command = { kind: 'none' };
const PRESSURE_DISTANCE = 48;
const BARGE_RANGE = HIT.reach * 1.65;
const SLIDE_RANGE = 98;
const ARRIVAL_DISTANCE = 8;
const KEEPER_ROOM = 170;
/** How far short of halfway the last man waits while the others attack. */
const COVER_DEPTH = 120;

export function decideIntent(match: Match, player: Player): Intent {
  player.brain.thinkIn -= STEP;
  const owner = ballOwner(match);
  if (owner && hasBall(match, player)) return attackWithBall(match, player);
  player.charge = 0;
  return withItemUse(match, player, playWithoutBall(match, player));
}

function playWithoutBall(match: Match, player: Player): Intent {
  if (isLastMan(match, player) && !isFirstToLooseBall(match, player)) return coverGoal(match, player);
  const owner = ballOwner(match);
  return owner?.side === player.side ? support(match, player, owner) : winBallBack(match, player);
}

function coverGoal(match: Match, player: Player): Intent {
  if (mustGuardGoal(match, player.side)) return moveTo(match, player, guardSpot(match, player));
  return moveTo(match, player, vec(-attackDirection(player.side) * COVER_DEPTH, match.ball.position.y * 0.3));
}

/** AI team-mates of a human always play at a steady level. */
function temperamentOf(match: Match, player: Player): Temperament {
  return TEMPERAMENTS[isHumanTeam(match, player) ? 'pro' : match.difficulty];
}

const isHumanTeam = (match: Match, player: Player): boolean =>
  match.controllers.some((controller) => controller.side === player.side);

function shouldThink(match: Match, player: Player): boolean {
  if (player.brain.thinkIn > 0) return false;
  player.brain.thinkIn = temperamentOf(match, player).thinkInterval * match.random.between(0.7, 1.3);
  return true;
}

// ---- With the ball -------------------------------------------------------

function attackWithBall(match: Match, player: Player): Intent {
  const move = dribbleDirection(match, player);
  if (player.brain.windup > 0) return { move, turbo: false, command: windUpShot(player) };
  const command = shouldThink(match, player) ? chooseAttack(match, player) : NO_COMMAND;
  return { move, turbo: wantsSprint(match, player), command };
}

function windUpShot(player: Player): Command {
  const { brain } = player;
  brain.windup -= STEP;
  player.charge = Math.min(1, player.charge + STEP / SHOT.chargeTime);
  if (brain.windup > 0) return NO_COMMAND;
  return { kind: 'shoot', charge: brain.plannedCharge, aimY: brain.plannedAimY };
}

function chooseAttack(match: Match, player: Player): Command {
  if (isInShootingRange(match, player)) {
    planShot(match, player);
    return NO_COMMAND;
  }
  if (match.teams[player.side].item && !isHumanTeam(match, player)) return { kind: 'item' };
  const outlet = bestOutlet(match, player);
  const isPressed = nearestDistance(player.position, opponents(match, player).filter(isOnFeet)) < PRESSURE_DISTANCE;
  const wantsToPass = match.random.chance(isPressed ? 0.65 : 0.12);
  return outlet && wantsToPass ? { kind: 'pass', aim: subtract(outlet.position, player.position) } : NO_COMMAND;
}

function isInShootingRange(match: Match, player: Player): boolean {
  const range = temperamentOf(match, player).shootingRange * (match.teams[player.side].starMeter >= 1 ? 1.3 : 1);
  const goal = targetGoal(player.side);
  const gap = distance(player.position, goal);
  return gap < range && (gap < range * 0.6 || match.random.chance(0.6));
}

function planShot(match: Match, player: Player): void {
  const { brain } = player;
  const ambition = temperamentOf(match, player).chargeAmbition;
  const hasStarShot = match.teams[player.side].starMeter >= 1;
  brain.plannedCharge = hasStarShot ? 1 : clamp(match.random.between(ambition - 0.35, ambition + 0.2), SHOT.quickestCharge, 0.98);
  brain.windup = brain.plannedCharge * SHOT.chargeTime;
  brain.plannedAimY = match.random.pick([-1, 1]) * match.random.between(0.35, 1);
}

function bestOutlet(match: Match, player: Player): Player | undefined {
  const forward = attackDirection(player.side);
  const score = (mate: Player): number =>
    (mate.position.x - player.position.x) * forward * 0.5 +
    Math.min(110, nearestDistance(mate.position, opponents(match, player)));
  return teammates(match, player)
    .filter(isOnFeet)
    .filter((mate) => isLaneOpen(match, player, mate))
    .sort((a, b) => score(b) - score(a))[0];
}

function isLaneOpen(match: Match, from: Player, to: Player): boolean {
  const lane = directionTo(from.position, to.position);
  const length = distance(from.position, to.position);
  return opponents(match, from).every((rival) => {
    const offset = subtract(rival.position, from.position);
    const along = dot(offset, lane);
    const isBeside = along < 0 || along > length;
    return isBeside || distance(offset, scale(lane, along)) > 22;
  });
}

function dribbleDirection(match: Match, player: Player): Vec {
  const goal = targetGoal(player.side);
  const heading = directionTo(player.position, vec(goal.x - attackDirection(player.side) * 70, goal.y));
  const dodge = opponents(match, player).filter(isOnFeet).reduce((total, rival) => {
    const gap = distance(player.position, rival.position);
    if (gap > 85) return total;
    const away = directionTo(rival.position, player.position);
    return add(total, scale(away, (85 - gap) / 60));
  }, vec(0, 0));
  const offTheBoards = vec(0, -player.position.y / PITCH.halfWidth * 0.35);
  return normalize(add(add(heading, dodge), offTheBoards));
}

const wantsSprint = (match: Match, player: Player): boolean =>
  player.energy > 1 - temperamentOf(match, player).sprintBelow;

// ---- Without the ball ----------------------------------------------------

function support(match: Match, player: Player, carrier: Player): Intent {
  const forward = attackDirection(player.side);
  const [first] = teammates(match, carrier);
  const isRunner = first?.id === player.id;
  const wing = carrier.position.y > 0 ? -1 : 1;
  const spot = isRunner
    ? vec(carrier.position.x + forward * 135, wing * 80)
    : vec(carrier.position.x - forward * 35, carrier.isKeeper ? -wing * 100 : wing * 130);
  return moveTo(match, player, keepOnside(spot));
}

const keepOnside = (spot: Vec): Vec => vec(
  clamp(spot.x, 85 - PITCH.halfLength, PITCH.halfLength - 85),
  clamp(spot.y, 25 - PITCH.halfWidth, PITCH.halfWidth - 25),
);

function winBallBack(match: Match, player: Player): Intent {
  const { ball } = match;
  if (ball.passTargetId === player.id) return moveTo(match, player, interceptPoint(match, player));
  if (ballOwner(match)?.isKeeper) return moveTo(match, player, retreatSpot(match, player));
  const chasers = outfielders(match, player.side).filter((mate) => isOnFeet(mate) && !isLastMan(match, mate));
  const rank = sortByDistance(chasers, ball.position)
    .findIndex((mate) => mate.id === player.id);
  if (rank <= 0) return press(match, player);
  return moveTo(match, player, rank === 1 ? goalSideSpot(match, player) : markingSpot(match, player));
}

const isRunningAt = (player: Player, target: Player): boolean =>
  dot(player.facing, directionTo(player.position, target.position)) > 0.85;

function press(match: Match, player: Player): Intent {
  const owner = ballOwner(match);
  const chase = moveTo(match, player, interceptPoint(match, player));
  if (!owner || owner.protection > 0) return chase;
  const gap = distance(player.position, owner.position);
  const { hitsPerSecond, slidesPerSecond } = temperamentOf(match, player);
  if (gap < BARGE_RANGE && match.random.chance(hitsPerSecond * STEP)) return { ...chase, command: { kind: 'hit' } };
  const canSlide = gap > BARGE_RANGE && gap < SLIDE_RANGE && isRunningAt(player, owner);
  if (canSlide && match.random.chance(slidesPerSecond * STEP)) return { ...chase, command: { kind: 'slide' } };
  return chase;
}

function interceptPoint(match: Match, player: Player): Vec {
  const { ball } = match;
  const lookAhead = Math.min(0.45, distance(player.position, ball.position) / 420);
  return add(ball.position, scale(ball.velocity, lookAhead));
}

const goalSideSpot = (match: Match, player: Player): Vec =>
  add(scale(match.ball.position, 0.6), scale(ownGoal(player.side), 0.4));

/** Gives an opposing keeper room to throw the ball out. */
const retreatSpot = (match: Match, player: Player): Vec => vec(
  match.ball.position.x - attackDirection(player.side) * (KEEPER_ROOM + player.squadIndex * 60),
  (player.squadIndex - 1) * 90,
);

function markingSpot(match: Match, player: Player): Vec {
  const goal = ownGoal(player.side);
  const free = opponents(match, player).filter((rival) => !hasBall(match, rival));
  const [threat] = sortByDistance(free, goal);
  return threat ? add(threat.position, scale(directionTo(threat.position, goal), 28)) : goal;
}

function moveTo(match: Match, player: Player, spot: Vec): Intent {
  const gap = distance(player.position, spot);
  const urgency = gap < ARRIVAL_DISTANCE ? 0 : temperamentOf(match, player).pace;
  return {
    move: scale(directionTo(player.position, spot), urgency),
    turbo: gap > 70 && wantsSprint(match, player),
    command: NO_COMMAND,
  };
}

function withItemUse(match: Match, player: Player, intent: Intent): Intent {
  const hasItem = match.teams[player.side].item !== undefined;
  if (!hasItem || isHumanTeam(match, player) || intent.command.kind !== 'none') return intent;
  return match.random.chance(0.5 * STEP) ? { ...intent, command: { kind: 'item' } } : intent;
}

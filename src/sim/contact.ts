import { add, directionTo, distance, dot, magnitude, normalize, scale, subtract, type Vec } from '../core/vec.ts';
import { keepInsideCage } from './movement.ts';
import { releaseBall, takeBall } from './possession.ts';
import { addStarPower, ballOwner, bodyScale, emit, hasBall, isOnFeet, opponents } from './queries.ts';
import type { Match, Player, Stance } from './types.ts';
import { BALL, BARGE, BODY, HIT, ITEM, SLIDE, STEP, SWEEP, type Tackle } from './tuning.ts';

interface Knock { push: Vec; stun: number }

export function knockDown(match: Match, victim: Player, { push, stun }: Knock): void {
  if (victim.titanTime > 0 || victim.protection > 0) return;
  const direction = normalize(push);
  if (hasBall(match, victim)) popBallLoose(match, victim, direction);
  victim.stance = 'down';
  victim.stanceTime = stun;
  victim.protection = stun + HIT.getUpProtection;
  victim.velocity = scale(direction, HIT.knockback);
  victim.charge = 0;
  victim.brain.windup = 0;
}

function popBallLoose(match: Match, victim: Player, direction: Vec): void {
  const stray = { x: match.random.between(-60, 60), y: match.random.between(-60, 60) };
  releaseBall(match, victim, { velocity: add(scale(direction, HIT.ballPopSpeed), stray), climb: HIT.ballPopClimb });
}

const TACKLES: Partial<Record<Stance, Tackle>> = { lunge: BARGE, slide: SLIDE };

export function startBarge(match: Match, player: Player): void {
  if (!isOnFeet(player)) return;
  launch(player, 'lunge', BARGE);
  emit(match, { kind: 'whiff', at: player.position, side: player.side });
}

export function startSlide(match: Match, player: Player): void {
  if (!isOnFeet(player)) return;
  launch(player, 'slide', SLIDE);
  emit(match, { kind: 'slide', at: player.position, side: player.side, playerId: player.id });
}

function launch(player: Player, stance: Stance, { duration, speed }: Tackle): void {
  player.stance = stance;
  player.stanceTime = duration;
  player.velocity = scale(player.facing, speed);
}

export function resolveContacts(match: Match): void {
  const outfield = match.players.filter((player) => !player.isKeeper);
  for (const tackler of outfield) {
    const tackle = TACKLES[tackler.stance];
    if (tackle) landTackle(match, tackler, tackle);
  }
  outfield.filter((player) => player.stance === 'slide').forEach((slider) => sweepLooseBall(match, slider));
  outfield.filter((player) => player.titanTime > 0 && isOnFeet(player)).forEach((titan) => trample(match, titan));
  pokeForBall(match);
  separateBodies(match.players);
}

function landTackle(match: Match, hitter: Player, { extraStun, recoveryAfterHit, carryOn }: Tackle): void {
  const victim = opponents(match, hitter).find((player) =>
    player.stance !== 'down' && player.protection <= 0 &&
    distance(player.position, hitter.position) < HIT.reach * bodyScale(hitter));
  if (!victim) return;
  if (victim.titanTime > 0) {
    knockDown(match, hitter, { push: directionTo(victim.position, hitter.position), stun: HIT.baseStun });
    return;
  }
  flatten(match, hitter, { victim, extraStun });
  hitter.stance = 'recover';
  hitter.stanceTime = recoveryAfterHit;
  hitter.velocity = scale(hitter.velocity, carryOn);
}

/** A slide knocks a loose ball on ahead instead of bringing it under control. */
function sweepLooseBall(match: Match, slider: Player): void {
  const { ball } = match;
  const isWithinReach = distance(slider.position, ball.position) < BALL.controlRadius * bodyScale(slider) && ball.height < SWEEP.reachHeight;
  if (ballOwner(match) || ball.isShot || slider.touchCooldown > 0 || !isWithinReach) return;
  takeBall(match, slider);
  releaseBall(match, slider, { velocity: scale(slider.facing, SWEEP.speed), climb: SWEEP.climb });
}

function trample(match: Match, titan: Player): void {
  opponents(match, titan)
    .filter((player) => player.stance !== 'down' && player.protection <= 0 && player.titanTime <= 0)
    .filter((player) => distance(player.position, titan.position) < ITEM.titanTrampleReach)
    .forEach((victim) => flatten(match, titan, { victim, extraStun: 0 }));
}

function flatten(match: Match, hitter: Player, { victim, extraStun }: { victim: Player; extraStun: number }): void {
  const { power } = hitter.character;
  knockDown(match, victim, {
    push: directionTo(hitter.position, victim.position),
    stun: HIT.baseStun + power * HIT.stunPerPower + extraStun,
  });
  match.teams[hitter.side].stats.hits += 1;
  addStarPower(match, hitter.side, 'hit');
  emit(match, { kind: 'hit', at: victim.position, side: hitter.side, strength: power / 5 });
}

/** Opponents who simply run into the ball have a small chance of nicking it. */
function pokeForBall(match: Match): void {
  const owner = ballOwner(match);
  if (!owner || owner.isKeeper || owner.titanTime > 0) return;
  const poacher = opponents(match, owner).find((player) =>
    isOnFeet(player) && player.touchCooldown <= 0 &&
    distance(player.position, match.ball.position) < BALL.pokeRadius);
  if (!poacher || !match.random.chance(BALL.pokeChancePerSecond * STEP)) return;
  owner.touchCooldown = BALL.kickerCooldown * 2;
  owner.charge = 0;
  takeBall(match, poacher);
}

function separateBodies(players: readonly Player[]): void {
  players.forEach((first, index) => {
    for (const second of players.slice(index + 1)) pushApart(first, second);
  });
  players.forEach(keepInsideCage);
}

const isDown = ({ stance }: Player): boolean => stance === 'down';
const bodyRadius = (player: Player): number => (isDown(player) ? BODY.fallenRadius : BODY.radius) * bodyScale(player);
/** Keepers hold their ground, and nobody is shoved along while lying down. */
const isImmovable = (player: Player): boolean => player.isKeeper || isDown(player);

function pushApart(first: Player, second: Player): void {
  const gap = distance(first.position, second.position);
  const overlap = bodyRadius(first) + bodyRadius(second) - gap;
  const areBothImmovable = isImmovable(first) && isImmovable(second);
  if (overlap <= 0 || areBothImmovable) return;
  const away = gap === 0 ? { x: 0, y: 1 } : directionTo(first.position, second.position);
  const firstShare = isImmovable(first) ? 0 : isImmovable(second) ? 1 : 0.5;
  first.position = add(first.position, scale(away, -overlap * firstShare));
  second.position = add(second.position, scale(away, overlap * (1 - firstShare)));
  if (isOnFeet(first) && isOnFeet(second)) stopClosingIn(first, second, { away, firstShare });
}

/** Takes away the speed at which two players run into each other, so that they jostle and slip past instead of running on the spot. */
function stopClosingIn(first: Player, second: Player, { away, firstShare }: { away: Vec; firstShare: number }): void {
  const closing = dot(subtract(first.velocity, second.velocity), away);
  if (closing <= 0) return;
  first.velocity = add(first.velocity, scale(away, -closing * firstShare));
  second.velocity = add(second.velocity, scale(away, closing * (1 - firstShare)));
}

export const isMoving = (player: Player): boolean => magnitude(player.velocity) > 12;

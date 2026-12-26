import { add, approach, clamp, limitLength, magnitude, normalize, scale, type Vec, vec } from '../core/vec.ts';
import { bodyScale, hasBall } from './queries.ts';
import type { Intent, Match, Player, Stance } from './types.ts';
import { BARGE, KEEPER, PITCH, RUN, SLIDE, STEP } from './tuning.ts';

const EDGE_MARGIN = 9;

const NEXT_STANCE: Record<Stance, { stance: Stance; time: number }> = {
  active: { stance: 'active', time: 0 },
  lunge: { stance: 'recover', time: BARGE.recoveryAfterMiss },
  slide: { stance: 'recover', time: SLIDE.recoveryAfterMiss },
  recover: { stance: 'active', time: 0 },
  down: { stance: 'active', time: 0 },
  dive: { stance: 'recover', time: KEEPER.recovery },
  frozen: { stance: 'active', time: 0 },
};

export function tickTimers(player: Player): void {
  player.protection = Math.max(0, player.protection - STEP);
  player.touchCooldown = Math.max(0, player.touchCooldown - STEP);
  player.titanTime = Math.max(0, player.titanTime - STEP);
  player.shrinkTime = Math.max(0, player.shrinkTime - STEP);
  player.magnetTime = Math.max(0, player.magnetTime - STEP);
  player.possessionTime += STEP;
  if (player.stance === 'active') return;
  player.stanceTime -= STEP;
  if (player.stanceTime > 0) return;
  const next = NEXT_STANCE[player.stance];
  player.stance = next.stance;
  player.stanceTime = next.time;
}

export function steer(match: Match, player: Player, intent: Intent): void {
  player.isSprinting = intent.turbo && player.energy > 0 && magnitude(intent.move) > 0.2 && player.stance === 'active';
  if (player.isSprinting) player.energy = Math.max(0, player.energy - RUN.energyDrain * STEP);
  else recoverEnergy(player);
  if (player.stance === 'active') runTowards(player, scale(limitLength(intent.move, 1), topSpeed(match, player)));
  else slideToHalt(player);
}

export function recoverEnergy(player: Player): void {
  player.energy = Math.min(1, player.energy + RUN.energyRecovery * STEP);
}

function topSpeed(match: Match, player: Player): number {
  const pace = RUN.baseSpeed + player.character.speed * RUN.speedPerStat;
  const sprint = player.isSprinting ? RUN.sprintFactor : 1;
  const carrying = hasBall(match, player) ? RUN.carryFactor : 1;
  const charging = player.charge > 0 ? RUN.chargeFactor : 1;
  const size = bodyScale(player) < 1 ? 0.75 : 1;
  return pace * sprint * carrying * charging * size;
}

export function runTowards(player: Player, desiredVelocity: Vec): void {
  player.velocity = approach(player.velocity, desiredVelocity, RUN.acceleration * STEP);
  if (magnitude(desiredVelocity) > 5) player.facing = normalize(desiredVelocity);
}

function slideToHalt(player: Player): void {
  if (player.stance === 'lunge' || player.stance === 'dive') return;
  const friction = player.stance === 'slide' ? SLIDE.friction : RUN.slideFriction;
  player.velocity = approach(player.velocity, vec(0, 0), friction * STEP);
}

export function advance(player: Player): void {
  player.position = add(player.position, scale(player.velocity, STEP));
  keepInsideCage(player);
}

export function keepInsideCage(player: Player): void {
  const { x, y } = player.position;
  player.position = vec(
    clamp(x, EDGE_MARGIN - PITCH.halfLength, PITCH.halfLength - EDGE_MARGIN),
    clamp(y, EDGE_MARGIN - PITCH.halfWidth, PITCH.halfWidth - EDGE_MARGIN),
  );
}

import { distance, scale, subtract, vec } from '../core/vec.ts';
import { knockDown } from './contact.ts';
import { emit, isOnFeet, opponents } from './queries.ts';
import type { ItemKind, Match, Player } from './types.ts';
import { ITEM, PITCH, STEP } from './tuning.ts';

export const ITEM_INFO: Record<ItemKind, { name: string; blurb: string }> = {
  fireball: { name: 'FIREBALL', blurb: 'NEXT SHOT BURNS' },
  titan: { name: 'TITAN', blurb: 'GROW AND TRAMPLE' },
  shrink: { name: 'SHRINK RAY', blurb: 'TINY OPPONENTS' },
  freeze: { name: 'DEEP FREEZE', blurb: 'ICE THEIR TEAM' },
  slick: { name: 'OIL SLICK', blurb: 'SLIPPERY TRAPS' },
  magnet: { name: 'MAGNET', blurb: 'PULLS IN THE BALL' },
  brick: { name: 'BRICK UP', blurb: 'WALL OFF YOUR GOAL' },
};

export const ITEM_KINDS = Object.keys(ITEM_INFO) as ItemKind[];

const ACTIVATE: Record<ItemKind, (match: Match, user: Player) => void> = {
  fireball: (match, user) => { match.teams[user.side].hasFireball = true; },
  titan: (_match, user) => { user.titanTime = ITEM.titanTime; user.shrinkTime = 0; },
  shrink: (match, user) => opponents(match, user).forEach((rival) => { rival.shrinkTime = ITEM.shrinkTime; rival.titanTime = 0; }),
  freeze: (match, user) => opponents(match, user).filter((rival) => rival.stance !== 'down').forEach(freeze),
  slick: layOil,
  magnet: (_match, user) => { user.magnetTime = ITEM.magnetTime; },
  brick: (match, user) => { match.teams[user.side].brickTime = ITEM.brickTime; },
};

function freeze(player: Player): void {
  player.stance = 'frozen';
  player.stanceTime = ITEM.freezeTime;
  player.charge = 0;
  player.brain.windup = 0;
}

function layOil(match: Match, user: Player): void {
  for (let index = 0; index < ITEM.slickCount; index += 1) {
    const offset = (index - (ITEM.slickCount - 1) / 2) * ITEM.slickSpacing;
    const trail = subtract(user.position, scale(user.facing, 26));
    match.slicks.push({ position: vec(trail.x, trail.y + offset), side: user.side, life: ITEM.slickTime });
  }
}

export function useItem(match: Match, user: Player): void {
  const team = match.teams[user.side];
  const { item } = team;
  if (!item) return;
  team.item = undefined;
  ACTIVATE[item](match, user);
  emit(match, { kind: 'itemUsed', at: user.position, side: user.side, item, playerId: user.id });
}

export function stepItems(match: Match): void {
  spawnCrates(match);
  collectCrates(match);
  slipOnOil(match);
  for (const thing of [...match.crates, ...match.slicks]) thing.life -= STEP;
  match.crates = match.crates.filter((crate) => crate.life > 0);
  match.slicks = match.slicks.filter((slick) => slick.life > 0);
  for (const team of Object.values(match.teams)) team.brickTime = Math.max(0, team.brickTime - STEP);
}

function spawnCrates(match: Match): void {
  match.nextCrateIn -= STEP;
  if (match.nextCrateIn > 0) return;
  match.nextCrateIn = match.random.between(ITEM.minGap, ITEM.maxGap);
  if (match.crates.length >= ITEM.maxCrates) return;
  const position = vec(
    match.random.between(-PITCH.halfLength * 0.6, PITCH.halfLength * 0.6),
    match.random.between(-PITCH.halfWidth * 0.8, PITCH.halfWidth * 0.8),
  );
  match.crates.push({ position, item: match.random.pick(ITEM_KINDS), life: ITEM.crateLife });
  emit(match, { kind: 'crate', at: position });
}

function collectCrates(match: Match): void {
  const runners = match.players.filter((player) => !player.isKeeper && isOnFeet(player));
  for (const crate of match.crates) {
    const collector = runners.find((player) => distance(player.position, crate.position) < ITEM.pickupRadius);
    if (!collector) continue;
    match.teams[collector.side].item = crate.item;
    crate.life = 0;
    emit(match, { kind: 'pickup', at: crate.position, side: collector.side, item: crate.item });
  }
}

function slipOnOil(match: Match): void {
  for (const slick of match.slicks) {
    const victim = match.players.find((player) =>
      player.side !== slick.side && !player.isKeeper && isOnFeet(player) && player.protection <= 0 && player.titanTime <= 0 &&
      distance(player.position, slick.position) < ITEM.slickRadius);
    if (!victim) continue;
    slick.life = 0;
    knockDown(match, victim, { push: victim.velocity, stun: ITEM.slipTime });
    emit(match, { kind: 'slip', at: victim.position, side: victim.side });
  }
}

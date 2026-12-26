import type { Vec } from '../core/vec.ts';
import type { Character, HairStyle, Kit } from '../data/teams.ts';
import { createLayer, type Ctx, outlineLayer, shade } from './canvas.ts';

export const SPRITE = { width: 44, height: 52, footX: 22, footY: 48 };
export type Pose = 'run' | 'cheer' | 'reach';

export interface Figure { character: Character; kit: Kit; facing: Vec; frame: number; pose: Pose }

interface Heading { x: number; y: number }

const OUTLINE: [number, number, number] = [24, 14, 38];
const STRIDE = [0, 3, 0, -3];
const cache = new Map<string, HTMLCanvasElement>();

export function playerSprite(figure: Figure): HTMLCanvasElement {
  const heading = snapHeading(figure.facing);
  const key = [figure.character.id, figure.kit.shirt, heading.x, heading.y, figure.frame, figure.pose].join('|');
  const cached = cache.get(key);
  if (cached) return cached;
  const ctx = createLayer(SPRITE.width, SPRITE.height);
  drawFigure(ctx, figure, heading);
  outlineLayer(ctx, OUTLINE);
  cache.set(key, ctx.canvas);
  return ctx.canvas;
}

function snapHeading({ x, y }: Vec): Heading {
  const octant = Math.round(Math.atan2(y, x) / (Math.PI / 4)) * (Math.PI / 4);
  return { x: Math.round(Math.cos(octant)), y: Math.round(Math.sin(octant)) };
}

function drawFigure(ctx: Ctx, figure: Figure, heading: Heading): void {
  const bob = figure.frame % 2;
  drawLegs(ctx, figure, heading);
  ctx.save();
  ctx.translate(0, -bob);
  if (heading.y < 0) drawArms(ctx, figure, heading);
  drawTorso(ctx, figure, heading);
  if (heading.y >= 0) drawArms(ctx, figure, heading);
  drawHead(ctx, figure.character, heading);
  ctx.restore();
}

function block(ctx: Ctx, color: string, x: number, y: number, width: number, height: number): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
}

function roundBlock(ctx: Ctx, color: string, x: number, y: number, width: number, height: number): void {
  block(ctx, color, x + 1, y, width - 2, height);
  block(ctx, color, x, y + 1, width, height - 2);
}

function drawLegs(ctx: Ctx, { character, kit, frame }: Figure, heading: Heading): void {
  const swing = STRIDE[frame]!;
  for (const side of [-1, 1]) {
    const step = swing * side;
    const x = 20 + side * (heading.x !== 0 && heading.y === 0 ? 2 : 4) + step * heading.x;
    const lift = heading.x === 0 || heading.y !== 0 ? Math.max(0, step) : Math.abs(step) > 0 && side > 0 ? 1 : 0;
    block(ctx, character.skin, x, 38, 4, 4 - Math.min(2, lift));
    block(ctx, kit.trim, x, 41 - lift, 4, 4);
    roundBlock(ctx, '#2a2238', x - 1 + Math.min(0, heading.x), 44 - lift, 6, 4);
  }
}

function drawTorso(ctx: Ctx, { kit }: Figure, heading: Heading): void {
  roundBlock(ctx, kit.shorts, 15, 34, 14, 6);
  roundBlock(ctx, kit.shirt, 14, 24, 16, 12);
  block(ctx, shade(kit.shirt, 0.75), heading.x > 0 ? 14 : 27, 26, 3, 9);
  block(ctx, kit.trim, 15, 30, 14, 2);
  if (heading.y < 0) block(ctx, kit.trim, 20, 27, 4, 7);
}

function drawArms(ctx: Ctx, { character, kit, frame, pose }: Figure, heading: Heading): void {
  const swing = STRIDE[frame]!;
  for (const side of [-1, 1]) {
    const x = side < 0 ? 10 : 30;
    if (pose !== 'run') {
      const spread = pose === 'reach' ? side * 2 : 0;
      block(ctx, kit.shirt, x + spread, 21, 4, 6);
      roundBlock(ctx, character.skin, x + spread * 2, 13, 5, 8);
      continue;
    }
    const y = 25 + (side * swing) / 1.5 * (heading.x === 0 ? 1 : 0.6);
    const reach = heading.x * side * swing * 0.7;
    roundBlock(ctx, kit.shirt, x, 25, 4, 6);
    roundBlock(ctx, character.skin, Math.round(x + reach), Math.round(y + 4), 4, 5);
  }
}

function drawHead(ctx: Ctx, character: Character, heading: Heading): void {
  const left = 13;
  const top = 7;
  roundBlock(ctx, character.skin, left, top, 18, 17);
  roundBlock(ctx, character.skin, left + 1, top - 1, 16, 19);
  block(ctx, shade(character.skin, 0.82), left + 2, top + 16, 14, 1);
  if (heading.y >= 0) drawFace(ctx, character, heading);
  HAIR[character.hairStyle](ctx, character.hair, heading);
}

function drawFace(ctx: Ctx, character: Character, heading: Heading): void {
  const center = 22 + heading.x * (heading.y === 0 ? 5 : 3);
  for (const side of [-1, 1]) {
    const x = center + side * 3 - 1;
    block(ctx, '#ffffff', x - 1, 14, 4, 5);
    block(ctx, '#1b1030', x + (heading.x > 0 ? 1 : 0), 15, 2, 3);
    block(ctx, shade(character.hair, 0.7), x - 1, 12, 4, 1);
  }
  block(ctx, shade(character.skin, 0.55), center - 2, 21, 4, 1);
}

/** Hair wraps the whole skull when we see the player from behind. */
function skullCap(ctx: Ctx, color: string, heading: Heading): void {
  roundBlock(ctx, color, 13, 5, 18, heading.y < 0 ? 14 : 6);
  if (heading.x !== 0) block(ctx, color, heading.x > 0 ? 13 : 28, 8, 3, 9);
}

const HAIR: Record<HairStyle, (ctx: Ctx, color: string, heading: Heading) => void> = {
  bald: (ctx) => block(ctx, 'rgba(255,255,255,0.55)', 17, 8, 4, 2),
  mohawk: (ctx, color, heading) => {
    roundBlock(ctx, color, 20 - heading.x, 0, 5, heading.y < 0 ? 18 : 10);
    block(ctx, shade(color, 1.3), 21 - heading.x, 1, 1, 6);
  },
  afro: (ctx, color, heading) => {
    roundBlock(ctx, color, 10, 3, 24, heading.y < 0 ? 17 : 8);
    roundBlock(ctx, color, 13, 0, 18, 10);
    block(ctx, color, 10, 8, 4, 8);
    block(ctx, color, 30, 8, 4, 8);
  },
  long: (ctx, color, heading) => {
    skullCap(ctx, color, heading);
    block(ctx, color, 12, 9, 3, 15);
    block(ctx, color, 29, 9, 3, 15);
    if (heading.y < 0) roundBlock(ctx, color, 12, 8, 20, 18);
  },
  cap: (ctx, color, heading) => {
    roundBlock(ctx, color, 12, 4, 20, heading.y < 0 ? 11 : 7);
    if (heading.y >= 0) block(ctx, shade(color, 0.72), 15 + heading.x * 6, 10, 14, 2);
  },
  spikes: (ctx, color, heading) => {
    skullCap(ctx, color, heading);
    for (const [x, y] of [[12, 3], [16, 0], [21, -1], [25, 1], [29, 4]] as const) block(ctx, color, x, y + 1, 3, 6);
  },
  bun: (ctx, color, heading) => {
    skullCap(ctx, color, heading);
    roundBlock(ctx, color, 18 - heading.x * 3, 0, 8, 7);
  },
  headband: (ctx, color, heading) => {
    skullCap(ctx, color, heading);
    block(ctx, '#ff4f6d', 13, 10, 18, 2);
  },
};

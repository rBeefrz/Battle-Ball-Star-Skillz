import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { Random } from '../core/random.ts';
import type { Character, Kit, ShirtPattern } from '../data/teams.ts';
import { type Ctx, INK, shade } from '../render/canvas.ts';
import { fontOf } from '../render/lettering.ts';
import { GOAL_ZONE, PITCH } from '../sim/tuning.ts';

type Painter = (ctx: Ctx) => void;

function paint(width: number, height: number, painter: Painter): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  painter(canvas.getContext('2d')!);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

function speckle(ctx: Ctx, count: number, colors: readonly string[], size: number): void {
  const random = new Random(count);
  const { width, height } = ctx.canvas;
  for (let index = 0; index < count; index += 1) {
    ctx.fillStyle = random.pick(colors);
    ctx.fillRect(random.between(0, width), random.between(0, height), random.between(1, size), random.between(1, size));
  }
}

export function brickTexture(repeatX: number, repeatY: number): CanvasTexture {
  const texture = paint(512, 256, (ctx) => {
    const random = new Random(12);
    ctx.fillStyle = '#a99a8a';
    ctx.fillRect(0, 0, 512, 256);
    const [brickWidth, brickHeight] = [64, 32];
    for (let row = 0; row < 8; row += 1) {
      for (let column = -1; column < 8; column += 1) {
        const x = column * brickWidth + (row % 2) * (brickWidth / 2);
        ctx.fillStyle = shade('#a34a35', random.between(0.78, 1.18));
        ctx.fillRect(x + 2, row * brickHeight + 2, brickWidth - 4, brickHeight - 4);
        ctx.fillStyle = 'rgba(255,255,255,0.09)';
        ctx.fillRect(x + 2, row * brickHeight + 2, brickWidth - 4, 3);
      }
    }
    speckle(ctx, 1500, ['rgba(60,20,15,0.25)', 'rgba(255,220,190,0.14)'], 4);
  });
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  return texture;
}

export function pavingTexture(repeatX: number, repeatY: number): CanvasTexture {
  const texture = paint(256, 256, (ctx) => {
    const random = new Random(3);
    ctx.fillStyle = '#6f6a60';
    ctx.fillRect(0, 0, 256, 256);
    for (const [x, y] of [[0, 0], [128, 0], [0, 128], [128, 128]] as const) {
      ctx.fillStyle = shade('#b5ac9b', random.between(0.9, 1.08));
      ctx.fillRect(x + 3, y + 3, 122, 122);
    }
    speckle(ctx, 900, ['rgba(70,60,50,0.2)', 'rgba(255,255,255,0.16)'], 5);
  });
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.repeat.set(repeatX, repeatY);
  return texture;
}

const LAWN_SCALE = 3;
const BLADES = 95000;

/** The whole pitch in one picture: mown stripes, worn patches, wobbly lines and the star. */
export function lawnTexture(): CanvasTexture {
  const width = PITCH.halfLength * 2 * LAWN_SCALE;
  const height = PITCH.halfWidth * 2 * LAWN_SCALE;
  return paint(width, height, (ctx) => {
    ctx.save();
    ctx.scale(LAWN_SCALE, LAWN_SCALE);
    ctx.translate(PITCH.halfLength, PITCH.halfWidth);
    mowStripes(ctx);
    wearOutPatches(ctx);
    paintStar(ctx);
    paintLines(ctx);
    ctx.restore();
    growGrass(ctx);
  });
}

const BLADE_COLORS = ['rgba(24,44,14,0.3)', 'rgba(168,190,92,0.2)', 'rgba(52,84,28,0.28)'];

/** Fine blades over everything, so that the paint looks as if it sits in the grass. */
function growGrass(ctx: Ctx): void {
  const random = new Random(26);
  const { width, height } = ctx.canvas;
  for (let blade = 0; blade < BLADES; blade += 1) {
    ctx.fillStyle = BLADE_COLORS[blade % BLADE_COLORS.length]!;
    ctx.fillRect(random.between(0, width), random.between(0, height), random.between(0.8, 1.6), random.between(3, 8));
  }
}

/** A dark spot that fades out towards its edge. */
export const softSpotTexture = (): CanvasTexture => paint(64, 64, (ctx) => {
  const fade = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  fade.addColorStop(0, 'rgba(12,24,8,0.62)');
  fade.addColorStop(1, 'rgba(12,24,8,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, 64, 64);
});

function mowStripes(ctx: Ctx): void {
  const stripes = 14;
  const stripe = (PITCH.halfLength * 2) / stripes;
  for (let index = 0; index < stripes; index += 1) {
    ctx.fillStyle = index % 2 ? '#41682a' : '#547d33';
    ctx.fillRect(-PITCH.halfLength + index * stripe, -PITCH.halfWidth, stripe + 1, PITCH.halfWidth * 2);
  }
}

function wearOutPatches(ctx: Ctx): void {
  const random = new Random(8);
  const patches = [[-PITCH.halfLength + 40, 0, 62], [PITCH.halfLength - 40, 0, 62], [0, 30, 44], [-190, -120, 30], [230, 110, 34]] as const;
  for (const [x, y, size] of patches) {
    for (let blob = 0; blob < 46; blob += 1) {
      const blobX = x + random.between(-size, size) * random.next();
      const blobY = y + random.between(-size, size) * random.next();
      const radius = random.between(5, size * 0.42);
      const fade = ctx.createRadialGradient(blobX, blobY, 0, blobX, blobY, radius);
      fade.addColorStop(0, 'rgba(112,82,50,0.3)');
      fade.addColorStop(1, 'rgba(112,82,50,0)');
      ctx.fillStyle = fade;
      ctx.fillRect(blobX - radius, blobY - radius, radius * 2, radius * 2);
    }
  }
}

function paintStar(ctx: Ctx): void {
  ctx.beginPath();
  for (let point = 0; point < 10; point += 1) {
    const reach = point % 2 ? 23 : 54;
    const angle = -Math.PI / 2 + (point * Math.PI) / 5;
    ctx.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(214,164,52,0.86)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(178,40,44,0.86)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(0, 0, 64, 0, Math.PI * 2);
  ctx.stroke();
}

function paintLines(ctx: Ctx): void {
  const { halfLength, halfWidth } = PITCH;
  ctx.strokeStyle = 'rgba(250,250,240,0.88)';
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  wobblyLine(ctx, [[-halfLength + 5, -halfWidth + 5], [halfLength - 5, -halfWidth + 5], [halfLength - 5, halfWidth - 5], [-halfLength + 5, halfWidth - 5], [-halfLength + 5, -halfWidth + 5]]);
  wobblyLine(ctx, [[0, -halfWidth + 5], [0, -64]]);
  wobblyLine(ctx, [[0, 64], [0, halfWidth - 5]]);
  for (const side of [-1, 1]) {
    const line = side * (halfLength - 5);
    const depth = side * (halfLength - GOAL_ZONE.depth);
    const reach = GOAL_ZONE.halfWidth;
    wobblyLine(ctx, [[line, -reach], [depth, -reach], [depth, reach], [line, reach]]);
  }
}

function wobblyLine(ctx: Ctx, points: readonly (readonly [number, number])[]): void {
  const random = new Random(points.length * 31);
  ctx.beginPath();
  points.forEach(([x, y], index) => {
    const from = points[index - 1];
    if (!from) return ctx.moveTo(x, y);
    const steps = Math.ceil(Math.hypot(x - from[0], y - from[1]) / 24);
    for (let step = 1; step <= steps; step += 1) {
      const wobble = step === steps ? 0 : random.between(-1.3, 1.3);
      ctx.lineTo(from[0] + ((x - from[0]) * step) / steps + wobble, from[1] + ((y - from[1]) * step) / steps + wobble);
    }
  });
  ctx.stroke();
}

const SHIRT_WIDTH = 512;
const SHIRT_HEIGHT = 256;

/** Rises from one hip to the other shoulder; `place` puts it on the chest or mirrors it onto the back. */
function paintSash(ctx: Ctx, place: (x: number) => number): void {
  ctx.beginPath();
  for (const [x, y] of [[150, 256], [226, 256], [378, 40], [310, 40]] as const) ctx.lineTo(place(x), y);
  ctx.fill();
}

/** Wraps right round the torso; the middle of the picture is the player's chest. */
const SHIRT_PAINTERS: Record<ShirtPattern, Painter> = {
  stripe: (ctx) => ctx.fillRect(0, 96, SHIRT_WIDTH, 44),
  hoops: (ctx) => { ctx.fillRect(0, 112, SHIRT_WIDTH, 13); ctx.fillRect(0, 133, SHIRT_WIDTH, 13); },
  sash: (ctx) => {
    paintSash(ctx, (x) => x);
    paintSash(ctx, (x) => SHIRT_WIDTH * 1.5 - x);
    paintSash(ctx, (x) => SHIRT_WIDTH * 0.5 - x);
  },
};

/** A V-neck: skin showing inside a trimmed edge. */
function paintCollar(ctx: Ctx, trim: string, skin: string): void {
  const middle = SHIRT_WIDTH / 2;
  ctx.beginPath();
  for (const [x, y] of [[-46, 0], [-46, 38], [0, 82], [46, 38], [46, 0]] as const) ctx.lineTo(middle + x, y);
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.strokeStyle = trim;
  ctx.lineWidth = 7;
  ctx.stroke();
}

const SHIRT_SHARPNESS = 2;
const SIDE_SEAMS = [SHIRT_WIDTH * 0.25, SHIRT_WIDTH * 0.75];
const HEM = SHIRT_HEIGHT - 14;

/** Dark seams down the sides, with rows of stitches along the hem and the collar. */
function paintStitching(ctx: Ctx): void {
  const middle = SHIRT_WIDTH / 2;
  ctx.strokeStyle = 'rgba(20,8,24,0.38)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const seam of SIDE_SEAMS) { ctx.moveTo(seam, 30); ctx.lineTo(seam, SHIRT_HEIGHT); }
  ctx.moveTo(0, HEM + 5);
  ctx.lineTo(SHIRT_WIDTH, HEM + 5);
  ctx.stroke();
  ctx.setLineDash([5, 3]);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255,240,225,0.5)';
  ctx.beginPath();
  ctx.moveTo(0, HEM);
  ctx.lineTo(SHIRT_WIDTH, HEM);
  for (const [x, y] of [[-55, 0], [-55, 42], [0, 94], [55, 42], [55, 0]] as const) {
    if (y === 0 && x < 0) ctx.moveTo(middle + x, y);
    else ctx.lineTo(middle + x, y);
  }
  ctx.stroke();
  ctx.setLineDash([]);
}

const NUMBER = { size: 92, bottom: 188, narrowing: 0.74 };

/** The back of the shirt is where the two ends of the picture meet, so each end gets half of the number. */
function paintNumber(ctx: Ctx, number: number): void {
  ctx.font = fontOf(NUMBER.size);
  ctx.textAlign = 'center';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 15;
  ctx.strokeStyle = INK;
  ctx.fillStyle = '#ffffff';
  for (const back of [0, SHIRT_WIDTH]) {
    ctx.save();
    ctx.translate(back, NUMBER.bottom);
    ctx.scale(NUMBER.narrowing, 1);
    ctx.strokeText(String(number), 0, 0);
    ctx.fillText(String(number), 0, 0);
    ctx.restore();
  }
}

export const shirtTexture = (kit: Kit, { skin, number }: Character): CanvasTexture => paint(SHIRT_WIDTH * SHIRT_SHARPNESS, SHIRT_HEIGHT * SHIRT_SHARPNESS, (ctx) => {
  ctx.scale(SHIRT_SHARPNESS, SHIRT_SHARPNESS);
  ctx.fillStyle = kit.shirt;
  ctx.fillRect(0, 0, SHIRT_WIDTH, SHIRT_HEIGHT);
  ctx.fillStyle = kit.trim;
  SHIRT_PAINTERS[kit.pattern ?? 'stripe'](ctx);
  paintCollar(ctx, kit.trim, skin);
  paintStitching(ctx);
  paintNumber(ctx, number);
});

/** Uneven muddy streaks that thin out at both ends and along the edges. */
export const skidTexture = (): CanvasTexture => paint(64, 256, (ctx) => {
  const random = new Random(21);
  for (let streak = 0; streak < 46; streak += 1) {
    const fromMiddle = random.between(-1, 1) * random.next();
    const length = random.between(70, 230) * (1 - Math.abs(fromMiddle) * 0.5);
    ctx.fillStyle = random.pick(['rgba(84,60,32,0.3)', 'rgba(110,80,46,0.28)', 'rgba(60,72,30,0.25)']);
    ctx.fillRect(32 + fromMiddle * 28, random.between(0, 256 - length), random.between(2, 6), length);
  }
});

export const ballTexture = (): CanvasTexture => paint(256, 128, (ctx) => {
  ctx.fillStyle = '#fbfbf7';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#20202a';
  const spots = [[0, 64], [51, 40], [102, 64], [153, 40], [204, 64], [256, 64], [25, 92], [128, 96], [230, 92], [76, 14], [179, 14]] as const;
  for (const [x, y] of spots) {
    ctx.beginPath();
    for (let corner = 0; corner < 5; corner += 1) {
      ctx.lineTo(x + Math.cos((corner * Math.PI * 2) / 5) * 13, y + Math.sin((corner * Math.PI * 2) / 5) * 13);
    }
    ctx.fill();
  }
});

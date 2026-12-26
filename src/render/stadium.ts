import { Random } from '../core/random.ts';
import { GOAL, PITCH } from '../sim/tuning.ts';
import type { Match, TeamSide } from '../sim/types.ts';
import { createLayer, type Ctx, fillEllipse, shade } from './canvas.ts';
import { drawText } from './pixelFont.ts';

/** How far the drawn arena reaches beyond the pitch on each side. */
export const SURROUND = { side: 96, top: 118, bottom: 46 };

const BOARD_HEIGHT = 20;
const STRIPES = 12;
const LINE = 'rgba(240,255,230,0.75)';
const ADVERTS = ['BONCE COLA', 'KRUNCH-O', 'SHIN & SONS', 'TURBO TEA', 'NO REF NO RULES', 'PIE LAB', 'BOOT BARN'];
const SKINS = ['#f1bd91', '#c98a5b', '#7a4a2e', '#ffd2ad', '#5b3524'];

const width = (PITCH.halfLength + SURROUND.side) * 2;
const height = PITCH.halfWidth * 2 + SURROUND.top + SURROUND.bottom;
const originX = PITCH.halfLength + SURROUND.side;
const originY = PITCH.halfWidth + SURROUND.top;

export interface Stadium { crowdFrames: readonly HTMLCanvasElement[]; ground: HTMLCanvasElement; frontBoards: HTMLCanvasElement }

export function buildStadium(homeColor: string, awayColor: string): Stadium {
  return {
    crowdFrames: [0, 1].map((frame) => buildCrowd(frame, [homeColor, awayColor])),
    ground: buildGround(),
    frontBoards: buildFrontBoards(),
  };
}

export function drawStadium(ctx: Ctx, stadium: Stadium, crowdFrame: number): void {
  ctx.drawImage(stadium.crowdFrames[crowdFrame % 2]!, -originX, -originY);
  ctx.drawImage(stadium.ground, -originX, -originY);
}

export const drawFrontBoards = (ctx: Ctx, stadium: Stadium): void =>
  ctx.drawImage(stadium.frontBoards, -originX, PITCH.halfWidth - 6);

function buildCrowd(frame: number, colors: readonly [string, string]): HTMLCanvasElement {
  const ctx = createLayer(width, height);
  const random = new Random(99);
  ctx.fillStyle = '#1a1030';
  ctx.fillRect(0, 0, width, height);
  for (let y = 4; y < height; y += 11) {
    ctx.fillStyle = y % 2 ? '#2b1c49' : '#241640';
    ctx.fillRect(0, y + 6, width, 5);
    for (let x = random.between(0, 8); x < width; x += random.between(9, 13)) {
      drawFan(ctx, { x: Math.floor(x), y, frame, shirt: fanShirt(x, colors, random), random });
    }
  }
  return ctx.canvas;
}

function fanShirt(x: number, [home, away]: readonly [string, string], random: Random): string {
  if (random.chance(0.25)) return random.pick(['#f5f0e0', '#59607a', '#ffe14a']);
  return x < width / 2 ? home : away;
}

interface Fan { x: number; y: number; frame: number; shirt: string; random: Random }

function drawFan(ctx: Ctx, { x, y, frame, shirt, random }: Fan): void {
  const isJumping = random.chance(0.5) === (frame === 0);
  const top = y - (isJumping ? 2 : 0);
  const skin = random.pick(SKINS);
  ctx.fillStyle = shade(shirt, 0.72);
  ctx.fillRect(x, top + 5, 8, 6);
  ctx.fillStyle = shade(skin, 0.85);
  ctx.fillRect(x + 1, top, 6, 6);
  if (isJumping) {
    ctx.fillRect(x - 1, top - 1, 2, 6);
    ctx.fillRect(x + 7, top - 1, 2, 6);
  }
  ctx.fillStyle = random.pick(['#2a1a14', '#5a3420', '#e8b04a', '#1a1220']);
  ctx.fillRect(x + 1, top - 1, 6, 2);
}

function buildGround(): HTMLCanvasElement {
  const ctx = createLayer(width, height);
  ctx.translate(originX, originY);
  drawTurf(ctx);
  drawMarkings(ctx);
  drawBackBoards(ctx);
  drawEndBoards(ctx);
  return ctx.canvas;
}

function drawTurf(ctx: Ctx): void {
  const { halfLength, halfWidth } = PITCH;
  const stripe = (halfLength * 2) / STRIPES;
  const random = new Random(5);
  for (let index = 0; index < STRIPES; index += 1) {
    ctx.fillStyle = index % 2 ? '#3f9b3a' : '#4aab42';
    ctx.fillRect(-halfLength + index * stripe, -halfWidth, stripe, halfWidth * 2);
  }
  for (let tuft = 0; tuft < 2600; tuft += 1) {
    ctx.fillStyle = random.chance(0.5) ? 'rgba(20,80,30,0.28)' : 'rgba(190,240,120,0.22)';
    ctx.fillRect(Math.floor(random.between(-halfLength, halfLength)), Math.floor(random.between(-halfWidth, halfWidth)), 2, 1);
  }
}

function drawMarkings(ctx: Ctx): void {
  const { halfLength, halfWidth } = PITCH;
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 2;
  ctx.strokeRect(-halfLength + 1, -halfWidth + 1, halfLength * 2 - 2, halfWidth * 2 - 2);
  ctx.beginPath();
  ctx.moveTo(0, -halfWidth);
  ctx.lineTo(0, halfWidth);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, 66, 58, 0, 0, Math.PI * 2);
  ctx.stroke();
  drawStar(ctx, 40);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(side * halfLength, 0, 105, 98, 0, 0, Math.PI * 2);
    ctx.save();
    ctx.clip();
    ctx.fillStyle = side < 0 ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.07)';
    ctx.fillRect(-halfLength, -halfWidth, halfLength * 2, halfWidth * 2);
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.restore();
  }
}

function drawStar(ctx: Ctx, radius: number): void {
  ctx.beginPath();
  for (let point = 0; point < 10; point += 1) {
    const reach = point % 2 ? radius * 0.45 : radius;
    const angle = -Math.PI / 2 + (point * Math.PI) / 5;
    ctx.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach * 0.88);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(255,225,74,0.4)';
  ctx.fill();
}

function drawBackBoards(ctx: Ctx): void {
  const top = -PITCH.halfWidth - BOARD_HEIGHT;
  drawAdverts(ctx, top, 0);
  ctx.fillStyle = 'rgba(180,220,255,0.16)';
  ctx.fillRect(-PITCH.halfLength, top - 22, PITCH.halfLength * 2, 22);
  ctx.fillStyle = 'rgba(220,240,255,0.5)';
  for (let x = -PITCH.halfLength; x <= PITCH.halfLength; x += 75) ctx.fillRect(x, top - 22, 2, 22);
  ctx.fillRect(-PITCH.halfLength, top - 22, PITCH.halfLength * 2, 1);
}

function drawAdverts(ctx: Ctx, top: number, offset: number): void {
  const panel = (PITCH.halfLength * 2) / 6;
  const colors = ['#e8372c', '#ffe14a', '#2f6bff', '#f5f0e0', '#6f3fd1', '#ff8a1f'];
  for (let index = 0; index < 6; index += 1) {
    const x = -PITCH.halfLength + index * panel;
    const color = colors[(index + offset) % colors.length]!;
    ctx.fillStyle = color;
    ctx.fillRect(x, top, panel, BOARD_HEIGHT);
    ctx.fillStyle = shade(color, 0.65);
    ctx.fillRect(x, top + BOARD_HEIGHT - 4, panel, 4);
    ctx.fillRect(x + panel - 1, top, 1, BOARD_HEIGHT);
    const isPale = color === '#ffe14a' || color === '#f5f0e0';
    drawText(ctx, ADVERTS[(index + offset) % ADVERTS.length]!, x + panel / 2, top + 5, { align: 'center', color: isPale ? '#2a1238' : '#ffffff' });
  }
}

function drawEndBoards(ctx: Ctx): void {
  for (const side of [-1, 1]) {
    const x = side < 0 ? -PITCH.halfLength - 8 : PITCH.halfLength;
    for (const [from, to] of [[-PITCH.halfWidth - BOARD_HEIGHT, -GOAL.halfMouth], [GOAL.halfMouth, PITCH.halfWidth]] as const) {
      ctx.fillStyle = '#f5f0e0';
      ctx.fillRect(x, from, 8, to - from);
      ctx.fillStyle = '#e8372c';
      for (let y = from; y < to; y += 24) ctx.fillRect(x, y, 8, Math.min(12, to - y));
    }
    ctx.fillStyle = '#2d6e2f';
    ctx.fillRect(side < 0 ? -PITCH.halfLength - GOAL.depth : PITCH.halfLength, -GOAL.halfMouth, GOAL.depth, GOAL.halfMouth * 2);
  }
}

function buildFrontBoards(): HTMLCanvasElement {
  const ctx = createLayer(width, SURROUND.bottom + 6);
  ctx.translate(originX, 0);
  drawAdverts(ctx, 6, 3);
  return ctx.canvas;
}

// ---- Goals ---------------------------------------------------------------

export function drawGoalBack(ctx: Ctx, side: TeamSide): void {
  const direction = side === 'home' ? -1 : 1;
  const line = direction * PITCH.halfLength;
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  const left = Math.min(line, line + direction * GOAL.depth);
  ctx.fillRect(left, -GOAL.halfMouth - GOAL.height, GOAL.depth, GOAL.halfMouth * 2 + GOAL.height);
  ctx.fillStyle = 'rgba(255,255,255,0.42)';
  for (let x = 0; x <= GOAL.depth; x += 6) ctx.fillRect(left + x, -GOAL.halfMouth - GOAL.height, 1, GOAL.halfMouth * 2 + GOAL.height);
  for (let y = -GOAL.halfMouth - GOAL.height; y <= GOAL.halfMouth; y += 6) ctx.fillRect(left, y, GOAL.depth, 1);
  drawPost(ctx, line, -GOAL.halfMouth);
}

export function drawGoalFront(ctx: Ctx, match: Match, side: TeamSide): void {
  const line = (side === 'home' ? -1 : 1) * PITCH.halfLength;
  if (match.teams[side].brickTime > 0) drawBrickWall(ctx, line, match.teams[side].brickTime);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(line - 2, -GOAL.halfMouth - GOAL.height, 4, GOAL.halfMouth * 2);
  ctx.fillStyle = '#b9c3d8';
  ctx.fillRect(line + 1, -GOAL.halfMouth - GOAL.height, 1, GOAL.halfMouth * 2);
  drawPost(ctx, line, GOAL.halfMouth);
}

function drawPost(ctx: Ctx, x: number, y: number): void {
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  fillEllipse(ctx, x, y, 5, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - 2, y - GOAL.height, 4, GOAL.height);
  ctx.fillStyle = '#b9c3d8';
  ctx.fillRect(x + 1, y - GOAL.height, 1, GOAL.height);
}

function drawBrickWall(ctx: Ctx, line: number, timeLeft: number): void {
  if (timeLeft < 1.5 && Math.floor(timeLeft * 10) % 2) return;
  const top = -GOAL.halfMouth - GOAL.height;
  ctx.fillStyle = '#d8c3a5';
  ctx.fillRect(line - 6, top, 12, GOAL.halfMouth * 2 + GOAL.height);
  for (let row = 0; top + row * 8 < GOAL.halfMouth; row += 1) {
    ctx.fillStyle = row % 2 ? '#b2532f' : '#c9653c';
    ctx.fillRect(line - 6, top + row * 8, row % 2 ? 7 : 4, 7);
    ctx.fillRect(line + (row % 2 ? 2 : -1), top + row * 8, row % 2 ? 4 : 7, 7);
  }
}

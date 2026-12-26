import { type Ctx, INK, shade } from './canvas.ts';

export interface Box { x: number; y: number; width: number; height: number; lean?: number }

const OUTLINE = 1.6;
const ROUNDEST_CORNER = 6;
const TRACK_COLOR = '#3b2a5c';
const STAR_POINTS = 5;
const STAR_WAIST = 0.5;

/** A glossy rounded plate with a dark outline. */
export function drawPanel(ctx: Ctx, box: Box, color: string): void {
  tracePlate(ctx, box, OUTLINE);
  ctx.fillStyle = INK;
  ctx.fill();
  const paint = ctx.createLinearGradient(0, box.y, 0, box.y + box.height);
  paint.addColorStop(0, shade(color, 1.4));
  paint.addColorStop(0.48, shade(color, 1.12));
  paint.addColorStop(0.5, color);
  paint.addColorStop(1, shade(color, 0.78));
  tracePlate(ctx, box, 0);
  ctx.fillStyle = paint;
  ctx.fill();
}

/** A bar that fills from the left; `share` runs from 0 to 1. */
export function drawMeter(ctx: Ctx, box: Box, { share, color }: { share: number; color: string }): void {
  drawPanel(ctx, box, TRACK_COLOR);
  if (share <= 0) return;
  const slack = Math.abs(box.lean ?? 0) * box.height;
  ctx.save();
  tracePlate(ctx, box, 0);
  ctx.clip();
  const paint = ctx.createLinearGradient(0, box.y, 0, box.y + box.height);
  paint.addColorStop(0, shade(color, 1.4));
  paint.addColorStop(1, shade(color, 0.85));
  ctx.fillStyle = paint;
  ctx.fillRect(box.x - slack, box.y, (box.width + slack * 2) * share, box.height);
  ctx.restore();
}

export function drawStar(ctx: Ctx, { x, y, radius }: { x: number; y: number; radius: number }, color: string): void {
  ctx.beginPath();
  for (let corner = 0; corner < STAR_POINTS * 2; corner += 1) {
    const reach = corner % 2 === 0 ? radius : radius * STAR_WAIST;
    const angle = (corner / STAR_POINTS - 0.5) * Math.PI;
    ctx.lineTo(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach);
  }
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = OUTLINE * 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
}

function tracePlate(ctx: Ctx, { x, y, width, height, lean = 0 }: Box, border: number): void {
  const corner = Math.min(ROUNDEST_CORNER, height / 3) + border;
  ctx.save();
  ctx.translate(x + width / 2, y + height / 2);
  ctx.transform(1, 0, lean, 1, 0, 0);
  ctx.beginPath();
  ctx.roundRect(-width / 2 - border, -height / 2 - border, width + border * 2, height + border * 2, corner);
  ctx.restore();
}

import { distance, type Vec } from '../core/vec.ts';
import { STICK, TOUCH_BUTTONS, type TouchButton, type TouchControls } from '../input/touch.ts';
import { type Ctx, INK } from '../render/canvas.ts';
import { drawItemIcon } from '../render/icons.ts';
import { drawText } from '../render/lettering.ts';
import { sideControlsBall } from '../sim/controllers.ts';
import { playerById } from '../sim/queries.ts';
import type { Controller, Match } from '../sim/types.ts';

const RESTING_STICK: Vec = { x: 88, y: 284 };
const KNOB_RADIUS = 17;
const PAUSE = { x: 617, y: 26, radius: 14, reach: 26 };
const FAINT = 0.45;
const COLORS = { shoot: '#e8372c', pass: '#2f7fe0', item: '#6a4bc4', stick: '#ffffff', turbo: '#ffc21a', pause: '#33234f' };

export const isPauseButton = (at: Vec): boolean => distance(at, PAUSE) <= PAUSE.reach;

export function drawTouchControls(ctx: Ctx, touch: TouchControls, match: Match): void {
  drawPauseButton(ctx);
  const [controller] = match.controllers;
  if (!controller) return;
  drawStick(ctx, touch);
  const isAttacking = sideControlsBall(match, controller.side);
  drawButton(ctx, touch, 'pass', isAttacking ? 'PASS' : 'SWITCH');
  drawButton(ctx, touch, 'shoot', isAttacking ? 'SHOOT' : tackleLabel(match, controller));
  const { item } = match.teams[controller.side];
  if (!item) return;
  drawButton(ctx, touch, 'item', '');
  drawItemIcon(ctx, item, TOUCH_BUTTONS.item.x, TOUCH_BUTTONS.item.y, 28);
}

const tackleLabel = (match: Match, { playerId }: Controller): string => (playerById(match, playerId).isKeeper ? 'DIVE' : 'HIT');

function drawStick(ctx: Ctx, { stick }: TouchControls): void {
  const { base, thumb } = stick ?? { base: RESTING_STICK, thumb: RESTING_STICK };
  const isTurbo = distance(base, thumb) > STICK.turbo;
  ctx.save();
  ctx.globalAlpha = stick ? 0.8 : FAINT;
  strokeRing(ctx, base, STICK.turbo, isTurbo ? COLORS.turbo : COLORS.stick);
  fillDisc(ctx, thumb, KNOB_RADIUS, isTurbo ? COLORS.turbo : COLORS.stick);
  ctx.restore();
}

function drawButton(ctx: Ctx, touch: TouchControls, button: TouchButton, label: string): void {
  const { x, y, radius } = TOUCH_BUTTONS[button];
  const size = radius * 0.34;
  ctx.save();
  ctx.globalAlpha = touch.isHeld(button) ? 1 : 0.7;
  fillDisc(ctx, { x, y }, touch.isHeld(button) ? radius * 0.92 : radius, COLORS[button]);
  ctx.globalAlpha = 1;
  drawText(ctx, label, x, y - size / 2, { size, align: 'center' });
  ctx.restore();
}

function drawPauseButton(ctx: Ctx): void {
  fillDisc(ctx, PAUSE, PAUSE.radius, COLORS.pause);
  ctx.fillStyle = COLORS.stick;
  for (const side of [-1, 1]) ctx.fillRect(PAUSE.x + side * 3.5 - 1.5, PAUSE.y - 5.5, 3, 11);
}

function fillDisc(ctx: Ctx, { x, y }: Vec, radius: number, color: string): void {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = INK;
  ctx.stroke();
}

function strokeRing(ctx: Ctx, { x, y }: Vec, radius: number, color: string): void {
  for (const [lineWidth, strokeStyle] of [[6, INK], [3, color]] as const) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    Object.assign(ctx, { lineWidth, strokeStyle });
    ctx.stroke();
  }
}

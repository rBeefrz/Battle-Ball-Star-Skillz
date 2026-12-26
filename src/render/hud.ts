import type { Match, TeamState } from '../sim/types.ts';
import { type Ctx, VIEW } from './canvas.ts';
import { drawItemIcon } from './icons.ts';
import { drawText } from './pixelFont.ts';

const INK = '#180e26';
const PLATE_WIDTH = 214;

export function drawHud(ctx: Ctx, match: Match): void {
  drawTeamPlate(ctx, match.teams.home, { left: 8, isMirrored: false });
  drawTeamPlate(ctx, match.teams.away, { left: VIEW.width - 8 - PLATE_WIDTH, isMirrored: true });
  drawClock(ctx, match);
}

interface PlateLayout { left: number; isMirrored: boolean }

function drawTeamPlate(ctx: Ctx, state: TeamState, { left, isMirrored }: PlateLayout): void {
  const across = (offset: number, width: number): number => (isMirrored ? left + PLATE_WIDTH - offset - width : left + offset);
  ctx.fillStyle = INK;
  ctx.fillRect(left, 8, PLATE_WIDTH, 34);
  ctx.fillStyle = state.team.kit.shirt;
  ctx.fillRect(across(2, 134), 10, 134, 16);
  drawText(ctx, state.team.name, across(2, 134) + 67, 14, { align: 'center', outline: INK });
  drawText(ctx, String(state.stats.goals), across(138, 34) + 17, 12, { scale: 3, align: 'center' });
  drawStarMeter(ctx, state, across(2, 134));
  drawItemSlot(ctx, state, across(178, 32));
}

function drawStarMeter(ctx: Ctx, { starMeter }: TeamState, x: number): void {
  const isFull = starMeter >= 1;
  const isFlashing = isFull && Math.floor(performance.now() / 120) % 2 === 0;
  ctx.fillStyle = '#3b2a5c';
  ctx.fillRect(x, 28, 134, 12);
  ctx.fillStyle = isFlashing ? '#ffffff' : isFull ? '#ff9a1f' : '#ffc21a';
  ctx.fillRect(x, 28, Math.round(134 * starMeter), 12);
  drawText(ctx, isFull ? '* STAR SHOT *' : 'STAR', x + 67, 31, { align: 'center', outline: INK });
}

function drawItemSlot(ctx: Ctx, state: TeamState, x: number): void {
  ctx.fillStyle = '#3b2a5c';
  ctx.fillRect(x, 10, 34, 30);
  if (state.item) drawItemIcon(ctx, state.item, x + 17, 25, 24);
  else if (state.hasFireball && Math.floor(performance.now() / 150) % 2) drawItemIcon(ctx, 'fireball', x + 17, 25, 24);
}

function drawClock(ctx: Ctx, match: Match): void {
  const label = clockLabel(match);
  ctx.fillStyle = INK;
  ctx.fillRect(VIEW.width / 2 - 58, 8, 116, 22);
  drawText(ctx, label, VIEW.width / 2, 12, { scale: label.length > 7 ? 1 : 2, align: 'center', color: '#ffe14a' });
}

function clockLabel({ isGoldenGoal, timeLeft, rules }: Match): string {
  if (isGoldenGoal) return 'GOLDEN GOAL';
  if (!Number.isFinite(timeLeft)) return `FIRST TO ${rules.goalsToWin}`;
  const seconds = Math.ceil(timeLeft);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

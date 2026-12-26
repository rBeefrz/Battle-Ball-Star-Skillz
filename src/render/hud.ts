import type { Match, TeamState } from '../sim/types.ts';
import { type Ctx, INK, LEAN, VIEW } from './canvas.ts';
import { drawItemIcon } from './icons.ts';
import { drawText } from './lettering.ts';
import { drawMeter, drawPanel, drawStar } from './panels.ts';

const TOP = 9;
const MIDDLE = VIEW.width / 2;
const DARK_PLATE = '#33234f';
const GOLD = '#ffc21a';
const CLOCK = { width: 96, height: 22 };
/** Distances from the middle of the screen to the middle of each part. */
const SCORE = { offset: 75, width: 40, height: 34 };
const NAME = { offset: 165, width: 128, height: 19 };
const METER = { width: 128, height: 10, top: TOP + 24 };
const ITEM = { offset: 253, radius: 17 };

export function drawHud(ctx: Ctx, match: Match): void {
  drawTeam(ctx, match.teams.home, -1);
  drawTeam(ctx, match.teams.away, 1);
  drawClock(ctx, match);
}

/** `direction` is -1 for the left of the screen and 1 for the right. */
function drawTeam(ctx: Ctx, state: TeamState, direction: -1 | 1): void {
  const nameAt = MIDDLE + NAME.offset * direction;
  const scoreAt = MIDDLE + SCORE.offset * direction;
  drawPanel(ctx, { x: nameAt - NAME.width / 2, y: TOP, width: NAME.width, height: NAME.height, lean: LEAN }, state.team.kit.shirt);
  drawText(ctx, state.team.name, nameAt, TOP + 4.5, { size: 10, align: 'center' });
  drawPanel(ctx, { x: scoreAt - SCORE.width / 2, y: TOP, width: SCORE.width, height: SCORE.height, lean: LEAN }, DARK_PLATE);
  drawText(ctx, String(state.stats.goals), scoreAt, TOP + 5.5, { size: 23, align: 'center' });
  drawStarMeter(ctx, state, nameAt);
  drawItemSlot(ctx, state, MIDDLE + ITEM.offset * direction);
}

function drawStarMeter(ctx: Ctx, { starMeter }: TeamState, middle: number): void {
  const isFull = starMeter >= 1;
  const isFlashing = isFull && Math.floor(performance.now() / 120) % 2 === 0;
  const color = isFlashing ? '#ffffff' : isFull ? '#ff9a1f' : GOLD;
  const left = middle - METER.width / 2;
  drawMeter(ctx, { x: left, y: METER.top, width: METER.width, height: METER.height, lean: LEAN }, { share: starMeter, color });
  drawStar(ctx, { x: left + 2, y: METER.top + METER.height / 2, radius: 8 }, color);
  if (isFull) drawText(ctx, 'STAR SHOT!', middle, METER.top + 1.5, { size: 7, align: 'center' });
}

function drawItemSlot(ctx: Ctx, { item, hasFireball }: TeamState, x: number): void {
  const y = TOP + SCORE.height / 2;
  for (const [border, color] of [[1.6, INK], [0, GOLD], [-2.5, DARK_PLATE]] as const) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, ITEM.radius + border, 0, Math.PI * 2);
    ctx.fill();
  }
  const isBurning = hasFireball && Math.floor(performance.now() / 150) % 2 === 1;
  const shown = item ?? (isBurning ? 'fireball' : undefined);
  if (shown) drawItemIcon(ctx, shown, x, y, 20);
}

function drawClock(ctx: Ctx, match: Match): void {
  const label = clockLabel(match);
  const size = label.length > 7 ? 9.5 : 14;
  drawPanel(ctx, { x: MIDDLE - CLOCK.width / 2, y: TOP, width: CLOCK.width, height: CLOCK.height, lean: LEAN }, DARK_PLATE);
  drawText(ctx, label, MIDDLE, TOP + (CLOCK.height - size) / 2, { size, align: 'center', color: '#ffe14a' });
}

function clockLabel({ isGoldenGoal, timeLeft, rules }: Match): string {
  if (isGoldenGoal) return 'GOLDEN GOAL';
  if (!Number.isFinite(timeLeft)) return `FIRST TO ${rules.goalsToWin}`;
  const seconds = Math.ceil(timeLeft);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

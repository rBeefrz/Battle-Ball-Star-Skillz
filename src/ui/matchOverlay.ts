import { clamp } from '../core/vec.ts';
import { type Ctx, VIEW } from '../render/canvas.ts';
import type { Effects } from '../render/effects.ts';
import { drawHud } from '../render/hud.ts';
import { drawText, widthOf } from '../render/lettering.ts';
import { drawMeter, drawPanel } from '../render/panels.ts';
import type { Projector } from '../scene/coordinates.ts';
import { PAD_COLORS } from '../scene/matchScene.ts';
import { bodyScale, playerById } from '../sim/queries.ts';
import type { Match, Player } from '../sim/types.ts';

const HEAD_ROOM = 62;
/** Name tags stop here instead of sliding behind the scoreboard. */
const BELOW_SCOREBOARD = 49;

/** Scores, name tags and meters, drawn flat on top of the 3D picture. */
export function drawMatchOverlay(ctx: Ctx, match: Match, effects: Effects, project: Projector): void {
  match.controllers.forEach((controller, index) => drawTag(ctx, playerById(match, controller.playerId), index, project));
  for (const player of match.players) if (player.charge > 0) drawCharge(ctx, player, project);
  effects.drawTexts(ctx, project);
  drawHud(ctx, match);
  if (match.phase === 'kickoff') drawCountdown(ctx, match);
  effects.drawBanner(ctx);
}

interface TipLook { size: number; y: number; height: number; padding: number }
export const TIP_AT_BOTTOM: TipLook = { size: 9, y: 330, height: 19, padding: 12 };
/** Clear of the thumbs, and bigger for a small screen. */
export const TIP_AT_TOP: TipLook = { size: 11, y: 58, height: 23, padding: 14 };

export function drawTip(ctx: Ctx, tip: string, look: TipLook): void {
  const width = widthOf(tip, look.size) + look.padding * 2;
  drawPanel(ctx, { x: (VIEW.width - width) / 2, y: look.y, width, height: look.height }, '#33234f');
  drawText(ctx, tip, VIEW.width / 2, look.y + (look.height - look.size) / 2, { size: look.size, align: 'center', color: '#ffe14a' });
}

const tagHeight = (player: Player): number => HEAD_ROOM * (player.character.height ?? 1) ** 0.95 * bodyScale(player);

function drawTag(ctx: Ctx, player: Player, index: number, project: Projector): void {
  const color = PAD_COLORS[index]!;
  const label = `P${index + 1}`;
  const head = project(player.position, tagHeight(player));
  const isOnScreen = head.x > 8 && head.x < VIEW.width - 8 && head.y > 44 && head.y < VIEW.height - 8;
  if (!isOnScreen) {
    const text = head.x <= 8 ? `<${label}` : head.x >= VIEW.width - 8 ? `${label}>` : label;
    drawText(ctx, text, clamp(head.x, 24, VIEW.width - 24), clamp(head.y, 54, VIEW.height - 24), { color, align: 'center', size: 13 });
    return;
  }
  drawText(ctx, label, head.x, Math.max(head.y - 14, BELOW_SCOREBOARD), { color, align: 'center' });
  const feet = project(player.position, 0);
  drawBar(ctx, { x: feet.x, y: feet.y + 9, width: 30, share: player.energy, color: '#5fe37a' });
}

function drawCharge(ctx: Ctx, player: Player, project: Projector): void {
  const head = project(player.position, tagHeight(player));
  const color = player.charge >= 1 ? '#ff4632' : player.charge > 0.6 ? '#ff9a1f' : '#ffe14a';
  drawBar(ctx, { x: head.x, y: head.y - 24, width: 38, share: player.charge, color });
}

interface Bar { x: number; y: number; width: number; share: number; color: string }

function drawBar(ctx: Ctx, { x, y, width, share, color }: Bar): void {
  drawMeter(ctx, { x: x - width / 2, y, width, height: 4 }, { share, color });
}

function drawCountdown(ctx: Ctx, match: Match): void {
  const label = match.phaseTime > 0.6 ? 'READY...' : 'BATTLE!';
  drawText(ctx, label, VIEW.width / 2, VIEW.height * 0.17, { size: 30, align: 'center', color: '#ffe14a' });
}

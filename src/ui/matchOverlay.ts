import { clamp } from '../core/vec.ts';
import { type Ctx, VIEW } from '../render/canvas.ts';
import type { Effects } from '../render/effects.ts';
import { drawHud } from '../render/hud.ts';
import { drawText } from '../render/pixelFont.ts';
import type { Projector } from '../scene/coordinates.ts';
import { PAD_COLORS } from '../scene/matchScene.ts';
import { bodyScale, playerById } from '../sim/queries.ts';
import type { Match, Player } from '../sim/types.ts';

const INK = '#180e26';
const HEAD_ROOM = 62;

/** Scores, name tags and meters, drawn flat on top of the 3D picture. */
export function drawMatchOverlay(ctx: Ctx, match: Match, effects: Effects, project: Projector): void {
  match.controllers.forEach((controller, index) => drawTag(ctx, playerById(match, controller.playerId), index, project));
  for (const player of match.players) if (player.charge > 0) drawCharge(ctx, player, project);
  effects.drawTexts(ctx, project);
  drawHud(ctx, match);
  if (match.phase === 'kickoff') drawCountdown(ctx, match);
  effects.drawBanner(ctx);
}

const tagHeight = (player: Player): number => HEAD_ROOM * (player.character.height ?? 1) ** 0.95 * bodyScale(player);

function drawTag(ctx: Ctx, player: Player, index: number, project: Projector): void {
  const color = PAD_COLORS[index]!;
  const label = `P${index + 1}`;
  const head = project(player.position, tagHeight(player));
  const isOnScreen = head.x > 8 && head.x < VIEW.width - 8 && head.y > 44 && head.y < VIEW.height - 8;
  if (!isOnScreen) {
    const text = head.x <= 8 ? `<${label}` : head.x >= VIEW.width - 8 ? `${label}>` : label;
    drawText(ctx, text, clamp(head.x, 24, VIEW.width - 24), clamp(head.y, 54, VIEW.height - 24), { color, outline: INK, align: 'center', scale: 2 });
    return;
  }
  drawText(ctx, label, head.x, head.y - 14, { color, outline: INK, align: 'center' });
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
  ctx.fillStyle = INK;
  ctx.fillRect(x - width / 2, y, width, 5);
  ctx.fillStyle = color;
  ctx.fillRect(x - width / 2 + 1, y + 1, (width - 2) * share, 3);
}

function drawCountdown(ctx: Ctx, match: Match): void {
  const label = match.phaseTime > 0.6 ? 'READY...' : 'BATTLE!';
  drawText(ctx, label, VIEW.width / 2, VIEW.height * 0.17, { scale: 4, align: 'center', color: '#ffe14a', outline: INK });
}

import { STAR_SKILL_INFO, type Character, type Team } from '../data/teams.ts';
import { artImage } from '../render/art.ts';
import { type Ctx, LEAN, VIEW } from '../render/canvas.ts';
import { drawText, widthOf } from '../render/lettering.ts';
import { drawPanel, drawStar } from '../render/panels.ts';
import type { Portraits } from '../scene/portraits.ts';

const LOGO_CENTER = VIEW.width / 2;

export function drawSunburst(ctx: Ctx, time: number, [light, dark]: readonly [string, string]): void {
  ctx.fillStyle = dark;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = light;
  const rays = 14;
  for (let ray = 0; ray < rays; ray += 1) {
    const angle = time * 0.08 + (ray * Math.PI * 2) / rays;
    ctx.beginPath();
    ctx.moveTo(VIEW.width / 2, VIEW.height * 0.62);
    ctx.lineTo(VIEW.width / 2 + Math.cos(angle) * 700, VIEW.height * 0.62 + Math.sin(angle) * 700);
    ctx.lineTo(VIEW.width / 2 + Math.cos(angle + 0.22) * 700, VIEW.height * 0.62 + Math.sin(angle + 0.22) * 700);
    ctx.fill();
  }
}

export function drawLogo(ctx: Ctx, y: number): void {
  const picture = artImage('logo');
  if (picture) {
    const height = 120;
    const width = (picture.width / picture.height) * height;
    ctx.drawImage(picture, LOGO_CENTER - width / 2, y, width, height);
    return;
  }
  for (let depth = 5; depth > 0; depth -= 1) {
    drawText(ctx, 'BATTLE BALL', LOGO_CENTER, y + depth, { size: 60, align: 'center', color: '#a3182a' });
  }
  drawText(ctx, 'BATTLE BALL', LOGO_CENTER, y, { size: 60, align: 'center', color: '#ffe14a' });
  drawPanel(ctx, { x: LOGO_CENTER - 112, y: y + 74, width: 224, height: 24, lean: LEAN }, '#e8372c');
  drawText(ctx, 'STAR SKILLZ', LOGO_CENTER, y + 79, { size: 14, align: 'center' });
  for (const side of [-1, 1]) drawStar(ctx, { x: LOGO_CENTER + side * 88, y: y + 86, radius: 9 }, '#ffe14a');
}

interface Card { character: Character; team: Team; x: number; y: number }

export function drawCharacterCard(ctx: Ctx, portraits: Portraits, { character, team, x, y }: Card): void {
  drawPanel(ctx, { x, y, width: 94, height: 132 }, '#33234f');
  drawPanel(ctx, { x: x + 3, y: y + 3, width: 88, height: 60 }, team.kit.shirt);
  ctx.drawImage(portraits.of(character, team.kit, 'bust'), x + 2, y + 2, 90, 62);
  drawText(ctx, character.name, x + 47, y + 68, { align: 'center', color: '#ffe14a' });
  drawStat(ctx, 'SPD', character.speed, x + 6, y + 80);
  drawStat(ctx, 'POW', character.power, x + 6, y + 91);
  drawStat(ctx, 'SKL', character.skill, x + 6, y + 102);
  drawText(ctx, STAR_SKILL_INFO[character.starSkill].name, x + 47, y + 118, { align: 'center', color: '#5fe3ff' });
}

function drawStat(ctx: Ctx, label: string, value: number, x: number, y: number): void {
  drawText(ctx, label, x, y);
  for (let pip = 0; pip < 5; pip += 1) {
    drawPanel(ctx, { x: x + 30 + pip * 11, y: y + 1, width: 8, height: 5.5 }, pip < value ? '#ffc21a' : '#4b3872');
  }
}

export interface KeyHint { key: string; label: string }

const HINT = { text: 7.5, keyPadding: 9, labelGap: 5, spacing: 13, keyHeight: 13 };

const KEY_CAP = { text: 9, padding: 14, height: 17 };

/** One key or button, centred on `x`, with the top of its lettering at `y`. */
export function drawKey(ctx: Ctx, label: string, { x, y }: { x: number; y: number }): void {
  const width = widthOf(label, KEY_CAP.text) + KEY_CAP.padding;
  drawPanel(ctx, { x: x - width / 2, y: y - (KEY_CAP.height - KEY_CAP.text) / 2, width, height: KEY_CAP.height }, '#5a4687');
  drawText(ctx, label, x, y, { size: KEY_CAP.text, align: 'center' });
}

/** A centred row of keyboard keys, each followed by what it does. */
export function drawKeyHints(ctx: Ctx, title: string, hints: readonly KeyHint[], y: number): void {
  const keyWidth = ({ key }: KeyHint): number => widthOf(key, HINT.text) + HINT.keyPadding;
  const hintWidth = (hint: KeyHint): number => keyWidth(hint) + HINT.labelGap + widthOf(hint.label, HINT.text) + HINT.spacing;
  const titleWidth = widthOf(title, HINT.text) + HINT.spacing;
  const totalWidth = hints.reduce((sum, hint) => sum + hintWidth(hint), titleWidth) - HINT.spacing;
  let x = (VIEW.width - totalWidth) / 2;
  drawText(ctx, title, x, y, { size: HINT.text, color: '#ffe14a' });
  x += titleWidth;
  for (const hint of hints) {
    const width = keyWidth(hint);
    drawPanel(ctx, { x, y: y - (HINT.keyHeight - HINT.text) / 2, width, height: HINT.keyHeight }, '#5a4687');
    drawText(ctx, hint.key, x + width / 2, y, { size: HINT.text, align: 'center' });
    drawText(ctx, hint.label, x + width + HINT.labelGap, y, { size: HINT.text });
    x += hintWidth(hint);
  }
}

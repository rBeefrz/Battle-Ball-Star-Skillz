import { STAR_SKILL_INFO, type Character, type Team } from '../data/teams.ts';
import { artImage } from '../render/art.ts';
import { type Ctx, VIEW } from '../render/canvas.ts';
import { drawText } from '../render/pixelFont.ts';
import type { Portraits } from '../scene/portraits.ts';

export const INK = '#180e26';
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
    drawText(ctx, 'BATTLE BALL', LOGO_CENTER, y + depth, { scale: 8, align: 'center', color: '#7d1420', outline: INK });
  }
  drawText(ctx, 'BATTLE BALL', LOGO_CENTER, y, { scale: 8, align: 'center', color: '#ffe14a', outline: INK });
  ctx.fillStyle = INK;
  ctx.fillRect(LOGO_CENTER - 146, y + 68, 292, 32);
  ctx.fillStyle = '#e8372c';
  ctx.fillRect(LOGO_CENTER - 143, y + 71, 286, 26);
  drawText(ctx, '* STAR SKILLZ *', LOGO_CENTER, y + 77, { scale: 2, align: 'center', outline: INK });
}

interface Card { character: Character; team: Team; x: number; y: number }

export function drawCharacterCard(ctx: Ctx, portraits: Portraits, { character, team, x, y }: Card): void {
  ctx.fillStyle = INK;
  ctx.fillRect(x, y, 94, 132);
  ctx.fillStyle = team.kit.shirt;
  ctx.fillRect(x + 2, y + 2, 90, 62);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(x + 2, y + 2, 90, 62);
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
    ctx.fillStyle = pip < value ? '#ffc21a' : '#3b2a5c';
    ctx.fillRect(x + 24 + pip * 12, y, 10, 7);
  }
}

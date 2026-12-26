import type { Sound } from '../audio/sound.ts';
import type { MenuInput } from '../input/input.ts';
import { type Ctx, VIEW } from '../render/canvas.ts';
import { drawText } from '../render/lettering.ts';
import { drawPanel } from '../render/panels.ts';
import type { Point } from './screen.ts';

export type PauseChoice = 'resume' | 'help' | 'quit';

const ROWS: readonly { choice: PauseChoice; label: string }[] = [
  { choice: 'resume', label: 'PLAY ON' }, { choice: 'help', label: 'HOW TO PLAY' }, { choice: 'quit', label: 'QUIT TO MENU' },
];
const ROW = { x: 210, top: 140, width: 220, height: 38, gap: 9, textSize: 15 };
const ROW_STEP = ROW.height + ROW.gap;

export class PauseMenu {
  private selected = 0;
  private readonly sound: Sound;

  constructor(sound: Sound) {
    this.sound = sound;
  }

  /** Returns what was picked, if anything. */
  update(menu: MenuInput, click: Point | undefined): PauseChoice | undefined {
    if (menu.y !== 0) this.select((this.selected + menu.y + ROWS.length) % ROWS.length);
    const clicked = click && rowAt(click);
    if (clicked !== undefined) this.select(clicked);
    if (menu.confirm || clicked !== undefined) return ROWS[this.selected]!.choice;
    return menu.pause ? 'resume' : undefined;
  }

  private select(row: number): void {
    this.selected = row;
    this.sound.menuMove();
  }

  draw(ctx: Ctx): void {
    ctx.fillStyle = 'rgba(24,14,38,0.72)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    drawText(ctx, 'PAUSED', VIEW.width / 2, 78, { size: 34, align: 'center', color: '#ffe14a' });
    ROWS.forEach(({ label }, index) => {
      const y = ROW.top + index * ROW_STEP;
      const isSelected = index === this.selected;
      drawPanel(ctx, { x: ROW.x, y, width: ROW.width, height: ROW.height }, isSelected ? '#e8372c' : '#4b3872');
      const color = isSelected ? '#ffe14a' : '#ffffff';
      drawText(ctx, label, VIEW.width / 2, y + (ROW.height - ROW.textSize) / 2, { size: ROW.textSize, align: 'center', color });
    });
  }
}

function rowAt({ x, y }: Point): number | undefined {
  const row = Math.floor((y - ROW.top) / ROW_STEP);
  const isInside = x >= ROW.x && x <= ROW.x + ROW.width && row >= 0 && row < ROWS.length;
  return isInside ? row : undefined;
}

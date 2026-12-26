import type { Sound } from '../audio/sound.ts';
import type { Input, MenuInput } from '../input/input.ts';
import type { Ctx } from '../render/canvas.ts';
import type { Portraits } from '../scene/portraits.ts';
import type { Stage } from '../scene/stage.ts';

export interface Services { input: Input; sound: Sound; stage: Stage; portraits: Portraits }
export interface Point { x: number; y: number }

export interface Screen {
  /** Returns the screen to show next; itself to stay. */
  update(seconds: number, menu: MenuInput, click: Point | undefined): Screen;
  draw(ctx: Ctx): void;
}

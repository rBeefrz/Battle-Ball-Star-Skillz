import { distance, limitLength, magnitude, scale, subtract, type Vec, vec } from '../core/vec.ts';
import { VIEW } from '../render/canvas.ts';
import type { Control, PadState } from '../sim/types.ts';

export type TouchButton = Exclude<Control, 'move' | 'turbo'>;
interface Circle { x: number; y: number; radius: number }

export const TOUCH_BUTTONS: Record<TouchButton, Circle> = {
  shoot: { x: 580, y: 292, radius: 36 },
  pass: { x: 500, y: 316, radius: 27 },
  item: { x: 596, y: 214, radius: 24 },
};
/** Pushing past `radius` is full speed; pushing on past `turbo` sprints. The stick then follows the thumb. */
export const STICK = { radius: 32, turbo: 46, longest: 58, deadZone: 6 };
/** Thumbs are not precise, so a near miss still counts. */
const FORGIVENESS = 14;
const STICK_AREA = VIEW.width * 0.45;

export interface Stick { base: Vec; thumb: Vec }

/** An on-screen gamepad: a stick wherever the left thumb lands, and buttons for the right one. */
export class TouchControls {
  /** True while the player is using the screen rather than keys or a gamepad. */
  isInUse: boolean;
  private stickFinger: number | undefined;
  private heldStick: Stick | undefined;
  private readonly heldButtons = new Map<number, TouchButton>();

  constructor(isInUse: boolean) {
    this.isInUse = isInUse;
  }

  get stick(): Stick | undefined {
    return this.heldStick;
  }

  isHeld(button: TouchButton): boolean {
    return [...this.heldButtons.values()].includes(button);
  }

  press(finger: number, at: Vec): void {
    this.isInUse = true;
    const button = buttonAt(at);
    if (button) this.heldButtons.set(finger, button);
    else if (at.x < STICK_AREA && !this.heldStick) {
      this.stickFinger = finger;
      this.heldStick = { base: at, thumb: at };
    }
  }

  drag(finger: number, at: Vec): void {
    if (finger !== this.stickFinger || !this.heldStick) return;
    const pull = limitLength(subtract(at, this.heldStick.base), STICK.longest);
    this.heldStick = { base: subtract(at, pull), thumb: at };
  }

  release(finger: number): void {
    this.heldButtons.delete(finger);
    if (finger === this.stickFinger) this.dropStick();
  }

  releaseAll(): void {
    this.heldButtons.clear();
    this.dropStick();
  }

  private dropStick(): void {
    this.stickFinger = undefined;
    this.heldStick = undefined;
  }

  read(): PadState {
    const pull = this.heldStick ? subtract(this.heldStick.thumb, this.heldStick.base) : vec(0, 0);
    const reach = magnitude(pull);
    return {
      move: reach < STICK.deadZone ? vec(0, 0) : limitLength(scale(pull, 1 / STICK.radius), 1),
      turbo: reach > STICK.turbo,
      pass: this.isHeld('pass'), shoot: this.isHeld('shoot'), item: this.isHeld('item'),
    };
  }
}

function buttonAt(at: Vec): TouchButton | undefined {
  const gapTo = (button: TouchButton): number => distance(at, TOUCH_BUTTONS[button]) - TOUCH_BUTTONS[button].radius;
  const [nearest] = (Object.keys(TOUCH_BUTTONS) as TouchButton[]).sort((a, b) => gapTo(a) - gapTo(b));
  return gapTo(nearest!) <= FORGIVENESS ? nearest : undefined;
}

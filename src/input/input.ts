import { limitLength, vec } from '../core/vec.ts';
import type { Control, PadState } from '../sim/types.ts';
import { TouchControls } from './touch.ts';
import { HELD_UPRIGHT, TOUCH_FIRST } from './touchscreen.ts';

type Action = 'up' | 'down' | 'left' | 'right' | 'pass' | 'shoot' | 'item' | 'turbo';
type Keymap = Record<Action, string>;

/** Physical key positions, so the layout works the same on QWERTY and AZERTY keyboards. */
const KEYMAPS: readonly [Keymap, Keymap] = [
  { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', pass: 'KeyF', shoot: 'KeyG', item: 'KeyH', turbo: 'ShiftLeft' },
  { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', pass: 'Comma', shoot: 'Period', item: 'Slash', turbo: 'ShiftRight' },
];
const QWERTY_LABELS: Record<string, string> = { Comma: ',', Period: '.', Slash: '/', ShiftLeft: 'L SHIFT', ShiftRight: 'R SHIFT' };
/** Xbox and PlayStation names for the same button. */
export const GAMEPAD_LABELS: Record<Control, string> = {
  move: 'LEFT STICK', pass: 'A / CROSS', shoot: 'B / CIRCLE', item: 'Y / TRIANGLE', turbo: 'RB / R1',
};
const TOUCH_LABELS: Record<Control, string> = {
  move: 'LEFT THUMB', pass: 'SMALL BUTTON', shoot: 'BIG BUTTON', item: 'ITEM BUTTON', turbo: 'FULL STICK',
};
const STICK_DEAD_ZONE = 0.25;
const GAME_KEYS = new Set([...KEYMAPS.flatMap((keymap) => Object.values(keymap)), 'Enter', 'Escape', 'Space']);

export interface MenuInput {
  x: number; y: number; confirm: boolean; back: boolean; pause: boolean;
  /** The player left the page or turned their phone upright. */
  isInterrupted: boolean;
}

export class Input {
  readonly touch = new TouchControls(window.matchMedia(TOUCH_FIRST).matches);
  private wasInterrupted = false;
  private readonly held = new Set<string>();
  private readonly pressed = new Set<string>();
  private previousGamepadMenu = new Set<string>();
  /** Which players last used a gamepad rather than the keyboard. */
  private readonly onGamepad = new Set<number>();
  private layout: Map<string, string> = new Map();

  constructor(target: Window) {
    target.addEventListener('keydown', (event) => this.onKeyDown(event));
    target.addEventListener('keyup', (event) => this.held.delete(event.code));
    target.addEventListener('blur', () => this.held.clear());
    target.document.addEventListener('visibilitychange', () => {
      if (target.document.hidden) this.interrupt();
    });
    target.matchMedia(HELD_UPRIGHT).addEventListener('change', ({ matches }) => {
      if (matches) this.interrupt();
    });
    void this.readKeyboardLayout();
  }

  private interrupt(): void {
    this.wasInterrupted = true;
    this.held.clear();
    this.touch.releaseAll();
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (GAME_KEYS.has(event.code)) event.preventDefault();
    if (!event.repeat) this.pressed.add(event.code);
    this.held.add(event.code);
    this.touch.isInUse = false;
    KEYMAPS.forEach((keymap, pad) => {
      if (Object.values(keymap).includes(event.code)) this.onGamepad.delete(pad);
    });
  }

  /** Only some browsers reveal the layout; the others show QWERTY names. */
  private async readKeyboardLayout(): Promise<void> {
    const { keyboard } = navigator as Navigator & { keyboard?: { getLayoutMap?(): Promise<Map<string, string>> } };
    try {
      this.layout = (await keyboard?.getLayoutMap?.()) ?? new Map();
    } catch (error) {
      console.info('Keyboard layout unavailable, showing QWERTY key names', error);
    }
  }

  /** Names the button on whatever this player is holding. */
  labelOf(pad: number, control: Control): string {
    if (this.touch.isInUse && pad === 0) return TOUCH_LABELS[control];
    return this.onGamepad.has(pad) ? GAMEPAD_LABELS[control] : this.keyboardLabel(pad, control);
  }

  keyboardLabel(pad: number, control: Control): string {
    const keymap = KEYMAPS[pad]!;
    if (control !== 'move') return this.keyName(keymap[control]);
    if (keymap.up === 'ArrowUp') return 'ARROWS';
    return [keymap.up, keymap.left, keymap.down, keymap.right].map((code) => this.keyName(code)).join('');
  }

  private keyName(code: string): string {
    return (QWERTY_LABELS[code]?.length ?? 0) > 1 ? QWERTY_LABELS[code]!
      : (this.layout.get(code) ?? QWERTY_LABELS[code] ?? code.replace('Key', '')).toUpperCase();
  }

  /** With one human, both halves of the keyboard and any gamepad steer the same team. */
  readPads(count: number): PadState[] {
    const pads = KEYMAPS.map((keymap, index) => {
      const gamepad = readGamepad(index);
      if (isInUse(gamepad)) this.noticeGamepad(index);
      return merge(this.readKeys(keymap), gamepad);
    });
    pads[0] = merge(pads[0]!, this.touch.read());
    return count === 1 ? [merge(pads[0]!, pads[1]!)] : pads.slice(0, count);
  }

  private noticeGamepad(index: number): void {
    this.onGamepad.add(index);
    this.touch.isInUse = false;
  }

  private readKeys(keymap: Keymap): PadState {
    const isHeld = (action: Action): boolean => this.held.has(keymap[action]);
    return {
      move: limitLength(vec(Number(isHeld('right')) - Number(isHeld('left')), Number(isHeld('down')) - Number(isHeld('up'))), 1),
      pass: isHeld('pass'), shoot: isHeld('shoot'), item: isHeld('item'), turbo: isHeld('turbo'),
    };
  }

  /** Returns the menu presses since the previous call. */
  takeMenuInput(): MenuInput {
    const gamepad = this.takeGamepadMenuPresses();
    const was = (...codes: string[]): boolean => codes.some((code) => this.pressed.has(code) || gamepad.has(code));
    const menu = {
      x: Number(was('ArrowRight', 'KeyD')) - Number(was('ArrowLeft', 'KeyA')),
      y: Number(was('ArrowDown', 'KeyS')) - Number(was('ArrowUp', 'KeyW')),
      confirm: was('Enter', 'Space', 'KeyF', 'KeyG'),
      back: was('Escape'),
      pause: was('Escape', 'Enter', 'Start'),
      isInterrupted: this.wasInterrupted,
    };
    this.wasInterrupted = false;
    this.pressed.clear();
    return menu;
  }

  private takeGamepadMenuPresses(): Set<string> {
    const held = new Set<string>();
    for (const gamepad of connectedGamepads()) {
      const { move } = readGamepad(gamepad.index);
      if (move.x > 0.5) held.add('ArrowRight');
      if (move.x < -0.5) held.add('ArrowLeft');
      if (move.y > 0.5) held.add('ArrowDown');
      if (move.y < -0.5) held.add('ArrowUp');
      if (gamepad.buttons[0]?.pressed) held.add('Space');
      if (gamepad.buttons[9]?.pressed) held.add('Start');
    }
    const fresh = new Set([...held].filter((code) => !this.previousGamepadMenu.has(code)));
    this.previousGamepadMenu = held;
    return fresh;
  }
}

/** Some sandboxed frames forbid gamepads; the game then runs on keyboard alone. */
function connectedGamepads(): Gamepad[] {
  try {
    return navigator.getGamepads().filter((gamepad) => gamepad !== null);
  } catch {
    return [];
  }
}

const IDLE: PadState = { move: vec(0, 0), pass: false, shoot: false, turbo: false, item: false };

function readGamepad(index: number): PadState {
  const gamepad = connectedGamepads()[index];
  if (!gamepad) return IDLE;
  const isDown = (...buttons: number[]): boolean => buttons.some((button) => gamepad.buttons[button]?.pressed);
  const stick = vec(gamepad.axes[0] ?? 0, gamepad.axes[1] ?? 0);
  const dpad = vec(Number(isDown(15)) - Number(isDown(14)), Number(isDown(13)) - Number(isDown(12)));
  const isStickIdle = Math.hypot(stick.x, stick.y) < STICK_DEAD_ZONE;
  return {
    move: limitLength(isStickIdle ? dpad : stick, 1),
    pass: isDown(0), shoot: isDown(1, 2), item: isDown(3), turbo: isDown(5, 7),
  };
}

const isInUse = ({ move, pass, shoot, item, turbo }: PadState): boolean =>
  move.x !== 0 || move.y !== 0 || pass || shoot || item || turbo;

const merge = (first: PadState, second: PadState): PadState => ({
  move: limitLength(vec(first.move.x + second.move.x, first.move.y + second.move.y), 1),
  pass: first.pass || second.pass, shoot: first.shoot || second.shoot,
  item: first.item || second.item, turbo: first.turbo || second.turbo,
});

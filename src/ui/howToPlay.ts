import { STAR_SKILL_INFO } from '../data/teams.ts';
import { GAMEPAD_LABELS, type Input, type MenuInput } from '../input/input.ts';
import { type Ctx, VIEW } from '../render/canvas.ts';
import { drawItemIcon } from '../render/icons.ts';
import { drawText } from '../render/lettering.ts';
import { drawPanel } from '../render/panels.ts';
import { ITEM_INFO, ITEM_KINDS } from '../sim/items.ts';
import type { Control } from '../sim/types.ts';
import type { Point, Screen, Services } from './screen.ts';
import { drawKey, drawSunburst } from './widgets.ts';

const YELLOW = '#ffe14a';
const BLUE = '#5fe3ff';
const BOARD = { x: 30, y: 72, width: 580, height: 252 };
const TAB = { x: 65, y: 46, width: 160, height: 18, step: 175, textSize: 9, reach: 7 };

interface Page { title: string; draw(ctx: Ctx, input: Input): void }

const PAGES: readonly Page[] = [
  { title: 'CONTROLS', draw: (ctx, input) => (input.touch.isInUse ? drawTouchGuide(ctx) : drawControls(ctx, input)) },
  { title: 'MOVES', draw: drawMoves },
  { title: 'ITEMS AND STARS', draw: drawItemsAndStars },
];

/** Can be opened from anywhere; closing it goes back to the screen it was opened from. */
export class HowToPlayScreen implements Screen {
  private time = 0;
  private page = 0;
  private readonly services: Services;
  private readonly previous: Screen;

  constructor(services: Services, previous: Screen) {
    this.services = services;
    this.previous = previous;
  }

  update(seconds: number, menu: MenuInput, click: Point | undefined): Screen {
    this.time += seconds;
    const isClosed = menu.pause && !menu.confirm;
    const isFinished = menu.confirm && this.page === PAGES.length - 1;
    if (isClosed || isFinished) return this.previous;
    const clickedTab = click && tabAt(click);
    if (clickedTab !== undefined) this.turnTo(clickedTab);
    else if (click && click.y > BOARD.y + BOARD.height) return this.previous;
    else if (menu.confirm) this.turnTo(this.page + 1);
    else if (menu.x !== 0) this.turnTo((this.page + menu.x + PAGES.length) % PAGES.length);
    return this;
  }

  private turnTo(page: number): void {
    this.page = page;
    this.services.sound.menuMove();
  }

  draw(ctx: Ctx): void {
    drawSunburst(ctx, this.time, ['#3a63d8', '#2f55c4']);
    drawText(ctx, 'HOW TO PLAY', VIEW.width / 2, 12, { size: 24, align: 'center', color: YELLOW });
    PAGES.forEach(({ title }, index) => this.drawTab(ctx, title, index));
    drawPanel(ctx, BOARD, '#33234f');
    PAGES[this.page]!.draw(ctx, this.services.input);
    const hint = this.services.input.touch.isInUse ? 'TAP HERE TO GO BACK' : 'LEFT / RIGHT = TURN PAGE    ESC = BACK';
    drawText(ctx, hint, VIEW.width / 2, 339, { size: 9, align: 'center' });
  }

  private drawTab(ctx: Ctx, title: string, index: number): void {
    const isOpen = index === this.page;
    const x = TAB.x + index * TAB.step;
    drawPanel(ctx, { x, y: TAB.y, width: TAB.width, height: TAB.height }, isOpen ? '#e8372c' : '#4b3872');
    const style = { size: TAB.textSize, align: 'center', color: isOpen ? YELLOW : '#ffffff' } as const;
    drawText(ctx, title, x + TAB.width / 2, TAB.y + (TAB.height - TAB.textSize) / 2, style);
  }
}

function tabAt({ x, y }: Point): number | undefined {
  const tab = Math.floor((x - TAB.x) / TAB.step);
  const isOnTabs = y >= TAB.y - TAB.reach && y <= TAB.y + TAB.height + TAB.reach;
  return isOnTabs && tab >= 0 && tab < PAGES.length ? tab : undefined;
}

const CONTROL_ROWS: readonly { control: Control; label: string; detail: string }[] = [
  { control: 'move', label: 'MOVE', detail: '' },
  { control: 'pass', label: 'PASS', detail: 'SWITCH PLAYER WITHOUT THE BALL' },
  { control: 'shoot', label: 'SHOOT', detail: 'HIT WITHOUT THE BALL' },
  { control: 'item', label: 'USE ITEM', detail: '' },
  { control: 'turbo', label: 'TURBO', detail: '' },
];
const CONTROL_COLUMNS = { label: 52, playerOne: 292, playerTwo: 400, gamepad: 525 };
const CONTROL_ROW = { top: 112, height: 31 };

function drawControls(ctx: Ctx, input: Input): void {
  const { label: left, playerOne, playerTwo, gamepad } = CONTROL_COLUMNS;
  const heading = { size: 10, align: 'center', color: BLUE } as const;
  drawText(ctx, 'PLAYER 1', playerOne, 86, heading);
  drawText(ctx, 'PLAYER 2', playerTwo, 86, heading);
  drawText(ctx, 'GAMEPAD', gamepad, 86, heading);
  CONTROL_ROWS.forEach(({ control, label, detail }, index) => {
    const y = CONTROL_ROW.top + index * CONTROL_ROW.height;
    drawText(ctx, label, left, y, { size: 11, color: YELLOW });
    drawText(ctx, detail, left, y + 14, { size: 7 });
    drawKey(ctx, input.keyboardLabel(0, control), { x: playerOne, y });
    drawKey(ctx, input.keyboardLabel(1, control), { x: playerTwo, y });
    drawKey(ctx, GAMEPAD_LABELS[control], { x: gamepad, y });
  });
  const middle = VIEW.width / 2;
  drawText(ctx, 'ESC OR START = PAUSE    M = MUTE', middle, 280, { size: 9, align: 'center' });
  drawText(ctx, 'PLAYING ALONE? BOTH SETS OF KEYS WORK', middle, 299, { size: 9, align: 'center' });
}

const TOUCH_GUIDE: readonly { name: string; line: string }[] = [
  { name: 'LEFT THUMB', line: 'DRAG ANYWHERE ON THE LEFT TO MOVE. PUSH FURTHER FOR TURBO' },
  { name: 'BIG BUTTON', line: 'HOLD TO SHOOT. WITHOUT THE BALL IT HITS, OR DIVES IN GOAL' },
  { name: 'SMALL BUTTON', line: 'PASS, OR SWITCH PLAYER WITHOUT THE BALL' },
  { name: 'ITEM BUTTON', line: 'APPEARS WHEN YOU HAVE AN ITEM TO USE' },
];

function drawTouchGuide(ctx: Ctx): void {
  TOUCH_GUIDE.forEach(({ name, line }, index) => {
    const y = 92 + index * 56;
    drawText(ctx, name, COLUMNS.left, y, { size: 14, color: YELLOW });
    drawText(ctx, line, COLUMNS.left, y + 21, { size: 11 });
  });
}

interface Explanation { name: string; lines: readonly string[] }

const ATTACKING: readonly Explanation[] = [
  { name: 'POWER SHOT', lines: ['HOLD SHOOT FOR POWER, LET GO TO KICK'] },
  { name: 'BEND IT', lines: ['KEEP STEERING JUST AFTER YOU SHOOT'] },
  { name: 'ONE-TIMER', lines: ['HOLD SHOOT WHILE A PASS IS COMING,', 'LET GO WHEN IT ARRIVES'] },
  { name: 'STAR SHOT', lines: ['FILL THE STAR METER, THEN HOLD', 'SHOOT UNTIL THE BAR TURNS RED'] },
];
const DEFENDING: readonly Explanation[] = [
  { name: 'BARGE', lines: ['PRESS SHOOT WITHOUT THE BALL'] },
  { name: 'SLIDE TACKLE', lines: ['SPRINT WITH TURBO, THEN PRESS SHOOT.', 'MISS AND YOU ARE LEFT ON THE GRASS'] },
  { name: 'GO IN GOAL', lines: ['STEP INTO YOUR OWN BOX. THE FIRST', 'ONE THERE PUTS ON THE GLOVES'] },
  { name: 'DIVE', lines: ['PRESS SHOOT WHILE YOU ARE IN GOAL'] },
];
const COLUMNS = { left: 52, right: 336 };

function drawMoves(ctx: Ctx): void {
  drawExplanations(ctx, { heading: 'WITH THE BALL', x: COLUMNS.left }, ATTACKING);
  drawExplanations(ctx, { heading: 'WITHOUT THE BALL', x: COLUMNS.right }, DEFENDING);
}

function drawExplanations(ctx: Ctx, { heading, x }: { heading: string; x: number }, explanations: readonly Explanation[]): void {
  drawText(ctx, heading, x, 86, { size: 12, color: BLUE });
  explanations.forEach(({ name, lines }, index) => {
    const y = 112 + index * 52;
    drawText(ctx, name, x, y, { size: 11, color: YELLOW });
    lines.forEach((line, row) => drawText(ctx, line, x, y + 16 + row * 12));
  });
}

function drawItemsAndStars(ctx: Ctx): void {
  drawText(ctx, 'ITEMS', COLUMNS.left, 86, { size: 12, color: BLUE });
  ITEM_KINDS.forEach((item, index) => {
    const y = 108 + index * 30;
    drawItemIcon(ctx, item, COLUMNS.left + 12, y + 9, 24);
    drawText(ctx, ITEM_INFO[item].name, COLUMNS.left + 34, y, { size: 9, color: YELLOW });
    drawText(ctx, ITEM_INFO[item].blurb, COLUMNS.left + 34, y + 13);
  });
  drawText(ctx, 'STAR SHOTS', COLUMNS.right, 86, { size: 12, color: BLUE });
  Object.values(STAR_SKILL_INFO).forEach(({ name, blurb }, index) => {
    const y = 108 + index * 30;
    drawText(ctx, name, COLUMNS.right, y, { size: 9, color: YELLOW });
    drawText(ctx, blurb, COLUMNS.right, y + 13);
  });
  drawText(ctx, 'RUN INTO AN ITEM TO PICK IT UP.', COLUMNS.right, 274);
  drawText(ctx, 'HITS, PASSES, SHOTS AND SAVES', COLUMNS.right, 292);
  drawText(ctx, 'FILL YOUR STAR METER.', COLUMNS.right, 304);
}

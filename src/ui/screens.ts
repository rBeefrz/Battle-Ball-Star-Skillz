import { STAR_SKILL_INFO, TEAMS } from '../data/teams.ts';
import type { Input, MenuInput } from '../input/input.ts';
import type { Sound } from '../audio/sound.ts';
import { artImage } from '../render/art.ts';
import { type Ctx, VIEW } from '../render/canvas.ts';
import { Effects } from '../render/effects.ts';
import { drawItemIcon } from '../render/icons.ts';
import { MatchView } from '../render/matchView.ts';
import { drawText } from '../render/pixelFont.ts';
import { ITEM_INFO, ITEM_KINDS } from '../sim/items.ts';
import { createMatch, stepMatch } from '../sim/match.ts';
import { STEP } from '../sim/tuning.ts';
import type { Match, TeamState } from '../sim/types.ts';
import {
  awayTeam, changeChoice, type ChoiceKey, type Choices, DIFFICULTIES, homeTeam, loadChoices, MODES, RULES, saveChoices, toMatchSetup,
} from './setup.ts';
import { drawCharacter, drawCharacterCard, drawLogo, drawSunburst, INK } from './widgets.ts';

export interface Services { input: Input; sound: Sound }
export interface Point { x: number; y: number }

export interface Screen {
  /** Returns the screen to show next; itself to stay. */
  update(seconds: number, menu: MenuInput, click: Point | undefined): Screen;
  draw(ctx: Ctx): void;
}

const SLOWEST_FRAME = 0.1;
const walkFrame = (time: number): number => Math.floor(time * 6) % 4;

function drawBackdrop(ctx: Ctx, time: number): void {
  const picture = artImage('title');
  if (picture) ctx.drawImage(picture, 0, 0, VIEW.width, VIEW.height);
  else drawSunburst(ctx, time, ['#ff9a1f', '#f0761a']);
}

export class TitleScreen implements Screen {
  private time = 0;
  private readonly services: Services;

  constructor(services: Services) {
    this.services = services;
    services.sound.playMusic();
  }

  update(seconds: number, menu: MenuInput, click: Point | undefined): Screen {
    this.time += seconds;
    if (!menu.confirm && !click) return this;
    this.services.sound.menuConfirm();
    return new SetupScreen(this.services);
  }

  draw(ctx: Ctx): void {
    drawBackdrop(ctx, this.time);
    if (!artImage('title')) this.drawLineUp(ctx);
    drawLogo(ctx, 34);
    if (Math.floor(this.time * 2) % 2 === 0) {
      drawText(ctx, 'PRESS ENTER OR CLICK', VIEW.width / 2, 326, { scale: 2, align: 'center', outline: INK });
    }
  }

  private drawLineUp(ctx: Ctx): void {
    ctx.fillStyle = '#4aab42';
    ctx.fillRect(0, 288, VIEW.width, 72);
    ctx.fillStyle = '#3f9b3a';
    ctx.fillRect(0, 288, VIEW.width, 5);
    TEAMS.flatMap((team) => team.squad.map((character) => ({ team, character }))).forEach(({ team, character }, index) => {
      const isFront = index % 2 === 0;
      drawCharacter(ctx, character, team, {
        x: 34 + index * 52, footY: isFront ? 312 : 298, scale: isFront ? 2 : 1.75, frame: walkFrame(this.time + index * 0.13),
      });
    });
  }
}

type RowKey = ChoiceKey | 'start';
const ROWS: readonly { key: RowKey; label: string }[] = [
  { key: 'mode', label: 'MODE' }, { key: 'home', label: 'HOME' }, { key: 'away', label: 'AWAY' },
  { key: 'rules', label: 'MATCH' }, { key: 'difficulty', label: 'CPU' }, { key: 'start', label: 'KICK OFF' },
];
const ROW_TOP = 176;
const ROW_HEIGHT = 20;

export class SetupScreen implements Screen {
  private time = 0;
  private selected = ROWS.length - 1;
  private readonly choices: Choices = loadChoices();
  private readonly services: Services;

  constructor(services: Services) {
    this.services = services;
    services.sound.playMusic();
  }

  update(seconds: number, menu: MenuInput, click: Point | undefined): Screen {
    this.time += seconds;
    if (menu.back) return new TitleScreen(this.services);
    if (menu.y !== 0) this.select((this.selected + menu.y + ROWS.length) % ROWS.length);
    const clickedRow = click ? Math.floor((click.y - ROW_TOP + 4) / ROW_HEIGHT) : -1;
    const isRowClicked = clickedRow >= 0 && clickedRow < ROWS.length;
    if (isRowClicked) this.select(clickedRow);
    const { key } = ROWS[this.selected]!;
    if (key === 'start') return menu.confirm || isRowClicked ? this.kickOff() : this;
    const step = menu.x || Number(menu.confirm || isRowClicked);
    if (step !== 0) this.change(key, step);
    return this;
  }

  private select(row: number): void {
    this.selected = row;
    this.services.sound.menuMove();
  }

  private change(key: ChoiceKey, step: number): void {
    changeChoice(this.choices, key, step);
    saveChoices(this.choices);
    this.services.sound.menuMove();
  }

  private kickOff(): Screen {
    this.services.sound.menuConfirm();
    return new MatchScreen(this.services, this.choices);
  }

  draw(ctx: Ctx): void {
    drawSunburst(ctx, this.time, ['#3a63d8', '#2f55c4']);
    this.drawSquads(ctx);
    ctx.fillStyle = INK;
    ctx.fillRect(110, ROW_TOP - 10, 420, ROWS.length * ROW_HEIGHT + 12);
    ROWS.forEach(({ key, label }, index) => this.drawRow(ctx, { key, label, index }));
    this.drawControls(ctx);
  }

  private drawSquads(ctx: Ctx): void {
    const [home, away] = [homeTeam(this.choices), awayTeam(this.choices)];
    drawText(ctx, home.name, 158, 8, { scale: 2, align: 'center', outline: INK });
    drawText(ctx, away.name, 482, 8, { scale: 2, align: 'center', outline: INK });
    home.squad.forEach((character, index) => drawCharacterCard(ctx, character, home, { x: 10 + index * 99, y: 28, frame: walkFrame(this.time) }));
    away.squad.forEach((character, index) => drawCharacterCard(ctx, character, away, { x: 338 + index * 99, y: 28, frame: walkFrame(this.time) }));
  }

  private drawRow(ctx: Ctx, { key, label, index }: { key: RowKey; label: string; index: number }): void {
    const y = ROW_TOP + index * ROW_HEIGHT;
    const isSelected = index === this.selected;
    if (isSelected) {
      ctx.fillStyle = key === 'start' ? '#e8372c' : '#5a3fa8';
      ctx.fillRect(114, y - 4, 412, ROW_HEIGHT);
    }
    const color = isSelected ? '#ffe14a' : '#ffffff';
    if (key === 'start') return drawText(ctx, label, VIEW.width / 2, y, { scale: 2, align: 'center', color });
    drawText(ctx, label, 124, y, { scale: 2, color });
    drawText(ctx, `< ${this.valueOf(key)} >`, 516, y, { scale: 2, align: 'right', color });
  }

  private valueOf(key: ChoiceKey): string {
    const names: Record<ChoiceKey, string> = {
      mode: MODES[this.choices.mode]!.name, home: homeTeam(this.choices).name, away: awayTeam(this.choices).name,
      rules: RULES[this.choices.rules]!.name, difficulty: DIFFICULTIES[this.choices.difficulty]!.toUpperCase(),
    };
    return names[key];
  }

  private drawControls(ctx: Ctx): void {
    ([0, 1] as const).forEach((pad) => {
      const key = (action: Parameters<Input['keyLabel']>[1]): string => this.services.input.keyLabel(pad, action);
      const move = pad === 0 ? `${key('up')}${key('left')}${key('down')}${key('right')}` : 'ARROWS';
      const text = `P${pad + 1}: ${move} MOVE  ${key('pass')} PASS/SWITCH  ${key('shoot')} SHOOT/HIT  ${key('item')} ITEM  ${key('turbo')} TURBO`;
      drawText(ctx, text, VIEW.width / 2, 312 + pad * 13, { align: 'center', outline: INK });
    });
    drawText(ctx, 'STEER AFTER SHOOTING TO BEND IT. GAMEPADS WORK TOO. M = MUTE', VIEW.width / 2, 342, { align: 'center', color: '#ffe14a', outline: INK });
  }
}

export class MatchScreen implements Screen {
  private readonly match: Match;
  private readonly view: MatchView;
  private readonly effects = new Effects();
  private readonly services: Services;
  private readonly choices: Choices;
  private unspentTime = 0;
  private isPaused = false;

  constructor(services: Services, choices: Choices) {
    this.services = services;
    this.choices = choices;
    this.match = createMatch(toMatchSetup(choices, Date.now()));
    this.view = new MatchView(homeTeam(choices).kit.shirt, awayTeam(choices).kit.shirt);
    services.sound.stopMusic();
  }

  update(seconds: number, menu: MenuInput, _click: Point | undefined): Screen {
    if (this.isPaused && menu.back) return new SetupScreen(this.services);
    if (menu.pause) this.isPaused = !this.isPaused;
    if (this.isPaused) return this;
    this.play(Math.min(seconds, SLOWEST_FRAME));
    if (this.match.phase === 'over' && this.match.phaseTime <= 0) return new ResultScreen(this.services, this.choices, this.match);
    return this;
  }

  private play(seconds: number): void {
    this.effects.update(seconds);
    if (this.effects.hitStop > 0) {
      this.effects.hitStop -= seconds;
      return;
    }
    this.unspentTime += seconds;
    while (this.unspentTime >= STEP) {
      this.unspentTime -= STEP;
      stepMatch(this.match, this.services.input.readPads(this.match.controllers.length));
      this.effects.react(this.match);
      this.services.sound.react(this.match);
    }
    this.view.update(this.match, seconds);
  }

  draw(ctx: Ctx): void {
    this.view.draw(ctx, this.match, this.effects);
    if (this.isPaused) drawPauseMenu(ctx);
  }
}

function drawPauseMenu(ctx: Ctx): void {
  ctx.fillStyle = 'rgba(24,14,38,0.88)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawText(ctx, 'PAUSED', VIEW.width / 2, 24, { scale: 4, align: 'center', color: '#ffe14a' });
  drawText(ctx, 'ITEMS', 60, 74, { scale: 2, color: '#5fe3ff' });
  ITEM_KINDS.forEach((item, index) => {
    drawItemIcon(ctx, item, 70, 106 + index * 27, 24);
    drawText(ctx, ITEM_INFO[item].name, 92, 98 + index * 27, { color: '#ffe14a' });
    drawText(ctx, ITEM_INFO[item].blurb, 92, 109 + index * 27);
  });
  drawText(ctx, 'STAR SHOTS', 340, 74, { scale: 2, color: '#5fe3ff' });
  Object.values(STAR_SKILL_INFO).forEach(({ name, blurb }, index) => {
    drawText(ctx, name, 340, 98 + index * 27, { color: '#ffe14a' });
    drawText(ctx, blurb, 340, 109 + index * 27);
  });
  drawText(ctx, 'FILL THE STAR METER, THEN HOLD', 340, 240);
  drawText(ctx, 'SHOOT UNTIL THE BAR TURNS RED', 340, 251);
  drawText(ctx, 'ENTER = PLAY ON    ESC = QUIT TO MENU', VIEW.width / 2, 330, { align: 'center' });
}

export class ResultScreen implements Screen {
  private time = 0;
  private readonly services: Services;
  private readonly choices: Choices;
  private readonly match: Match;

  constructor(services: Services, choices: Choices, match: Match) {
    this.services = services;
    this.choices = choices;
    this.match = match;
    services.sound.playMusic();
  }

  update(seconds: number, menu: MenuInput, click: Point | undefined): Screen {
    this.time += seconds;
    if (menu.back) return new SetupScreen(this.services);
    if (this.time > 0.8 && (menu.confirm || click)) return new MatchScreen(this.services, this.choices);
    return this;
  }

  draw(ctx: Ctx): void {
    const { home, away } = this.match.teams;
    const winner = home.stats.goals > away.stats.goals ? home : away;
    drawBackdrop(ctx, this.time);
    drawText(ctx, `${winner.team.name} WIN!`, VIEW.width / 2, 22, { scale: 4, align: 'center', color: '#ffe14a', outline: INK });
    drawText(ctx, `${home.stats.goals} - ${away.stats.goals}`, VIEW.width / 2, 66, { scale: 6, align: 'center', outline: INK });
    winner.team.squad.forEach((character, index) => {
      const bounce = Math.abs(Math.sin(this.time * 6 + index)) * 12;
      drawCharacter(ctx, character, winner.team, { x: 220 + index * 100, footY: 246 - bounce, scale: 2, frame: walkFrame(this.time) });
    });
    this.drawStats(ctx, home, away);
    drawText(ctx, 'ENTER = REMATCH    ESC = CHANGE TEAMS', VIEW.width / 2, 342, { align: 'center', outline: INK });
  }

  private drawStats(ctx: Ctx, home: TeamState, away: TeamState): void {
    ctx.fillStyle = INK;
    ctx.fillRect(170, 258, 300, 74);
    drawText(ctx, home.team.shortName, 210, 265, { align: 'center', color: '#ffe14a' });
    drawText(ctx, away.team.shortName, 430, 265, { align: 'center', color: '#ffe14a' });
    (['shots', 'hits', 'saves'] as const).forEach((stat, index) => {
      const y = 278 + index * 17;
      drawText(ctx, stat, VIEW.width / 2, y, { scale: 2, align: 'center' });
      drawText(ctx, String(home.stats[stat]), 210, y, { scale: 2, align: 'center' });
      drawText(ctx, String(away.stats[stat]), 430, y, { scale: 2, align: 'center' });
    });
  }
}

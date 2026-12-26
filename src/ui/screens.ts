import { TEAMS } from '../data/teams.ts';
import { LineUpScene } from '../scene/lineUpScene.ts';
import { MatchScene } from '../scene/matchScene.ts';
import type { MenuInput } from '../input/input.ts';
import { type Ctx, VIEW } from '../render/canvas.ts';
import { Effects } from '../render/effects.ts';
import { drawText } from '../render/lettering.ts';
import { drawPanel } from '../render/panels.ts';
import { createMatch, stepMatch } from '../sim/match.ts';
import { STEP } from '../sim/tuning.ts';
import type { Control, Match, TeamState } from '../sim/types.ts';
import {
  awayTeam, changeChoice, type ChoiceKey, type Choices, DIFFICULTIES, homeTeam, loadChoices, MODES, RULES, saveChoices, toMatchSetup,
} from './setup.ts';
import { Coach } from './coach.ts';
import { HowToPlayScreen } from './howToPlay.ts';
import { drawMatchOverlay, drawTip } from './matchOverlay.ts';
import { type PauseChoice, PauseMenu } from './pauseMenu.ts';
import type { Point, Screen, Services } from './screen.ts';
import { loadTipMemory } from './tipMemory.ts';
import { drawCharacterCard, drawKeyHints, drawLogo, drawSunburst } from './widgets.ts';

const SLOWEST_FRAME = 0.1;

/** Lets the 3D picture underneath show through. */
const clearOverlay = (ctx: Ctx): void => ctx.clearRect(0, 0, VIEW.width, VIEW.height);

export class TitleScreen implements Screen {
  private time = 0;
  private readonly services: Services;
  private readonly lineUp: LineUpScene;

  constructor(services: Services) {
    this.services = services;
    this.lineUp = new LineUpScene(services.stage, TEAMS);
    services.sound.playMusic();
  }

  update(seconds: number, menu: MenuInput, click: Point | undefined): Screen {
    this.time += seconds;
    this.lineUp.update(this.time, seconds);
    this.services.stage.render(seconds);
    if (!menu.confirm && !click) return this;
    this.lineUp.dispose();
    this.services.sound.menuConfirm();
    return new SetupScreen(this.services);
  }

  draw(ctx: Ctx): void {
    clearOverlay(ctx);
    drawLogo(ctx, 14);
    if (Math.floor(this.time * 2) % 2 === 0) {
      drawText(ctx, 'PRESS ENTER OR CLICK', VIEW.width / 2, 334, { size: 13, align: 'center' });
    }
  }
}

type RowKey = ChoiceKey | 'start' | 'help';
const ROWS: readonly { key: RowKey; label: string }[] = [
  { key: 'mode', label: 'MODE' }, { key: 'home', label: 'HOME' }, { key: 'away', label: 'AWAY' },
  { key: 'rules', label: 'MATCH' }, { key: 'difficulty', label: 'CPU' }, { key: 'start', label: 'KICK OFF' },
  { key: 'help', label: 'HOW TO PLAY' },
];
const ROW_TOP = 176;
const ROW_HEIGHT = 20;

export class SetupScreen implements Screen {
  private time = 0;
  private selected = ROWS.findIndex(({ key }) => key === 'start');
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
    const isPicked = menu.confirm || isRowClicked;
    if (key === 'start') return isPicked ? this.kickOff() : this;
    if (key === 'help') return isPicked ? this.explain() : this;
    const step = menu.x || Number(isPicked);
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

  private explain(): Screen {
    this.services.sound.menuConfirm();
    return new HowToPlayScreen(this.services, this);
  }

  draw(ctx: Ctx): void {
    drawSunburst(ctx, this.time, ['#3a63d8', '#2f55c4']);
    this.drawSquads(ctx);
    drawPanel(ctx, { x: 110, y: ROW_TOP - 9, width: 420, height: ROWS.length * ROW_HEIGHT + 10 }, '#33234f');
    ROWS.forEach(({ key, label }, index) => this.drawRow(ctx, { key, label, index }));
    this.drawControls(ctx);
  }

  private drawSquads(ctx: Ctx): void {
    const [home, away] = [homeTeam(this.choices), awayTeam(this.choices)];
    drawText(ctx, home.name, 158, 8, { size: 13, align: 'center' });
    drawText(ctx, away.name, 482, 8, { size: 13, align: 'center' });
    home.squad.forEach((character, index) => drawCharacterCard(ctx, this.services.portraits, { character, team: home, x: 10 + index * 99, y: 28 }));
    away.squad.forEach((character, index) => drawCharacterCard(ctx, this.services.portraits, { character, team: away, x: 338 + index * 99, y: 28 }));
  }

  private drawRow(ctx: Ctx, { key, label, index }: { key: RowKey; label: string; index: number }): void {
    const y = ROW_TOP + index * ROW_HEIGHT;
    const isSelected = index === this.selected;
    if (isSelected) {
      drawPanel(ctx, { x: 115, y: y - 3, width: 410, height: ROW_HEIGHT - 2 }, key === 'start' ? '#e8372c' : '#6a4bc4');
    }
    const color = isSelected ? '#ffe14a' : '#ffffff';
    if (key === 'start' || key === 'help') return drawText(ctx, label, VIEW.width / 2, y, { size: 13, align: 'center', color });
    drawText(ctx, label, 124, y, { size: 13, color });
    drawText(ctx, `< ${this.valueOf(key)} >`, 516, y, { size: 13, align: 'right', color });
  }

  private valueOf(key: ChoiceKey): string {
    const names: Record<ChoiceKey, string> = {
      mode: MODES[this.choices.mode]!.name, home: homeTeam(this.choices).name, away: awayTeam(this.choices).name,
      rules: RULES[this.choices.rules]!.name, difficulty: DIFFICULTIES[this.choices.difficulty]!.toUpperCase(),
    };
    return names[key];
  }

  private drawControls(ctx: Ctx): void {
    [0, 1].forEach((pad) => {
      const key = (control: Control): string => this.services.input.keyboardLabel(pad, control);
      const hints = [
        { key: key('move'), label: 'MOVE' }, { key: key('pass'), label: 'PASS / SWITCH' }, { key: key('shoot'), label: 'SHOOT / HIT' },
        { key: key('item'), label: 'ITEM' }, { key: key('turbo'), label: 'TURBO' },
      ];
      drawKeyHints(ctx, `P${pad + 1}`, hints, 328 + pad * 17);
    });
  }
}

export class MatchScreen implements Screen {
  private readonly match: Match;
  private readonly scene: MatchScene;
  private readonly effects = new Effects();
  private readonly services: Services;
  private readonly choices: Choices;
  private unspentTime = 0;
  private readonly coach: Coach;
  private pauseMenu: PauseMenu | undefined;

  constructor(services: Services, choices: Choices) {
    this.services = services;
    this.choices = choices;
    this.match = createMatch(toMatchSetup(choices, Date.now()));
    this.scene = new MatchScene(services.stage, this.match);
    this.coach = new Coach(loadTipMemory(), (pad, control) => services.input.labelOf(pad, control));
    services.sound.stopMusic();
  }

  update(seconds: number, menu: MenuInput, click: Point | undefined): Screen {
    if (this.pauseMenu) return this.answer(this.pauseMenu.update(menu, click));
    if (menu.pause) {
      this.pauseMenu = new PauseMenu(this.services.sound);
      return this;
    }
    this.play(Math.min(seconds, SLOWEST_FRAME));
    this.services.stage.render(seconds);
    const isFinished = this.match.phase === 'over' && this.match.phaseTime <= 0;
    return isFinished ? this.leaveFor(new ResultScreen(this.services, this.choices, this.match)) : this;
  }

  private answer(choice: PauseChoice | undefined): Screen {
    if (choice === 'quit') return this.leaveFor(new SetupScreen(this.services));
    if (choice === 'help') return new HowToPlayScreen(this.services, this);
    if (choice === 'resume') this.pauseMenu = undefined;
    return this;
  }

  private leaveFor(next: Screen): Screen {
    this.scene.dispose();
    return next;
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
      this.scene.noticeEvents(this.match);
      this.services.sound.react(this.match);
    }
    this.coach.update(this.match, seconds);
    this.scene.update(this.match, this.effects, seconds);
  }

  draw(ctx: Ctx): void {
    clearOverlay(ctx);
    if (this.coach.tip) drawTip(ctx, this.coach.tip);
    drawMatchOverlay(ctx, this.match, this.effects, this.services.stage.project);
    this.pauseMenu?.draw(ctx);
  }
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
    drawSunburst(ctx, this.time, ['#ff9a1f', '#f0761a']);
    drawText(ctx, `${winner.team.name} WIN!`, VIEW.width / 2, 22, { size: 30, align: 'center', color: '#ffe14a' });
    drawText(ctx, `${home.stats.goals} - ${away.stats.goals}`, VIEW.width / 2, 66, { size: 40, align: 'center' });
    winner.team.squad.forEach((character, index) => {
      const bounce = Math.abs(Math.sin(this.time * 6 + index)) * 12;
      ctx.drawImage(this.services.portraits.of(character, winner.team.kit, 'full'), 165 + index * 100, 116 - bounce, 110, 144);
    });
    this.drawStats(ctx, home, away);
    drawText(ctx, 'ENTER = REMATCH    ESC = CHANGE TEAMS', VIEW.width / 2, 342, { align: 'center' });
  }

  private drawStats(ctx: Ctx, home: TeamState, away: TeamState): void {
    drawPanel(ctx, { x: 170, y: 258, width: 300, height: 74 }, '#33234f');
    drawText(ctx, home.team.shortName, 210, 265, { align: 'center', color: '#ffe14a' });
    drawText(ctx, away.team.shortName, 430, 265, { align: 'center', color: '#ffe14a' });
    (['shots', 'hits', 'saves'] as const).forEach((stat, index) => {
      const y = 278 + index * 17;
      drawText(ctx, stat, VIEW.width / 2, y, { size: 13, align: 'center' });
      drawText(ctx, String(home.stats[stat]), 210, y, { size: 13, align: 'center' });
      drawText(ctx, String(away.stats[stat]), 430, y, { size: 13, align: 'center' });
    });
  }
}

import { clamp, type Vec } from '../core/vec.ts';
import { STAR_SKILL_INFO } from '../data/teams.ts';
import { ITEM_INFO } from '../sim/items.ts';
import { playerById } from '../sim/queries.ts';
import type { EventKind, Match, MatchEvent } from '../sim/types.ts';
import { type Ctx, VIEW } from './canvas.ts';
import { drawPanel } from './panels.ts';
import type { Projector } from '../scene/coordinates.ts';
import { drawText, type TextStyle, widthOf } from './lettering.ts';

export interface Particle {
  x: number; y: number; height: number;
  velocityX: number; velocityY: number; climb: number;
  gravity: number; life: number; size: number; color: string;
}
interface FloatingText { text: string; x: number; y: number; height: number; life: number; color: string }
interface Banner { text: string; subtitle: string; color: string; life: number; middle: number; age: number }
export interface Ring { x: number; y: number; radius: number; life: number; color: string }
interface Burst { at: Vec; colors: readonly string[]; count: number; speed: number; life?: number; size?: number }

const CONFETTI = ['#ffe14a', '#ff4f6d', '#4fc3ff', '#5fe37a', '#ffffff', '#b06bff'];
const FIRE = ['#ffe14a', '#ff9a1f', '#ff4632'];
export const MAX_PARTICLES = 700;
const BANNER_CENTER = 150;
/** Star shots and goals are announced low down so that the action stays visible. */
const TURF = ['#4f7f35', '#6fa04a', '#6b4a2c'];
const BANNER_LOW = 306;
const TEXT_LIFE = 0.9;
const TEXT_SIZE = 21;
const EDGE_GAP = 8;
const POP = { duration: 0.2, overshoot: 0.3 };

export class Effects {
  shake = 0;
  /** Real-time seconds for which the action is frozen, to sell big impacts. */
  hitStop = 0;
  particles: Particle[] = [];
  rings: Ring[] = [];
  private texts: FloatingText[] = [];
  private banner: Banner | undefined;

  react(match: Match): void {
    for (const event of match.events) this.reactions[event.kind]?.(event, match);
    this.addBallTrail(match);
    this.sprayTurf(match);
  }

  private readonly reactions: Partial<Record<EventKind, (event: MatchEvent, match: Match) => void>> = {
    hit: (event) => {
      const strength = event.strength ?? 0.5;
      this.burst({ at: event.at, colors: ['#ffffff', '#ffe14a'], count: 14, speed: 150 });
      this.addText(strength > 0.7 ? 'CRUNCH!' : 'WALLOP!', event.at, '#ffe14a');
      this.impact(3 + strength * 5, 0.05 + strength * 0.05);
    },
    shot: (event) => this.burst({ at: event.at, colors: ['#d7f5b0', '#ffffff'], count: 6, speed: 70 }),
    starShot: (event, match) => {
      const { character, side } = playerById(match, event.playerId ?? 0);
      this.banner = { age: 0, text: STAR_SKILL_INFO[character.starSkill].name, subtitle: character.name, color: match.teams[side].team.kit.shirt, life: 1.1, middle: BANNER_LOW };
      this.burst({ at: event.at, colors: CONFETTI, count: 40, speed: 220 });
      this.rings.push({ x: event.at.x, y: event.at.y, radius: 8, life: 0.5, color: '#ffe14a' });
      this.impact(8, 0.28);
    },
    save: (event) => {
      this.addText('SAVED!', event.at, '#7fe0ff');
      this.burst({ at: event.at, colors: ['#7fe0ff', '#ffffff'], count: 12, speed: 120 });
      this.impact(3, 0.05);
    },
    gloves: (event, match) => {
      const isSteered = match.controllers.some(({ playerId }) => playerId === event.playerId);
      if (isSteered) this.addText('IN GOAL!', event.at, '#ffffff');
      this.burst({ at: event.at, colors: ['#ffffff', match.teams[event.side ?? 'home'].team.keeperKit.shirt], count: 14, speed: 90 });
    },
    post: (event) => { this.addText('CLANG!', event.at, '#ffffff'); this.impact(5, 0.05); },
    goal: (event, match) => {
      const scorer = event.playerId === undefined ? undefined : playerById(match, event.playerId);
      const byline = !scorer ? '' : scorer.side === event.side ? scorer.character.name : `OWN GOAL - ${scorer.character.name}`;
      this.banner = { age: 0, text: 'GOAL!', subtitle: byline, color: match.teams[event.side ?? 'home'].team.kit.shirt, life: 2.6, middle: BANNER_LOW };
      this.burst({ at: event.at, colors: CONFETTI, count: 130, speed: 330, life: 2.2, size: 3 });
      this.impact(12, 0.18);
    },
    pickup: (event) => {
      this.addText(ITEM_INFO[event.item ?? 'fireball'].name, event.at, '#5fe37a');
      this.burst({ at: event.at, colors: ['#5fe37a', '#ffffff'], count: 12, speed: 110 });
    },
    itemUsed: (event) => {
      this.addText(ITEM_INFO[event.item ?? 'fireball'].name + '!', event.at, '#ffe14a');
      this.rings.push({ x: event.at.x, y: event.at.y, radius: 6, life: 0.45, color: '#ffffff' });
      this.impact(3, 0);
    },
    slip: (event) => this.addText('WHOOPS!', event.at, '#d5b3ff'),
    crate: (event) => this.burst({ at: event.at, colors: ['#ffe14a', '#ffffff'], count: 10, speed: 80 }),
    goldenGoal: () => {
      this.banner = { age: 0, text: 'GOLDEN GOAL', subtitle: 'NEXT ONE WINS IT', color: '#e8372c', life: 2, middle: BANNER_CENTER };
    },
    starReady: (event, match) => {
      const isHuman = match.controllers.some((controller) => controller.side === event.side);
      if (isHuman) this.addText('STAR SHOT READY!', event.at, '#ffe14a');
    },
  };

  private impact(shake: number, hitStop: number): void {
    this.shake = Math.max(this.shake, shake);
    this.hitStop = Math.max(this.hitStop, hitStop);
  }

  private addText(text: string, at: Vec, color: string): void {
    this.texts.push({ text, x: at.x, y: at.y, height: 62, life: TEXT_LIFE, color });
  }

  burst({ at, colors, count, speed, life = 0.6, size = 2 }: Burst): void {
    for (let index = 0; index < count && this.particles.length < MAX_PARTICLES; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const pace = speed * (0.3 + Math.random() * 0.7);
      this.particles.push({
        x: at.x, y: at.y, height: 12, velocityX: Math.cos(angle) * pace, velocityY: Math.sin(angle) * pace * 0.6,
        climb: speed * (0.3 + Math.random() * 0.6), gravity: 420, life: life * (0.6 + Math.random() * 0.4), size,
        color: colors[index % colors.length]!,
      });
    }
  }

  /** Grass and mud fly up behind anyone sliding. */
  private sprayTurf({ players }: Match): void {
    for (const { position, velocity } of players.filter(({ stance }) => stance === 'slide')) {
      this.particles.push({
        x: position.x + (Math.random() - 0.5) * 12, y: position.y + (Math.random() - 0.5) * 12, height: 2,
        velocityX: velocity.x * 0.35 + (Math.random() - 0.5) * 70, velocityY: velocity.y * 0.35 + (Math.random() - 0.5) * 70,
        climb: 50 + Math.random() * 70, gravity: 420, life: 0.3 + Math.random() * 0.3, size: 2 + Math.random() * 1.5,
        color: TURF[Math.floor(Math.random() * TURF.length)]!,
      });
    }
  }

  private addBallTrail({ ball }: Match): void {
    const wouldRevealTrick = ball.effect === 'phantom' || ball.effect === 'splitter';
    if (!ball.isShot || wouldRevealTrick) return;
    const colors = ball.effect === 'none' ? ['#ffffff'] : ball.effect === 'zigzag' ? ['#fff7a8', '#7fe0ff'] : FIRE;
    for (let index = 0; index < (ball.effect === 'none' ? 1 : 4); index += 1) {
      this.particles.push({
        x: ball.position.x + (Math.random() - 0.5) * 6, y: ball.position.y + (Math.random() - 0.5) * 6, height: ball.height + 4,
        velocityX: 0, velocityY: 0, climb: ball.effect === 'none' ? 0 : 30, gravity: 0,
        life: 0.15 + Math.random() * 0.25, size: ball.effect === 'none' ? 2 : 4, color: colors[index % colors.length]!,
      });
    }
  }

  update(seconds: number): void {
    this.shake = Math.max(0, this.shake - seconds * 22);
    for (const particle of this.particles) {
      particle.life -= seconds;
      particle.x += particle.velocityX * seconds;
      particle.y += particle.velocityY * seconds;
      particle.climb -= particle.gravity * seconds;
      particle.height = Math.max(0, particle.height + particle.climb * seconds);
    }
    for (const ring of this.rings) { ring.life -= seconds; ring.radius += 290 * seconds; }
    for (const text of this.texts) { text.life -= seconds; text.height += 30 * seconds; }
    this.particles = this.particles.filter(({ life }) => life > 0);
    this.rings = this.rings.filter(({ life }) => life > 0);
    this.texts = this.texts.filter(({ life }) => life > 0);
    if (!this.banner) return;
    this.banner.age += seconds;
    if ((this.banner.life -= seconds) <= 0) this.banner = undefined;
  }

  drawTexts(ctx: Ctx, project: Projector): void {
    for (const { text, x, y, height, color, life } of this.texts) {
      const spot = project({ x, y }, height);
      const reach = widthOf(text, TEXT_SIZE) / 2 + EDGE_GAP;
      const at = { x: clamp(spot.x, reach, VIEW.width - reach), y: spot.y };
      drawPopping(ctx, { text, at, age: TEXT_LIFE - life }, { color, align: 'center', size: TEXT_SIZE });
    }
  }

  drawBanner(ctx: Ctx): void {
    if (!this.banner) return;
    const { text, subtitle, color, life, middle, age } = this.banner;
    drawPanel(ctx, { x: -20, y: middle - 34, width: VIEW.width + 40, height: 76 }, color);
    const flash = Math.floor(life * 12) % 2 === 0;
    drawPopping(ctx, { text, at: { x: VIEW.width / 2, y: middle - 6 }, age }, { size: 38, align: 'center', color: flash ? '#ffffff' : '#ffe14a' });
    drawText(ctx, subtitle, VIEW.width / 2, middle + 23, { size: 13, align: 'center' });
  }
}

/** Words burst in slightly too big, then settle. */
function drawPopping(ctx: Ctx, { text, at, age }: { text: string; at: Vec; age: number }, style: TextStyle & { size: number }): void {
  const progress = Math.min(1, age / POP.duration);
  const scale = progress + Math.sin(progress * Math.PI) * POP.overshoot;
  ctx.save();
  ctx.translate(at.x, at.y);
  ctx.scale(scale, scale);
  drawText(ctx, text, 0, -style.size / 2, style);
  ctx.restore();
}

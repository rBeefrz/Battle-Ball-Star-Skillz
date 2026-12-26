import { clamp, magnitude, type Vec, vec } from '../core/vec.ts';
import { bodyScale, playerById } from '../sim/queries.ts';
import { ITEM, PITCH, STAR_SHOT } from '../sim/tuning.ts';
import type { Match, Player } from '../sim/types.ts';
import { type Ctx, fillEllipse, VIEW } from './canvas.ts';
import type { Effects } from './effects.ts';
import { drawHud } from './hud.ts';
import { drawItemIcon } from './icons.ts';
import { drawText } from './pixelFont.ts';
import { playerSprite, type Pose, SPRITE } from './playerSprites.ts';
import { buildStadium, drawFrontBoards, drawGoalBack, drawGoalFront, drawStadium, type Stadium, SURROUND } from './stadium.ts';

export const PAD_COLORS = ['#ffe14a', '#5fe3ff'];
const STRIDE_LENGTH = 15;
const BALL_RADIUS = 5;

export class MatchView {
  private readonly stadium: Stadium;
  private readonly camera: Vec = vec(0, 0);
  private readonly strides = new Map<number, number>();
  private time = 0;

  constructor(homeColor: string, awayColor: string) {
    this.stadium = buildStadium(homeColor, awayColor);
  }

  update(match: Match, seconds: number): void {
    this.time += seconds;
    this.followBall(match, seconds);
    for (const player of match.players) {
      const travelled = (this.strides.get(player.id) ?? 0) + magnitude(player.velocity) * seconds;
      this.strides.set(player.id, magnitude(player.velocity) < 10 ? 0 : travelled);
    }
  }

  private followBall(match: Match, seconds: number): void {
    const { ball } = match;
    const lead = clamp(ball.velocity.x * 0.22, -90, 90);
    const reachX = PITCH.halfLength + SURROUND.side - VIEW.width / 2;
    const targetX = clamp(ball.position.x + lead, -reachX, reachX);
    const targetY = clamp(
      ball.position.y - 12,
      VIEW.height / 2 - PITCH.halfWidth - SURROUND.top,
      PITCH.halfWidth + SURROUND.bottom - 20 - VIEW.height / 2,
    );
    const follow = 1 - Math.exp(-5.5 * seconds);
    this.camera.x += (targetX - this.camera.x) * follow;
    this.camera.y += (targetY - this.camera.y) * follow;
  }

  draw(ctx: Ctx, match: Match, effects: Effects): void {
    const jolt = (): number => (Math.random() - 0.5) * effects.shake;
    const left = Math.round(this.camera.x - VIEW.width / 2 + jolt());
    const top = Math.round(this.camera.y - VIEW.height / 2 + jolt());
    ctx.save();
    ctx.translate(-left, -top);
    const excitement = match.phase === 'goal' ? 7 : 2.2;
    drawStadium(ctx, this.stadium, Math.floor(this.time * excitement));
    this.drawFloorItems(ctx, match);
    drawGoalBack(ctx, 'home');
    drawGoalBack(ctx, 'away');
    this.drawActors(ctx, match);
    drawGoalFront(ctx, match, 'home');
    drawGoalFront(ctx, match, 'away');
    drawFrontBoards(ctx, this.stadium);
    effects.drawInWorld(ctx);
    ctx.restore();
    this.drawOffscreenMarkers(ctx, match, vec(left, top));
    drawHud(ctx, match);
    if (match.phase === 'kickoff') drawCountdown(ctx, match);
    effects.drawBanner(ctx);
  }

  private drawFloorItems(ctx: Ctx, match: Match): void {
    for (const slick of match.slicks) {
      ctx.fillStyle = 'rgba(30,16,48,0.85)';
      fillEllipse(ctx, slick.position.x, slick.position.y, ITEM.slickRadius, ITEM.slickRadius * 0.55);
      ctx.fillStyle = 'rgba(176,107,255,0.55)';
      fillEllipse(ctx, slick.position.x - 5, slick.position.y - 3, 7, 2);
    }
  }

  /** Everything that stands on the pitch, drawn back to front. */
  private drawActors(ctx: Ctx, match: Match): void {
    const actors = [
      ...match.players.map((player) => ({ y: player.position.y, draw: () => this.drawPlayer(ctx, match, player) })),
      ...match.crates.map((crate) => ({ y: crate.position.y, draw: () => this.drawCrate(ctx, crate) })),
      { y: match.ball.position.y + 0.5, draw: () => this.drawBall(ctx, match) },
    ];
    actors.sort((a, b) => a.y - b.y).forEach((actor) => actor.draw());
  }

  private drawCrate(ctx: Ctx, crate: Match['crates'][number]): void {
    if (crate.life < 3 && Math.floor(crate.life * 8) % 2) return;
    const { x, y } = crate.position;
    const hover = Math.sin(this.time * 4) * 3 + 10;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    fillEllipse(ctx, x, y, 11, 4);
    ctx.fillStyle = '#180e26';
    fillEllipse(ctx, x, y - hover, 14, 14);
    ctx.fillStyle = '#fff7d6';
    fillEllipse(ctx, x, y - hover, 12, 12);
    drawItemIcon(ctx, crate.item, x, y - hover, 18);
  }

  private drawPlayer(ctx: Ctx, match: Match, player: Player): void {
    const size = bodyScale(player);
    const { x, y } = player.position;
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    fillEllipse(ctx, x, y, 12 * size, 5 * size);
    this.drawControlRing(ctx, match, player);
    if (player.magnetTime > 0) drawPulse(ctx, player.position, (this.time * 60) % 50, '#ff4f6d');

    const isCelebrating = match.phase === 'goal' && player.side === match.lastScoringSide;
    const jump = isCelebrating ? Math.abs(Math.sin(this.time * 9 + player.id)) * 12 : 0;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(y - jump));
    ctx.scale(size, size);
    this.tilt(ctx, player);
    if (player.protection > 0 && player.stance === 'active' && Math.floor(this.time * 16) % 2) ctx.globalAlpha = 0.55;
    ctx.drawImage(this.spriteFor(match, player, isCelebrating), -SPRITE.footX, -SPRITE.footY);
    ctx.restore();
    this.drawCondition(ctx, player, size);
  }

  private spriteFor(match: Match, player: Player, isCelebrating: boolean): HTMLCanvasElement {
    const { team } = match.teams[player.side];
    const pose: Pose = isCelebrating ? 'cheer' : player.stance === 'dive' || (player.isKeeper && match.ball.isShot) ? 'reach' : 'run';
    const stride = Math.floor((this.strides.get(player.id) ?? 0) / STRIDE_LENGTH) % 4;
    return playerSprite({
      character: player.character, kit: player.isKeeper ? team.keeperKit : team.kit,
      facing: isCelebrating ? vec(0, 1) : player.facing, frame: stride, pose,
    });
  }

  private tilt(ctx: Ctx, player: Player): void {
    const lean = player.velocity.x < 0 || (player.velocity.x === 0 && player.facing.x < 0) ? -1 : 1;
    if (player.stance === 'down') { ctx.translate(-lean * 18, -6); ctx.rotate((lean * Math.PI) / 2); }
    if (player.stance === 'lunge') ctx.rotate(lean * 0.6);
    if (player.stance === 'dive') ctx.rotate(Math.sign(player.velocity.y) * 0.75);
  }

  private drawControlRing(ctx: Ctx, match: Match, player: Player): void {
    const index = match.controllers.findIndex((controller) => controller.playerId === player.id);
    if (index < 0) return;
    const color = PAD_COLORS[index]!;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(player.position.x, player.position.y, 16, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    const top = player.position.y - 62 * bodyScale(player);
    drawText(ctx, `P${index + 1}`, player.position.x, top, { color, outline: '#180e26', align: 'center' });
    ctx.fillStyle = '#180e26';
    ctx.fillRect(player.position.x - 13, player.position.y + 9, 26, 4);
    ctx.fillStyle = '#5fe37a';
    ctx.fillRect(player.position.x - 12, player.position.y + 10, Math.round(24 * player.energy), 2);
  }

  private drawCondition(ctx: Ctx, player: Player, size: number): void {
    const { x, y } = player.position;
    if (player.stance === 'frozen') {
      ctx.fillStyle = 'rgba(127,224,255,0.55)';
      ctx.fillRect(x - 16 * size, y - 48 * size, 32 * size, 52 * size);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.fillRect(x - 12 * size, y - 44 * size, 3, 14);
    }
    if (player.stance === 'down') this.drawDizzyStars(ctx, player.position);
    if (player.charge > 0) drawChargeBar(ctx, player);
  }

  private drawDizzyStars(ctx: Ctx, { x, y }: Vec): void {
    ctx.fillStyle = '#ffe14a';
    for (let index = 0; index < 3; index += 1) {
      const angle = this.time * 7 + (index * Math.PI * 2) / 3;
      ctx.fillRect(Math.round(x + Math.cos(angle) * 14), Math.round(y - 24 + Math.sin(angle) * 5), 3, 3);
    }
  }

  private drawBall(ctx: Ctx, match: Match): void {
    const { ball } = match;
    if (ball.effect === 'phantom') {
      if (Math.floor(this.time * 20) % 4 === 0) drawPulse(ctx, ball.position, 5, 'rgba(255,255,255,0.5)');
      return;
    }
    const spread = ball.effect === 'splitter' ? ball.flightTime * STAR_SHOT.splitSpread : 0;
    const offsets = spread > 0 ? [-spread, 0, spread] : [0];
    offsets.forEach((offset) => this.drawBallAt(ctx, vec(ball.position.x, ball.position.y + offset), ball.height));
  }

  private drawBallAt(ctx: Ctx, { x, y }: Vec, height: number): void {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    fillEllipse(ctx, x, y, Math.max(2, BALL_RADIUS - height / 40), 2);
    const centerY = y - height - BALL_RADIUS;
    ctx.fillStyle = '#180e26';
    fillEllipse(ctx, x, centerY, BALL_RADIUS + 1, BALL_RADIUS + 1);
    ctx.fillStyle = '#ffffff';
    fillEllipse(ctx, x, centerY, BALL_RADIUS, BALL_RADIUS);
    const roll = Math.floor((x + y) / 4) % 3;
    ctx.fillStyle = '#e8372c';
    ctx.fillRect(Math.round(x) - 3 + roll * 2, Math.round(centerY) - 1 + (roll % 2), 3, 3);
    ctx.fillStyle = '#c7cfe0';
    ctx.fillRect(Math.round(x) - 2, Math.round(centerY) + 4, 4, 1);
  }

  private drawOffscreenMarkers(ctx: Ctx, match: Match, corner: Vec): void {
    match.controllers.forEach((controller, index) => {
      const { position } = playerById(match, controller.playerId);
      const x = position.x - corner.x;
      const y = position.y - corner.y;
      if (x > 0 && x < VIEW.width && y > 0 && y < VIEW.height + 30) return;
      const label = `P${index + 1}`;
      drawText(ctx, x <= 0 ? `<${label}` : x >= VIEW.width ? `${label}>` : label, clamp(x, 24, VIEW.width - 24), clamp(y, 60, VIEW.height - 20),
        { color: PAD_COLORS[index]!, outline: '#180e26', align: 'center', scale: 2 });
    });
  }
}

function drawPulse(ctx: Ctx, { x, y }: Vec, radius: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, radius, radius * 0.6, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawChargeBar(ctx: Ctx, player: Player): void {
  const x = Math.round(player.position.x) - 15;
  const y = Math.round(player.position.y) - 52;
  ctx.fillStyle = '#180e26';
  ctx.fillRect(x, y, 30, 6);
  ctx.fillStyle = player.charge >= 1 ? '#ff4632' : player.charge > 0.6 ? '#ff9a1f' : '#ffe14a';
  ctx.fillRect(x + 1, y + 1, Math.round(28 * player.charge), 4);
}

function drawCountdown(ctx: Ctx, match: Match): void {
  const label = match.phaseTime > 0.6 ? 'READY...' : 'BATTLE!';
  drawText(ctx, label, VIEW.width / 2, VIEW.height * 0.17, { scale: 4, align: 'center', color: '#ffe14a', outline: '#180e26' });
}

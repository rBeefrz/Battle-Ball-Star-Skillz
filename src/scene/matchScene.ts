import {
  AdditiveBlending, BoxGeometry, CanvasTexture, CircleGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, Quaternion, RingGeometry, SphereGeometry, Sprite, SpriteMaterial, SRGBColorSpace, Vector3,
} from 'three';
import { clamp, distance, magnitude, subtract, type Vec } from '../core/vec.ts';
import { createLayer } from '../render/canvas.ts';
import { type Effects, MAX_PARTICLES } from '../render/effects.ts';
import { drawItemIcon } from '../render/icons.ts';
import { attackDirection, bodyScale } from '../sim/queries.ts';
import { GOAL, ITEM, PITCH, STAR_SHOT } from '../sim/tuning.ts';
import type { Crate, EventKind, ItemKind, Match, Player, Stance, TeamSide } from '../sim/types.ts';
import { Bobblehead } from './bobblehead.ts';
import { headingOf, toWorld } from './coordinates.ts';
import type { Action, Fall, Kick } from './action.ts';
import { animate } from './poser.ts';
import { SkidMarks } from './skidMarks.ts';
import type { Stage } from './stage.ts';
import { ballTexture, brickTexture, softSpotTexture } from './textures.ts';

export const PAD_COLORS = ['#ffe14a', '#5fe3ff'];
const BALL_RADIUS = 6;
const CAMERA = { nearest: 390, furthest: 540, room: 1.15, pitch: 0.56, follow: 5, zoom: 1.6, lead: 0.24, aimHeight: 20 };
/** The camera keeps this many of the players closest to the ball in the picture. */
const PLAYERS_IN_SHOT = 4;
const WIDEST_GLANCE = 0.95;
const TURN_SPEED = 14;
const KICK_EVENTS: Partial<Record<EventKind, Kick>> = { pass: 'pass', shot: 'strike', starShot: 'strike' };
const FORWARD_FALLS: readonly Fall[] = ['faceplant', 'trip'];
const SIDES: readonly TeamSide[] = ['home', 'away'];

/** Each player has two outfits ready, so that going in goal is an instant change. */
interface Actor {
  body: Group; outfield: Bobblehead; keeper: Bobblehead; ring: Mesh; ice: Mesh;
  strides: number; sinceGettingUp: number; sinceKick: number; kick: Kick; fall: Fall; falls: number; celebratingFor: number; holdingFor: number;
  stance: Stance; previousStance: Stance; sinceStance: number; diveSide: number;
}

/** Darkens the grass right under a player, so that they stand on it instead of floating. */
function contactShadow(): Mesh {
  const shadow = floorDisc(new CircleGeometry(17, 24), new MeshBasicMaterial({ map: softSpotTexture(), transparent: true, depthWrite: false }));
  shadow.position.y = 0.45;
  return shadow;
}

/** How far to turn the head to watch the ball: positive is to their left. */
function glanceAtBall(match: Match, player: Player, heading: number): number {
  if (match.ball.ownerId === player.id) return 0;
  const gap = headingOf(subtract(match.ball.position, player.position)) - heading;
  return clamp(Math.atan2(Math.sin(gap), Math.cos(gap)), -WIDEST_GLANCE, WIDEST_GLANCE);
}

const flatMaterial = (color: string, opacity = 1): MeshBasicMaterial =>
  new MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });

function floorDisc(geometry: RingGeometry | CircleGeometry, material: MeshBasicMaterial): Mesh {
  geometry.rotateX(-Math.PI / 2);
  return new Mesh(geometry, material);
}

/** Mirrors one match in the 3D world. It only ever reads the match. */
export class MatchScene {
  private readonly stage: Stage;
  private readonly group = new Group();
  private readonly actors = new Map<number, Actor>();
  private readonly balls: readonly Mesh[];
  private readonly brickWalls: Record<TeamSide, Mesh>;
  private readonly crates = new Map<Crate, Sprite>();
  private readonly crateTextures = new Map<ItemKind, CanvasTexture>();
  private readonly slicks: Mesh[] = [];
  private readonly shockwaves: Mesh[] = [];
  private readonly skidMarks = new SkidMarks(this.group);
  private readonly particles: InstancedMesh;
  private readonly focus = new Vector3();
  private distance = CAMERA.furthest;
  private time = 0;

  constructor(stage: Stage, match: Match) {
    this.stage = stage;
    for (const player of match.players) this.actors.set(player.id, this.createActor(match, player));
    this.balls = [0, 1, 2].map(() => this.createBall());
    this.brickWalls = { home: this.createBrickWall('home'), away: this.createBrickWall('away') };
    this.particles = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial(), MAX_PARTICLES);
    this.particles.instanceMatrix.setUsage(DynamicDrawUsage);
    this.particles.frustumCulled = false;
    this.group.add(this.particles);
    stage.scene.add(this.group);
  }

  dispose(): void {
    this.stage.scene.remove(this.group);
    this.group.traverse((item) => {
      if (item instanceof Mesh) item.geometry.dispose();
    });
  }

  private createActor(match: Match, player: Player): Actor {
    const { team } = match.teams[player.side];
    const { character } = player;
    const outfield = new Bobblehead({ character, kit: team.kit, isKeeper: false });
    const keeper = new Bobblehead({ character, kit: team.keeperKit, isKeeper: true });
    const iceHeight = outfield.standingHeight + 8;
    const ring = floorDisc(new RingGeometry(13, 16.5, 36), flatMaterial('#ffffff', 0.95));
    const ice = new Mesh(new BoxGeometry(30, iceHeight, 30), new MeshStandardMaterial({
      color: '#a8e6ff', transparent: true, opacity: 0.5, roughness: 0.08,
    }));
    ice.position.y = iceHeight / 2;
    const body = new Group();
    body.rotation.y = headingOf(player.facing);
    body.add(outfield.root, keeper.root, ice, contactShadow());
    this.group.add(body, ring);
    return {
      body, outfield, keeper, ring, ice, strides: 0, sinceGettingUp: Infinity, sinceKick: Infinity, kick: 'pass', fall: 'backwards', falls: 0, celebratingFor: 0, holdingFor: 0,
      stance: 'active', previousStance: 'active', sinceStance: 0, diveSide: 0,
    };
  }

  private createBall(): Mesh {
    const mesh = new Mesh(new SphereGeometry(BALL_RADIUS, 26, 18), new MeshStandardMaterial({ map: ballTexture(), roughness: 0.35, emissive: '#ff5a1a', emissiveIntensity: 0 }));
    mesh.castShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  private createBrickWall(side: TeamSide): Mesh {
    const wall = new Mesh(
      new BoxGeometry(8, GOAL.height + 4, GOAL.halfMouth * 2),
      new MeshStandardMaterial({ map: brickTexture(1.4, 1), roughness: 0.9, color: '#ffd9c4' }),
    );
    wall.position.x = -attackDirection(side) * PITCH.halfLength;
    wall.castShadow = true;
    this.group.add(wall);
    return wall;
  }

  // ---- Every frame -------------------------------------------------------

  /** Call once per simulation step, because events only last that long. */
  noticeEvents(match: Match): void {
    this.skidMarks.notice(match);
    this.noticeKick(match);
  }

  private noticeKick(match: Match): void {
    const kick = match.events.map(({ kind }) => KICK_EVENTS[kind]).find((found) => found !== undefined);
    const kicker = match.players.find(({ id }) => id === match.ball.lastKickerId);
    if (!kick || !kicker) return;
    const actor = this.actors.get(kicker.id)!;
    actor.sinceKick = 0;
    actor.kick = kicker.isKeeper && kick === 'pass' ? 'throw' : kick;
  }

  update(match: Match, effects: Effects, seconds: number): void {
    this.time += seconds;
    for (const player of match.players) this.updateActor(match, player, seconds);
    this.updateBalls(match, seconds);
    this.updateBrickWalls(match);
    this.updateCrates(match);
    this.updateSlicks(match);
    this.skidMarks.update(match, seconds);
    this.updateShockwaves(effects);
    this.updateParticles(effects);
    this.moveCamera(match, effects, seconds);
  }

  private updateActor(match: Match, player: Player, seconds: number): void {
    const actor = this.actors.get(player.id)!;
    const { body, outfield, keeper, ring, ice } = actor;
    const figure = player.isKeeper ? keeper : outfield;
    const speed = magnitude(player.velocity);
    actor.strides += (speed * seconds) / strideLength(figure);
    actor.sinceKick += seconds;
    actor.sinceGettingUp += seconds;
    this.followStance(actor, player, seconds);
    const isCelebrating = match.phase === 'goal' && player.side === match.lastScoringSide;
    actor.celebratingFor = isCelebrating ? actor.celebratingFor + seconds : 0;
    actor.holdingFor = player.isKeeper && match.ball.ownerId === player.id ? actor.holdingFor + seconds : 0;

    body.position.copy(toWorld(player.position));
    body.scale.setScalar(bodyScale(player));
    this.turnTowards(body, isCelebrating ? 0 : headingOf(player.facing), seconds);
    animate(figure, this.describe(match, player, actor), seconds);

    ice.visible = player.stance === 'frozen';
    const isBlinking = player.protection > 0 && player.stance === 'active' && Math.floor(this.time * 14) % 2 === 0;
    outfield.root.visible = !player.isKeeper && !isBlinking;
    keeper.root.visible = player.isKeeper && !isBlinking;
    this.updateRing(match, player, ring);
  }

  private describe(match: Match, player: Player, actor: Actor): Action {
    const { stance, previousStance, sinceStance, strides, sinceGettingUp, sinceKick, kick, fall, celebratingFor, holdingFor, diveSide } = actor;
    return {
      stance, previousStance, sinceStance, strides, sinceGettingUp, sinceKick, kick, fall, celebratingFor, holdingFor, diveSide,
      hasConceded: match.phase === 'goal' && player.side !== match.lastScoringSide,
      isSprinting: player.isSprinting, isKeeper: player.isKeeper,
      stanceLeft: player.stanceTime, speed: magnitude(player.velocity), charge: player.charge,
      isReaching: player.isKeeper && match.ball.isShot, glance: glanceAtBall(match, player, actor.body.rotation.y), time: this.time + player.id,
    };
  }

  private followStance(actor: Actor, player: Player, seconds: number): void {
    actor.sinceStance += seconds;
    if (actor.stance === player.stance) return;
    if (actor.stance === 'down') actor.sinceGettingUp = 0;
    actor.previousStance = actor.stance;
    actor.stance = player.stance;
    actor.sinceStance = 0;
    if (player.stance === 'down') this.chooseFall(actor, player);
    if (player.stance === 'dive') actor.diveSide = Math.sign(-Math.sin(headingOf(player.facing)) * player.velocity.y);
  }

  /** Pushed from behind they go down on their face, otherwise on their back. */
  private chooseFall(actor: Actor, { velocity, facing }: Player): void {
    actor.falls += 1;
    const isPushedForwards = velocity.x * facing.x + velocity.y * facing.y > 0;
    actor.fall = isPushedForwards ? FORWARD_FALLS[actor.falls % FORWARD_FALLS.length]! : 'backwards';
  }

  private turnTowards(body: Group, heading: number, seconds: number): void {
    const gap = heading - body.rotation.y;
    const shortest = Math.atan2(Math.sin(gap), Math.cos(gap));
    body.rotation.y += shortest * (1 - Math.exp(-TURN_SPEED * seconds));
  }

  private updateRing(match: Match, player: Player, ring: Mesh): void {
    const pad = match.controllers.findIndex((controller) => controller.playerId === player.id);
    const isMagnetic = player.magnetTime > 0;
    ring.visible = pad >= 0 || isMagnetic;
    if (!ring.visible) return;
    ring.position.copy(toWorld(player.position, 0.8));
    ring.scale.setScalar(isMagnetic ? 1 + ((this.time * 3) % 1) * 2.2 : bodyScale(player));
    (ring.material as MeshBasicMaterial).color.set(isMagnetic ? '#ff4f6d' : PAD_COLORS[pad]!);
  }

  private updateBalls(match: Match, seconds: number): void {
    const { ball } = match;
    const spread = ball.effect === 'splitter' ? ball.flightTime * STAR_SHOT.splitSpread : 0;
    const isOnFire = ball.effect === 'fire' || ball.effect === 'comet' || ball.effect === 'zigzag';
    const isVanishing = ball.effect === 'phantom' && Math.floor(this.time * 20) % 6 !== 0;
    this.balls.forEach((mesh, index) => {
      const offset = [0, -spread, spread][index]!;
      mesh.visible = !isVanishing && (index === 0 || spread > 0);
      mesh.position.copy(toWorld({ x: ball.position.x, y: ball.position.y + offset }, ball.height + BALL_RADIUS));
      roll(mesh, ball.velocity, seconds);
      (mesh.material as MeshStandardMaterial).emissiveIntensity = isOnFire ? 1.6 : 0;
    });
  }

  private updateBrickWalls(match: Match): void {
    for (const side of SIDES) {
      const wall = this.brickWalls[side];
      const { brickTime } = match.teams[side];
      const rise = Math.min(1, brickTime * 2.5, (ITEM.brickTime - brickTime) * 5 + 0.05);
      wall.visible = brickTime > 0;
      wall.position.y = (GOAL.height / 2 + 2) * (2 * rise - 1);
    }
  }

  private updateCrates(match: Match): void {
    for (const [crate, sprite] of this.crates) {
      if (match.crates.includes(crate)) continue;
      this.group.remove(sprite);
      this.crates.delete(crate);
    }
    for (const crate of match.crates) {
      const sprite = this.crates.get(crate) ?? this.addCrate(crate);
      const isExpiring = crate.life < 3 && Math.floor(crate.life * 8) % 2 === 1;
      sprite.visible = !isExpiring;
      sprite.position.copy(toWorld(crate.position, 24 + Math.sin(this.time * 4) * 4));
    }
  }

  private addCrate(crate: Crate): Sprite {
    const sprite = new Sprite(new SpriteMaterial({ map: this.crateTexture(crate.item) }));
    sprite.scale.setScalar(34);
    this.group.add(sprite);
    this.crates.set(crate, sprite);
    return sprite;
  }

  private crateTexture(item: ItemKind): CanvasTexture {
    const cached = this.crateTextures.get(item);
    if (cached) return cached;
    const ctx = createLayer(128, 128);
    for (const [radius, color] of [[62, '#2a1a3e'], [55, '#ffd84a'], [48, '#fff9e2']] as const) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(64, 64, radius, 0, Math.PI * 2);
      ctx.fill();
    }
    drawItemIcon(ctx, item, 64, 64, 72);
    const texture = new CanvasTexture(ctx.canvas);
    texture.colorSpace = SRGBColorSpace;
    this.crateTextures.set(item, texture);
    return texture;
  }

  private updateSlicks(match: Match): void {
    match.slicks.forEach((slick, index) => {
      const mesh = this.slicks[index] ??= this.addFloor(floorDisc(new CircleGeometry(ITEM.slickRadius, 28), flatMaterial('#1d1430', 0.86)));
      mesh.position.copy(toWorld(slick.position, 0.6));
    });
    this.slicks.forEach((mesh, index) => { mesh.visible = index < match.slicks.length; });
  }

  private updateShockwaves({ rings }: Effects): void {
    rings.forEach((ring, index) => {
      const mesh = this.shockwaves[index] ??= this.addFloor(floorDisc(new RingGeometry(0.88, 1, 48), flatMaterial('#ffffff')));
      const material = mesh.material as MeshBasicMaterial;
      material.color.set(ring.color);
      material.opacity = Math.min(1, ring.life * 3);
      material.blending = AdditiveBlending;
      mesh.position.copy(toWorld(ring, 2));
      mesh.scale.setScalar(ring.radius);
    });
    this.shockwaves.forEach((mesh, index) => { mesh.visible = index < rings.length; });
  }

  private addFloor(mesh: Mesh): Mesh {
    this.group.add(mesh);
    return mesh;
  }

  private updateParticles({ particles }: Effects): void {
    const matrix = new Matrix4();
    const upright = new Quaternion();
    const color = new Color();
    particles.slice(0, MAX_PARTICLES).forEach((particle, index) => {
      const size = particle.size * 1.25;
      matrix.compose(toWorld(particle, particle.height), upright, new Vector3(size, size, size));
      this.particles.setMatrixAt(index, matrix);
      this.particles.setColorAt(index, color.set(particle.color));
    });
    this.particles.count = Math.min(particles.length, MAX_PARTICLES);
    this.particles.instanceMatrix.needsUpdate = true;
    if (this.particles.instanceColor) this.particles.instanceColor.needsUpdate = true;
  }

  private moveCamera(match: Match, { shake }: Effects, seconds: number): void {
    const { ball } = match;
    const lead = clamp(ball.velocity.x * CAMERA.lead, -80, 80);
    const target = new Vector3(clamp(ball.position.x + lead, -235, 235), CAMERA.aimHeight, clamp(ball.position.y * 0.75, -110, 105));
    const isFirstFrame = this.time <= seconds;
    this.focus.lerp(target, isFirstFrame ? 1 : 1 - Math.exp(-CAMERA.follow * seconds));
    const zoom = isFirstFrame ? 1 : 1 - Math.exp(-CAMERA.zoom * seconds);
    this.distance += (distanceToFit(match) - this.distance) * zoom;
    const jolt = (): number => (Math.random() - 0.5) * shake;
    const at = this.focus.clone().add(new Vector3(jolt(), jolt(), 0));
    const from = at.clone().add(new Vector3(0, Math.sin(CAMERA.pitch) * this.distance, Math.cos(CAMERA.pitch) * this.distance));
    this.stage.look(from, at);
  }
}

/** Moves in on a scrap and backs off when play is spread out. */
function distanceToFit({ players, ball }: Match): number {
  const gaps = players.map(({ position }) => distance(position, ball.position)).sort((a, b) => a - b);
  return clamp(CAMERA.nearest + (gaps[PLAYERS_IN_SHOT - 1]! - 60) * CAMERA.room, CAMERA.nearest, CAMERA.furthest);
}

/** Short legs take more steps to cover the same ground. */
const strideLength = ({ legLength }: Bobblehead): number => 30 + legLength * 2;

function roll(mesh: Mesh, velocity: Vec, seconds: number): void {
  const speed = magnitude(velocity);
  if (speed < 1) return;
  const axis = new Vector3(velocity.y / speed, 0, -velocity.x / speed);
  mesh.quaternion.premultiply(new Quaternion().setFromAxisAngle(axis, (speed * seconds) / BALL_RADIUS));
}

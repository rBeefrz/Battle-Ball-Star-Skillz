import { type Group, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { add, distance, magnitude, scale, type Vec } from '../core/vec.ts';
import type { Match, Player } from '../sim/types.ts';
import { headingOf, toWorld } from './coordinates.ts';
import { skidTexture } from './textures.ts';

interface Skid { mesh: Mesh<PlaneGeometry, MeshBasicMaterial>; from: Vec; playerId: number; age: number }

const FADE_TIME = 9;
const LONGEST_SKID = 1.2;
const SLOWEST_SKID = 50;
const WIDTH = 13;
const DARKNESS = 0.9;

/** Muddy streaks left on the lawn by slide tackles. */
export class SkidMarks {
  private readonly group: Group;
  private readonly texture = skidTexture();
  private skids: Skid[] = [];

  constructor(group: Group) {
    this.group = group;
  }

  notice(match: Match): void {
    for (const { kind, at, playerId } of match.events) {
      if (kind === 'slide' && playerId !== undefined) this.skids.push(this.createSkid(at, playerId));
    }
  }

  update({ players }: Match, seconds: number): void {
    for (const skid of this.skids) {
      const slider = players.find(({ id }) => id === skid.playerId);
      if (slider && skid.age < LONGEST_SKID && isSkidding(slider)) stretch(skid, slider);
      skid.age += seconds;
      skid.mesh.material.opacity = DARKNESS * Math.max(0, 1 - skid.age / FADE_TIME);
    }
    this.skids.filter(({ age }) => age >= FADE_TIME).forEach(({ mesh }) => {
      this.group.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    });
    this.skids = this.skids.filter(({ age }) => age < FADE_TIME);
  }

  private createSkid(at: Vec, playerId: number): Skid {
    const geometry = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const mesh = new Mesh(geometry, new MeshBasicMaterial({ map: this.texture, transparent: true, depthWrite: false }));
    mesh.scale.setScalar(0.01);
    this.group.add(mesh);
    return { mesh, from: { ...at }, playerId, age: 0 };
  }
}

/** Tacklers keep skidding on their backside for a moment after the tackle itself. */
const isSkidding = ({ stance, velocity }: Player): boolean =>
  stance === 'slide' || (stance === 'recover' && magnitude(velocity) > SLOWEST_SKID);

function stretch({ mesh, from }: Skid, { position, facing }: Player): void {
  mesh.position.copy(toWorld(scale(add(from, position), 0.5), 0.5));
  mesh.rotation.y = headingOf(facing);
  mesh.scale.set(WIDTH, 1, Math.max(0.01, distance(from, position)));
}

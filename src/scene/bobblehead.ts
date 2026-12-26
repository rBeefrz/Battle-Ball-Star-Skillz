import {
  type BufferGeometry, CapsuleGeometry, CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, SphereGeometry, Vector2,
} from 'three';
import type { Character, Kit } from '../data/teams.ts';
import { buildHead, HEAD_LIFT, HEAD_RADIUS } from './head.ts';
import { assemble, part } from './parts.ts';
import { shirtTexture } from './textures.ts';

const LEG_LENGTH = 15;
const TORSO_LENGTH = 16;
const BLACK = '#1d1c22';
const GLOVE_WHITE = '#f8f8f2';

export interface Outfit { character: Character; kit: Kit; isKeeper: boolean }

interface Limb { upper: Group; lower: Group }
interface Measures { leg: number; torso: number; girth: number }

/** A jointed cartoon footballer. Poses are applied from outside by turning its joints. */
export class Bobblehead {
  readonly root = new Group();
  /** Tips the whole figure over: falls, dives and shoulder charges. */
  readonly tilt = new Group();
  readonly pelvis = new Group();
  readonly spine = new Group();
  readonly head: Mesh;
  readonly arms: readonly [Limb, Limb];
  readonly legs: readonly [Limb, Limb];
  readonly standingHeight: number;
  readonly legLength: number;

  constructor(outfit: Outfit) {
    const { height = 1, girth = 1 } = outfit.character;
    const measures: Measures = { leg: LEG_LENGTH * height ** 2, torso: TORSO_LENGTH * height ** 1.1, girth };
    this.legLength = measures.leg + 2;
    this.standingHeight = this.legLength + measures.torso + HEAD_LIFT + HEAD_RADIUS;
    this.head = buildHead(outfit.character);
    this.head.position.y = measures.torso + HEAD_LIFT - 2;
    this.arms = [buildArm(outfit, measures, -1), buildArm(outfit, measures, 1)];
    this.legs = [buildLeg(outfit, measures, -1), buildLeg(outfit, measures, 1)];

    this.root.add(this.tilt);
    this.tilt.add(this.pelvis);
    this.pelvis.position.y = this.legLength;
    this.pelvis.add(buildShorts(outfit.kit, measures), this.spine, ...this.legs.map((leg) => leg.upper));
    this.spine.add(buildTorso(outfit.kit, measures), buildNeck(outfit, measures), this.head, ...this.arms.map((arm) => arm.upper));
  }
}

function buildTorso(kit: Kit, { torso, girth }: Measures): Mesh {
  const tummy = Math.max(0, girth - 1.1) * 4;
  const outline = [[6.6, 0], [7.5 + tummy, 2.5], [7.8 + tummy, 6], [7.6 + tummy * 0.4, 9.5], [6.9, 12.8], [4.4, 15.2], [0.05, 16]];
  const profile = outline.map(([radius, y]) => new Vector2(radius! * girth, (y! / 16) * torso));
  // Starting at the back puts the middle of the texture on the chest.
  const geometry = new LatheGeometry(profile, 28, Math.PI);
  geometry.scale(1, 1, 0.82);
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ map: shirtTexture(kit), roughness: 0.55 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const buildNeck = ({ character }: Outfit, { torso }: Measures): Mesh =>
  assemble([part(new CylinderGeometry(3.4, 4, 5, 14), character.skin, { at: [0, torso, 0] })]);

const buildShorts = (kit: Kit, { girth }: Measures): Mesh => assemble([
  part(new SphereGeometry(7.4, 22, 12), kit.shorts, { at: [0, 0.2, 0], size: [girth, 0.55, 0.84 * girth] }),
]);

function buildArm({ character, kit, isKeeper }: Outfit, { torso, girth }: Measures, side: -1 | 1): Limb {
  const thickness = 0.72 + girth * 0.28;
  const length = 5.6 * (torso / TORSO_LENGTH);
  const upper = new Group();
  const lower = new Group();
  upper.position.set(side * (6.9 * girth + 0.6), torso * 0.84, 0);
  upper.add(assemble([
    part(new CapsuleGeometry(2.5 * thickness, length * 0.7, 5, 12), kit.shirt, { at: [0, -length * 0.42, 0] }),
    part(new CylinderGeometry(2.62 * thickness, 2.75 * thickness, 1, 14), kit.trim, { at: [0, -length * 0.98, 0] }),
    part(new CapsuleGeometry(1.85 * thickness, 2.4, 4, 10), isKeeper ? kit.shirt : character.skin, { at: [0, -length * 1.1, 0] }),
  ]));
  lower.position.y = -length * 1.3;
  lower.add(assemble([
    part(new CapsuleGeometry(1.8 * thickness, length * 0.75, 4, 10), isKeeper ? kit.shirt : character.skin, { at: [0, -length * 0.5, 0] }),
    ...(isKeeper ? gloveParts(kit.trim, length) : [part(new SphereGeometry(2.5 * thickness, 14, 10), character.skin, { at: [0, -length * 1.25, 0], size: [0.85, 1.1, 1] })]),
  ]));
  upper.add(lower);
  return { upper, lower };
}

/** Big padded gloves, easy to spot from the far side of the garden. */
const gloveParts = (cuffColor: string, armLength: number): BufferGeometry[] => [
  part(new SphereGeometry(4.3, 16, 12), GLOVE_WHITE, { at: [0, -armLength * 1.35, 0], size: [0.72, 1.15, 1] }),
  part(new CapsuleGeometry(1.4, 2.4, 4, 8), GLOVE_WHITE, { at: [0, -armLength * 1.2, 3.6], turn: [0.6, 0, 0] }),
  part(new CylinderGeometry(2.7, 3, 2.4, 16), cuffColor, { at: [0, -armLength * 0.8, 0] }),
];

function buildLeg({ character, kit }: Outfit, { leg, girth }: Measures, side: -1 | 1): Limb {
  const thickness = 0.75 + girth * 0.25;
  const half = leg / 2;
  const upper = new Group();
  const lower = new Group();
  upper.position.set(side * 3.7 * girth, 0, 0);
  upper.add(assemble([
    part(new CylinderGeometry(3.6 * thickness, 4 * thickness, half * 0.85, 16), kit.shorts, { at: [0, -half * 0.42, 0] }),
    part(new CapsuleGeometry(2.4 * thickness, half * 0.5, 4, 12), character.skin, { at: [0, -half * 0.75, 0] }),
  ]));
  lower.position.y = -half;
  lower.add(assemble([
    part(new CapsuleGeometry(2.25 * thickness, half * 0.55, 4, 12), sockColor(kit), { at: [0, -half * 0.5, 0] }),
    part(new CylinderGeometry(2.6 * thickness, 2.6 * thickness, 1.1, 14), kit.shirt, { at: [0, -half * 0.16, 0] }),
    ...bootParts(character.boots ?? BLACK, half),
  ]));
  upper.add(lower);
  return { upper, lower };
}

const sockColor = (kit: Kit): string => kit.trim;

const bootParts = (color: string, half: number): BufferGeometry[] => [
  part(new SphereGeometry(3.3, 16, 10), color, { at: [0, -half - 0.2, 1.5], size: [0.92, 0.72, 1.6] }),
  part(new CylinderGeometry(2.7, 2.9, 2.6, 14), color, { at: [0, -half + 1, -0.4] }),
  part(new SphereGeometry(3.3, 14, 6), '#0d0d10', { at: [0, -half - 1.6, 1.5], size: [0.94, 0.26, 1.62] }),
];

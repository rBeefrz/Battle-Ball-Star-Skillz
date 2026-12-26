import {
  BoxGeometry, type BufferGeometry, CapsuleGeometry, CylinderGeometry, Group, LatheGeometry, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector2,
} from 'three';
import type { Character, Kit } from '../data/teams.ts';
import { shade } from '../render/canvas.ts';
import { buildHead, HEAD_LIFT } from './head.ts';
import { type Mannerisms, mannerismsOf } from './mannerisms.ts';
import { assemble, part } from './parts.ts';
import { HEAD_RADIUS } from './skull.ts';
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
  readonly girth: number;
  readonly mannerisms: Mannerisms;
  /** Fat parts along the spine, as heights above the hips, that must stay out of the ground. */
  readonly bulk: readonly { alongSpine: number; radius: number }[];

  constructor(outfit: Outfit) {
    const { height = 1, girth = 1, headSize = 1 } = outfit.character;
    const measures: Measures = { leg: LEG_LENGTH * height ** 2, torso: TORSO_LENGTH * height ** 1.1, girth };
    this.legLength = measures.leg + 2;
    this.standingHeight = this.legLength + measures.torso + (HEAD_LIFT + HEAD_RADIUS) * headSize;
    this.head = buildHead(outfit.character);
    this.head.scale.setScalar(headSize);
    this.head.position.y = measures.torso + HEAD_LIFT * headSize - 1.4;
    this.arms = [buildArm(outfit, measures, -1), buildArm(outfit, measures, 1)];
    this.legs = [buildLeg(outfit, measures, -1), buildLeg(outfit, measures, 1)];

    this.girth = girth;
    this.mannerisms = mannerismsOf(outfit.character.id);
    this.bulk = [
      { alongSpine: 0, radius: 5.6 * girth },
      { alongSpine: measures.torso * 0.6, radius: 6 * girth },
      { alongSpine: this.head.position.y, radius: HEAD_RADIUS * headSize },
    ];

    this.root.add(this.tilt);
    this.tilt.add(this.pelvis);
    this.pelvis.position.y = this.legLength;
    this.pelvis.add(buildShorts(outfit.kit, measures), this.spine, ...this.legs.map((leg) => leg.upper));
    this.spine.add(buildTorso(outfit, measures), buildNeck(outfit, measures), this.head, ...this.arms.map((arm) => arm.upper));
  }
}

function buildTorso({ character, kit }: Outfit, { torso, girth }: Measures): Mesh {
  const tummy = Math.max(0, girth - 1.1) * 4;
  const outline = [[6.6, 0], [7.5 + tummy, 2.5], [7.8 + tummy, 6], [7.8 + tummy * 0.4, 9.5], [7.5, 12.6], [5, 15.2], [0.05, 16]];
  const profile = outline.map(([radius, y]) => new Vector2(radius! * girth, (y! / 16) * torso));
  // Starting at the back puts the middle of the texture on the chest.
  const geometry = new LatheGeometry(profile, 28, Math.PI);
  geometry.scale(1, 1, 0.82);
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ map: shirtTexture(kit, character.skin), roughness: 0.55 }));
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
    ...(character.sleeves === 'rolled' ? rolledCuff(kit.shirt, { thickness, length }) : [hem(kit.trim, { thickness, length })]),
    part(new CapsuleGeometry(2.6 * thickness, length * 0.7, 5, 14), kit.shirt, { at: [0, -length * 0.42, 0] }),
    part(new CapsuleGeometry(2 * thickness, 2.4, 4, 12), isKeeper ? kit.shirt : character.skin, { at: [0, -length * 1.1, 0] }),
  ]));
  lower.position.y = -length * 1.3;
  lower.add(assemble([
    part(new CapsuleGeometry(1.95 * thickness, length * 0.75, 4, 12), isKeeper ? kit.shirt : character.skin, { at: [0, -length * 0.5, 0] }),
    ...(isKeeper ? gloveParts(kit.trim, length) : handParts(character.skin, { thickness, length }, side)),
  ]));
  upper.add(lower);
  return { upper, lower };
}

interface ArmSize { thickness: number; length: number }

const hem = (color: string, { thickness, length }: ArmSize): BufferGeometry =>
  part(new CylinderGeometry(2.7 * thickness, 3.05 * thickness, 1.4, 16), color, { at: [0, -length * 0.98, 0] });

/** A long sleeve pushed up into thick folds at the elbow. */
const rolledCuff = (color: string, { thickness, length }: ArmSize): BufferGeometry[] => [0.8, 1.06, 1.3].map((along, fold) =>
  part(new TorusGeometry(2.1 * thickness, 1.05 * thickness, 8, 18), shade(color, 1 - fold * 0.06), { at: [0, -length * along, 0], turn: [Math.PI / 2 + 0.1 * fold, 0, 0] }));

const handParts = (skin: string, { thickness, length }: ArmSize, side: -1 | 1): BufferGeometry[] => [
  part(new SphereGeometry(2.4 * thickness, 14, 10), skin, { at: [0, -length * 1.2, 0], size: [0.75, 1, 1] }),
  part(new SphereGeometry(2.1 * thickness, 14, 10), shade(skin, 0.96), { at: [-side * 0.5, -length * 1.2 - 2.2, 0.4], size: [0.7, 1, 1] }),
  part(new CapsuleGeometry(0.75 * thickness, 1.6, 4, 8), skin, { at: [-side * 0.6, -length * 1.2 - 0.6, 2.5], turn: [0.5, 0, 0] }),
];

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
    part(new CylinderGeometry(3.7 * thickness, 4.3 * thickness, half * 0.95, 18), kit.shorts, { at: [0, -half * 0.42, 0] }),
    part(new BoxGeometry(0.5, half * 0.94, 1.3), kit.shirt, { at: [side * 3.95 * thickness, -half * 0.42, 0], turn: [0, 0, side * 0.08] }),
    part(new CapsuleGeometry(2.4 * thickness, half * 0.5, 4, 12), character.skin, { at: [0, -half * 0.75, 0] }),
  ]));
  lower.position.y = -half;
  lower.add(assemble([
    part(new CapsuleGeometry(2.25 * thickness, half * 0.55, 4, 12), sockColor(kit), { at: [0, -half * 0.5, 0] }),
    part(new CylinderGeometry(2.75 * thickness, 2.65 * thickness, 1.8, 16), shade(kit.trim, 0.93), { at: [0, -half * 0.2, 0] }),
    ...bootParts(character.boots ?? BLACK, half),
  ]));
  upper.add(lower);
  return { upper, lower };
}

const sockColor = (kit: Kit): string => kit.trim;

/** Chunky boots on a studded sole, with pale laces. */
const bootParts = (color: string, half: number): BufferGeometry[] => [
  part(new SphereGeometry(3.6, 18, 12), color, { at: [0, -half + 0.1, 1.9], size: [0.95, 0.78, 1.55] }),
  part(new CylinderGeometry(2.9, 3.2, 3, 16), color, { at: [0, -half + 1.4, -0.5] }),
  part(new SphereGeometry(3.6, 18, 6), shade(color, 0.6), { at: [0, -half - 1.4, 1.9], size: [0.98, 0.3, 1.6] }),
  ...[1.6, 2.9, 4.2].map((z) => part(new BoxGeometry(2.6, 0.45, 0.5), '#e9e4d8', { at: [0, -half + 3.35 - z * 0.24, z], turn: [0.3, 0, 0] })),
  ...[[-1.8, -1.6], [1.8, -1.6], [-1.9, 3.6], [1.9, 3.6], [0, 6]].map(([x, z]) =>
    part(new CylinderGeometry(0.65, 0.5, 1, 8), shade(color, 0.5), { at: [x!, -half - 2.3, z!] })),
];

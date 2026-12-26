import {
  BoxGeometry, type BufferGeometry, CapsuleGeometry, CylinderGeometry, Group, LatheGeometry, Mesh, SphereGeometry, TorusGeometry, Vector2,
} from 'three';
import type { Character, Kit } from '../data/teams.ts';
import { shade } from '../render/canvas.ts';
import { finishedMaterial } from './finishes.ts';
import type { Mood } from './face.ts';
import { buildHead, HEAD_LIFT } from './head.ts';
import { type Mannerisms, mannerismsOf } from './mannerisms.ts';
import { assemble, part } from './parts.ts';
import { HEAD_RADIUS } from './skull.ts';
import { shirtTexture } from './textures.ts';

const LEG_LENGTH = 18.5;
const TORSO_LENGTH = 18;
const HEAD_SCALE = 0.88;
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
    const { height = 1, girth = 1 } = outfit.character;
    const headSize = HEAD_SCALE * (outfit.character.headSize ?? 1);
    const measures: Measures = { leg: LEG_LENGTH * height ** 1.7, torso: TORSO_LENGTH * height ** 1.1, girth };
    this.legLength = measures.leg + 2;
    this.standingHeight = this.legLength + measures.torso + (HEAD_LIFT + HEAD_RADIUS) * headSize;
    this.head = buildHead(outfit.character);
    this.head.scale.setScalar(headSize);
    this.head.position.y = measures.torso + HEAD_LIFT * headSize - 0.6;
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
    this.show('smirk');
  }

  /** Puts on one of the faces that every head carries. */
  show(mood: Mood): void {
    for (const face of this.head.children) face.visible = face.name === mood;
  }
}

function buildTorso({ character, kit }: Outfit, { torso, girth }: Measures): Mesh {
  const tummy = Math.max(0, girth - 1.1) * 4;
  const outline = [[8.5 + tummy * 0.1, -2.8], [8.2 + tummy * 0.8, 0.8], [7.7 + tummy, 4.4], [7.7 + tummy * 0.6, 8], [7.9, 11.4], [6.9, 13.8], [4.4, 15.4], [0.05, 16]];
  const profile = outline.map(([radius, y]) => new Vector2(radius! * girth, (y! / 16) * torso));
  // Starting at the back puts the middle of the texture on the chest.
  const geometry = new LatheGeometry(profile, 28, Math.PI);
  geometry.scale(1, 1, 0.82);
  const mesh = new Mesh(part(geometry, '#ffffff', { finish: 'cloth' }), finishedMaterial({ map: shirtTexture(kit, character) }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

const buildNeck = ({ character }: Outfit, { torso }: Measures): Mesh =>
  assemble([part(new CylinderGeometry(3.4, 4, 5, 14), character.skin, { finish: 'skin', at: [0, torso, 0] })]);

const buildShorts = (kit: Kit, { girth }: Measures): Mesh => assemble([
  part(new SphereGeometry(7.4, 22, 12), kit.shorts, { finish: 'cloth', at: [0, 0.2, 0], size: [0.95 * girth, 0.5, 0.78 * girth] }),
]);

function buildArm({ character, kit, isKeeper }: Outfit, { torso, girth }: Measures, side: -1 | 1): Limb {
  const thickness = 0.72 + girth * 0.28;
  const length = 6.4 * (torso / TORSO_LENGTH);
  const upper = new Group();
  const lower = new Group();
  upper.position.set(side * (6.7 * girth + 0.6), torso * 0.78, 0);
  upper.add(assemble([
    ...(character.sleeves === 'rolled' ? rolledCuff(kit.shirt, { thickness, length }) : [hem(kit.trim, { thickness, length })]),
    part(new CapsuleGeometry(2.6 * thickness, length * 0.7, 5, 14), kit.shirt, { finish: 'cloth', at: [0, -length * 0.42, 0] }),
    part(new CapsuleGeometry(2 * thickness, 2.4, 4, 12), isKeeper ? kit.shirt : character.skin, { finish: isKeeper ? 'cloth' : 'skin', at: [0, -length * 1.1, 0] }),
  ]));
  lower.position.y = -length * 1.3;
  lower.add(assemble([
    part(new CapsuleGeometry(1.95 * thickness, length * 0.75, 4, 12), isKeeper ? kit.shirt : character.skin, { finish: isKeeper ? 'cloth' : 'skin', at: [0, -length * 0.5, 0] }),
    ...(isKeeper ? gloveParts(kit.trim, length) : handParts(character.skin, { thickness, length }, side)),
  ]));
  upper.add(lower);
  return { upper, lower };
}

interface ArmSize { thickness: number; length: number }

const hem = (color: string, { thickness, length }: ArmSize): BufferGeometry =>
  part(new CylinderGeometry(2.7 * thickness, 3.05 * thickness, 1.4, 16), color, { finish: 'cloth', at: [0, -length * 0.98, 0] });

/** A long sleeve pushed up into thick folds at the elbow. */
const rolledCuff = (color: string, { thickness, length }: ArmSize): BufferGeometry[] => [0.8, 1.06, 1.3].map((along, fold) =>
  part(new TorusGeometry(2.1 * thickness, 1.05 * thickness, 8, 18), shade(color, 1 - fold * 0.06), { finish: 'cloth', at: [0, -length * along, 0], turn: [Math.PI / 2 + 0.1 * fold, 0, 0] }));

const FINGERS = [-1.35, -0.45, 0.45, 1.35];

const handParts = (skin: string, { thickness, length }: ArmSize, side: -1 | 1): BufferGeometry[] => {
  const wrist = -length * 1.15;
  return [
    part(new SphereGeometry(2.5 * thickness, 14, 10), skin, { finish: 'skin', at: [0, wrist, 0], size: [0.72, 1, 1] }),
    ...FINGERS.map((across) => part(new CapsuleGeometry(0.62 * thickness, 1.7, 3, 7), shade(skin, 0.97), {
      finish: 'skin', at: [-side * 0.6, wrist - 2.7 * thickness + Math.abs(across) * 0.25, across * thickness], turn: [0, 0, -side * 0.3],
    })),
    part(new CapsuleGeometry(0.75 * thickness, 1.6, 4, 8), skin, { finish: 'skin', at: [-side * 0.7, wrist - 0.6, 2.6 * thickness], turn: [0.6, 0, 0] }),
  ];
};

/** Big padded gloves, easy to spot from the far side of the garden. */
const gloveParts = (cuffColor: string, armLength: number): BufferGeometry[] => [
  part(new SphereGeometry(4.3, 16, 12), GLOVE_WHITE, { finish: 'cloth', at: [0, -armLength * 1.35, 0], size: [0.72, 1.15, 1] }),
  part(new CapsuleGeometry(1.4, 2.4, 4, 8), GLOVE_WHITE, { finish: 'cloth', at: [0, -armLength * 1.2, 3.6], turn: [0.6, 0, 0] }),
  part(new CylinderGeometry(2.7, 3, 2.4, 16), cuffColor, { finish: 'cloth', at: [0, -armLength * 0.8, 0] }),
];

function buildLeg({ character, kit }: Outfit, { leg, girth }: Measures, side: -1 | 1): Limb {
  const thickness = 0.75 + girth * 0.25;
  const half = leg / 2;
  const upper = new Group();
  const lower = new Group();
  upper.position.set(side * 3.8 * girth, 0, 0);
  upper.add(assemble([
    part(new CylinderGeometry(3.3 * thickness, 5 * thickness, half * 0.95, 18), kit.shorts, { finish: 'cloth', at: [0, -half * 0.42, 0] }),
    part(new BoxGeometry(0.5, half * 0.94, 1.3), kit.shirt, { finish: 'cloth', at: [side * 4.2 * thickness, -half * 0.42, 0], turn: [0, 0, side * 0.19] }),
    part(new CapsuleGeometry(2.4 * thickness, half * 0.5, 4, 12), character.skin, { finish: 'skin', at: [0, -half * 0.75, 0] }),
  ]));
  lower.position.y = -half;
  lower.add(assemble([
    part(new CapsuleGeometry(2.25 * thickness, half * 0.55, 4, 12), sockColor(kit), { finish: 'knit', at: [0, -half * 0.5, 0] }),
    part(new CylinderGeometry(2.75 * thickness, 2.65 * thickness, 1.8, 16), shade(kit.trim, 0.93), { finish: 'knit', at: [0, -half * 0.2, 0] }),
    ...bootParts(character, half),
  ]));
  upper.add(lower);
  return { upper, lower };
}

const sockColor = (kit: Kit): string => kit.trim;

const STUDS = [[-1.8, -1.6], [1.8, -1.6], [-2.1, 4], [2.1, 4], [0, 6.8]] as const;

/** Chunky boots on a studded sole, with pale laces. */
function bootParts({ boots = BLACK, soles }: Character, half: number): BufferGeometry[] {
  const sole = soles ?? shade(boots, 0.6);
  return [
    part(new SphereGeometry(4, 18, 12), boots, { at: [0, -half + 0.2, 2.1], size: [0.95, 0.8, 1.55] }),
    part(new CylinderGeometry(3, 3.5, 3.4, 16), boots, { at: [0, -half + 1.6, -0.6] }),
    part(new SphereGeometry(4, 18, 6), sole, { at: [0, -half - 1.4, 2.1], size: [1, 0.3, 1.6] }),
    ...[1.8, 3.2, 4.6].map((z) => part(new BoxGeometry(2.8, 0.5, 0.55), '#e9e4d8', { at: [0, -half + 3.85 - z * 0.24, z], turn: [0.3, 0, 0] })),
    ...STUDS.map(([x, z]) => part(new CylinderGeometry(0.75, 0.6, 1, 8), shade(sole, 0.88), { at: [x, -half - 2.3, z] })),
  ];
}

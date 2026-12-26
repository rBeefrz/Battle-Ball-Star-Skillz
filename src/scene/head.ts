import {
  type BufferGeometry, CapsuleGeometry, ConeGeometry, CylinderGeometry, Euler, LatheGeometry, type Mesh, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three';
import { Random } from '../core/random.ts';
import type { Accessory, Character, HairStyle } from '../data/teams.ts';
import { shade } from '../render/canvas.ts';
import { assemble, part } from './parts.ts';
import { beardColor, buildSkull, isBeard, isScalp, onFace, onSkull } from './skull.ts';

/** Height of the head's centre above the shoulders. */
export const HEAD_LIFT = 12.5;

type Parts = BufferGeometry[];
type Triple = [number, number, number];

const ball = (radius: number, detail = 16): SphereGeometry => new SphereGeometry(radius, detail, Math.ceil(detail * 0.7));

const finishedHeads = new Map<string, Mesh>();

/** Heads take the longest to sculpt, so every copy of a character shares one. */
export function buildHead(character: Character): Mesh {
  const head = finishedHeads.get(character.id) ?? sculptHead(character);
  finishedHeads.set(character.id, head);
  return head.clone();
}

function sculptHead(character: Character): Mesh {
  return assemble([
    buildSkull(character), ...ears(character), ...eyes(character), ...brows(character), ...noseAndMouth(character),
    ...hair(character), ...(character.beard === 'full' ? beard(character) : []),
    ...(character.accessories ?? []).flatMap((accessory) => ACCESSORIES[accessory]()),
  ]);
}

// ---- Face ----------------------------------------------------------------

const EYE = { x: 4.1, y: 1.1, radius: 2.6 };

const ears = ({ skin }: Character): Parts => [-1, 1].flatMap((side) => [
  part(ball(3.5), skin, { at: [side * 11.3, -1.4, -0.6], turn: [0, side * -0.45, side * -0.12], size: [0.45, 1.15, 0.85] }),
  part(ball(2.2), shade(skin, 0.8), { at: [side * 12.1, -1.3, 0.1], turn: [0, side * -0.45, side * -0.12], size: [0.4, 1.1, 0.75] }),
]);

function eyes({ skin, eyes: iris, jaw = 0.5 }: Character): Parts {
  return [-1, 1].flatMap((side) => {
    const { x, y, z } = onFace(side * EYE.x, EYE.y, jaw).add(new Vector3(0, 0, -1.15));
    const outward = side * 0.3;
    const gaze = side * 0.06;
    const inFront = (depth: number, up = 0, across = 0): Triple => [x + Math.sin(gaze) * depth + across, y + up, z + Math.cos(gaze) * depth];
    return [
      part(ball(EYE.radius, 20), '#fdfaf4', { at: [x, y, z], size: [1.05, 0.98, 1] }),
      part(ball(1.45, 14), iris, { at: inFront(2.1), turn: [0, gaze, 0], size: [1, 1, 0.5] }),
      part(ball(0.85, 10), '#120c0a', { at: inFront(2.5), turn: [0, gaze, 0], size: [1, 1, 0.5] }),
      part(ball(0.4, 6), '#ffffff', { at: inFront(2.85, 0.6, 0.45) }),
      part(new SphereGeometry(EYE.radius * 1.12, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), shade(skin, 0.94), {
        at: [x, y, z], turn: [-0.42, outward, side * 0.08], size: [1.05, 1, 1],
      }),
    ];
  });
}

/** Thick, and one raised higher than the other: everybody here fancies their chances. */
function brows({ hair: color, jaw = 0.5 }: Character): Parts {
  return [-1, 1].flatMap((side) => {
    const lift = side > 0 ? 0.8 : 0;
    const inner = onFace(side * 2.4, 4.9 + lift * 0.5, jaw);
    const middle = onFace(side * 4.8, 5.5 + lift, jaw);
    const outer = onFace(side * 7, 4.6 + lift, jaw);
    return [bar(inner, middle, 0.95, shade(color, 0.75)), bar(middle, outer, 0.7, shade(color, 0.75))];
  });
}

/** A rounded rod from one point to another. */
function bar(from: Vector3, to: Vector3, radius: number, color: string): BufferGeometry {
  const along = to.clone().sub(from);
  const { x, y, z } = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), along.clone().normalize()));
  return part(new CapsuleGeometry(radius, along.length(), 4, 8), color, { at: from.clone().lerp(to, 0.5).toArray(), turn: [x, y, z] });
}

function noseAndMouth({ skin, jaw = 0.5 }: Character): Parts {
  const nose = shade(skin, 0.97);
  const smile = Array.from({ length: 9 }, (_, index) => {
    const share = index / 4 - 1;
    return onFace(share * 4.1, -6.6 + share ** 2 * 1.15 + share * 0.35, jaw);
  });
  return [
    part(ball(2.2), nose, { at: onFace(0, -1.7, jaw).add(new Vector3(0, 0, 0.7)).toArray(), size: [1, 0.85, 1] }),
    part(ball(1.7), nose, { at: onFace(0, 0.3, jaw).add(new Vector3(0, 0, -0.2)).toArray(), size: [0.75, 1.5, 0.8] }),
    ...[-1, 1].map((side) => part(ball(1.2), nose, { at: onFace(side * 1.7, -2.1, jaw).toArray() })),
    ...smile.slice(1).map((point, index) => bar(smile[index]!, point, 0.42, '#7a2f2b')),
    part(ball(1.7), '#cf7a6e', { at: onFace(0, -7.6, jaw).add(new Vector3(0, 0, -0.3)).toArray(), size: [1.45, 0.45, 0.5] }),
  ];
}

// ---- Hair ----------------------------------------------------------------

interface HairCut { count: number; length: number; width: number; lift: number; mess: number; comb: (at: Vector3) => Vector3 }

/** Sides and back are always brushed down; each cut decides what the top does. */
const downTheSides = (at: Vector3, top: Vector3): Vector3 => {
  const share = Math.min(1, Math.max(0, (at.y - 0.35) / 0.3));
  return new Vector3(at.x * 0.2, -0.9, -0.35).lerp(top, share);
};

const HAIR_CUTS: Record<HairStyle, HairCut> = {
  crop: { count: 380, length: 5.4, width: 0.94, lift: 0.4, mess: 0.25, comb: (at) => downTheSides(at, new Vector3(0, 0.1, 0.9)) },
  tousled: { count: 310, length: 9.2, width: 1.44, lift: 0.5, mess: 0.55, comb: (at) => downTheSides(at, new Vector3(at.x * 0.9, -0.15, 0.85)) },
  quiff: { count: 340, length: 6.8, width: 1.22, lift: 0.6, mess: 0.18, comb: (at) => downTheSides(at, new Vector3(0, 0.75, at.z > 0.3 ? 0.35 : -0.7)) },
  swept: { count: 320, length: 8.6, width: 1.37, lift: 0.48, mess: 0.25, comb: (at) => downTheSides(at, new Vector3(-0.95, 0.35, 0.45)) },
};

function hair({ hair: color, hairStyle, accessories = [], jaw = 0.5 }: Character): Parts {
  const isUnderHat = (at: Vector3): boolean => accessories.includes('bucketHat') && at.y > 0.2;
  const cut = HAIR_CUTS[hairStyle];
  return locks((at) => isScalp(at) && !isUnderHat(at), { ...cut, color, jaw });
}

const beard = ({ hair: color, jaw = 0.5 }: Character): Parts => locks(isBeard, {
  count: 620, length: 2.6, width: 1, lift: 0.3, mess: 0.25, color: beardColor(color), jaw, comb: (at) => new Vector3(at.x * 0.3, -1, 0.1),
});

/** Plump at the root and pointed at the tip, one unit long. */
const LOCK_OUTLINE = [[0.6, -0.45], [1, -0.08], [0.7, 0.25], [0.02, 0.5]].map(([radius, y]) => new Vector2(radius, y));

/** Overlapping clay-like tufts, spread evenly over one region of the head. */
function locks(isInRegion: (at: Vector3) => boolean, { count, length, width, lift, mess, comb, color, jaw }: HairCut & { color: string; jaw: number }): Parts {
  const random = new Random(count);
  const up = new Vector3(0, 1, 0);
  return spreadOverBall(count).filter(isInRegion).map((at) => {
    const stray = new Vector3(random.between(-1, 1), random.between(-1, 1), random.between(-1, 1)).multiplyScalar(mess);
    const heading = comb(at).normalize().add(at.clone().multiplyScalar(lift)).add(stray).normalize();
    const size = random.between(0.8, 1.2);
    const { x, y, z } = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(up, heading));
    return part(new LatheGeometry(LOCK_OUTLINE, 5), shade(color, random.between(0.88, 1.14)), {
      at: onSkull(at, jaw).addScaledVector(heading, length * 0.28).toArray(), turn: [x, y, z], size: [width * size, length * size, width * size],
    });
  });
}

const GOLDEN_ANGLE = 2.39996;

const spreadOverBall = (count: number): Vector3[] => Array.from({ length: count }, (_, index) => {
  const y = 1 - ((index + 0.5) / count) * 2;
  const ring = Math.sqrt(1 - y * y);
  return new Vector3(Math.cos(index * GOLDEN_ANGLE) * ring, y, Math.sin(index * GOLDEN_ANGLE) * ring);
});

// ---- Accessories ---------------------------------------------------------

const GOLD = '#f2b92c';
const HAT_GREEN = '#5d7348';

const ACCESSORIES: Record<Accessory, () => Parts> = {
  crown: () => [
    part(new CylinderGeometry(7.6, 7, 4, 22, 1, true), GOLD, { at: [-1, 13.8, -0.5], turn: [0, 0, 0.13] }),
    part(new CylinderGeometry(7.3, 6.8, 3.9, 22, 1), '#8f6412', { at: [-1, 13.6, -0.5], turn: [0, 0, 0.13] }),
    ...[0, 1, 2, 3, 4, 5, 6].flatMap((index) => {
      const angle = (index * Math.PI * 2) / 7 + 0.2;
      const [x, z] = [Math.sin(angle) * 7.4 - 1.4, Math.cos(angle) * 7.4 - 0.5];
      const y = 17.4 + x * 0.13;
      return [
        part(new ConeGeometry(2.1, 5, 4), GOLD, { at: [x, y, z] }),
        part(ball(0.95, 8), index % 2 ? '#d33a5e' : '#3a73d3', { at: [x, y + 2.8, z] }),
      ];
    }),
  ],
  bucketHat: () => [
    part(new CylinderGeometry(8.6, 11.6, 8.5, 26), HAT_GREEN, { at: [0, 10.4, -1.6], turn: [-0.2, 0, 0] }),
    part(new CylinderGeometry(11.8, 16.2, 4, 28, 1), '#506540', { at: [0, 5.2, -0.8], turn: [-0.2, 0, 0] }),
  ],
  glasses: () => [
    ...[-1, 1].flatMap((side) => [
      ...squareFrame(side * 4.2),
      part(new CylinderGeometry(0.45, 0.45, 9, 6), '#14141a', { at: [side * 10.2, 1.8, 7.4], turn: [Math.PI / 2, 0, side * 0.12] }),
    ]),
    part(new CylinderGeometry(0.55, 0.55, 1.8, 6), '#14141a', { at: [0, 1.8, 12.3], turn: [0, 0, Math.PI / 2] }),
  ],
  scarf: () => [
    part(new TorusGeometry(6.4, 2.2, 10, 24), '#7a3fae', { at: [0, -11, 0.2], turn: [Math.PI / 2 + 0.12, 0, 0], size: [1, 0.92, 1] }),
    part(new TorusGeometry(7, 2.3, 10, 24), '#6b3399', { at: [0, -13.4, 0.4], turn: [Math.PI / 2 - 0.1, 0, 0], size: [1, 0.92, 1] }),
    part(new CapsuleGeometry(1.9, 5, 3, 8), '#6b3399', { at: [3.4, -16, 6.4], turn: [0.15, 0, 0.2], size: [1, 1, 0.6] }),
  ],
};

function squareFrame(centerX: number): Parts {
  const bar = (x: number, y: number, width: number, height: number): BufferGeometry =>
    part(new CylinderGeometry(0.7, 0.7, 1, 6), '#14141a', {
      at: [x, y - 0.8, 12.2], turn: [0, 0, width > height ? Math.PI / 2 : 0], size: [1, Math.max(width, height), 1],
    });
  return [bar(centerX, 5.6, 7.6, 1), bar(centerX, -1.2, 7.6, 1), bar(centerX - 3.6, 2.2, 1, 7.4), bar(centerX + 3.6, 2.2, 1, 7.4)];
}

import {
  type BufferGeometry, CapsuleGeometry, ConeGeometry, CylinderGeometry, Euler, type Mesh, Quaternion, SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import type { Accessory, Character, HairStyle } from '../data/teams.ts';
import { assemble, part } from './parts.ts';

export const HEAD_RADIUS = 11.5;
/** Height of the head's centre above the shoulders. */
export const HEAD_LIFT = 12.5;

const R = HEAD_RADIUS;
type Parts = BufferGeometry[];

const ball = (radius: number, detail = 16): SphereGeometry => new SphereGeometry(radius, detail, Math.ceil(detail * 0.7));

export function buildHead(character: Character): Mesh {
  const isHatted = character.accessories?.includes('bucketHat') ?? false;
  return assemble([
    ...skull(character), ...face(character), ...beard(character),
    ...HAIR[character.hairStyle](character.hair, isHatted),
    ...(character.accessories ?? []).flatMap((accessory) => ACCESSORIES[accessory]()),
  ]);
}

const skull = ({ skin }: Character): Parts => [
  part(ball(R, 28), skin, { size: [0.94, 1.05, 0.95] }),
  part(ball(R * 0.72, 20), skin, { at: [0, -4.6, 1.6], size: [1.04, 0.9, 1] }),
  part(ball(2.7), skin, { at: [-R * 0.95, -0.6, 0], size: [0.6, 1.2, 1] }),
  part(ball(2.7), skin, { at: [R * 0.95, -0.6, 0], size: [0.6, 1.2, 1] }),
  part(ball(2), skin, { at: [0, -1.4, R * 0.98], size: [0.95, 0.9, 1.1] }),
];

/** The lower half of a ball: flat on top and round below, like a broad smile. */
const grin = (radius: number): SphereGeometry => new SphereGeometry(radius, 20, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);

function face({ hair, hairStyle, beard: style }: Character): Parts {
  const mouthDepth = style === 'full' ? 1.6 : 0;
  const browColor = hairStyle === 'bald' ? '#2a1a14' : hair;
  const eyes = [-1, 1].flatMap((side) => [
    part(ball(2.75), '#ffffff', { at: [side * 3.9, 1.7, 8.7], size: [1, 1.12, 0.75] }),
    part(ball(1.35, 10), '#23160f', { at: [side * 3.6, 1.6, 10.45], size: [1, 1.1, 0.5] }),
    part(ball(0.42, 6), '#ffffff', { at: [side * 3.6 + 0.5, 2.3, 11.1] }),
    part(new CapsuleGeometry(0.72, 3.8, 3, 8), browColor, { at: [side * 4.1, 5.6, 9.7], turn: [0, side * 0.35, Math.PI / 2 - side * 0.12] }),
  ]);
  return [
    ...eyes,
    part(grin(4.6), '#6b1f22', { at: [0, -4.1, 8.1 + mouthDepth], size: [1, 0.86, 0.62], turn: [0.12, 0, 0] }),
    part(grin(4.1), '#ffffff', { at: [0, -4.15, 8.65 + mouthDepth], size: [1, 0.42, 0.62], turn: [0.12, 0, 0] }),
  ];
}

function beard({ beard: style = 'none', hair, skin }: Character): Parts {
  if (style === 'none') return [];
  const isFull = style === 'full';
  const jaw = new SphereGeometry(R * 0.76, 20, 10, 0, Math.PI, Math.PI * (isFull ? 0.6 : 0.56), Math.PI * (isFull ? 0.4 : 0.44));
  const color = isFull ? hair : blend(skin, '#6a5142');
  const thickness = isFull ? 1.1 : 1.02;
  const chin = part(jaw, color, { at: [0, isFull ? -5.3 : -4.8, 1.7], size: [1.06 * thickness, 0.98 * thickness, 1.03 * thickness] });
  return isFull ? [chin, part(new CapsuleGeometry(0.85, 5, 3, 8), hair, { at: [0, -3.1, 9.6], turn: [0, 0, Math.PI / 2] })] : [chin];
}

function blend(first: string, second: string): string {
  const mix = (start: number): string => {
    const average = (parseInt(first.slice(start, start + 2), 16) * 2 + parseInt(second.slice(start, start + 2), 16)) / 3;
    return Math.round(average).toString(16).padStart(2, '0');
  };
  return `#${mix(1)}${mix(3)}${mix(5)}`;
}

// ---- Hair ----------------------------------------------------------------

/** A skullcap tipped back so that the forehead stays clear. */
const skullcap = (color: string, thickness = 1.05): BufferGeometry =>
  part(new SphereGeometry(R, 26, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), color, {
    at: [0, 0.7, -0.6], turn: [-0.42, 0, 0], size: [0.97 * thickness, 1.05 * thickness, 0.99 * thickness],
  });

interface Tufts { count: number; length: number; width: number; lean?: Vector3 }

/** Chunky locks spread evenly over the scalp, each pointing outwards and swept by `lean`. */
function tufts(color: string, { count, length, width, lean = new Vector3() }: Tufts): Parts {
  const up = new Vector3(0, 1, 0);
  const locks: Parts = [];
  for (let index = 0; index < count; index += 1) {
    const y = 1 - (index + 0.5) / count * 1.15;
    const angle = index * 2.39996;
    const ring = Math.sqrt(Math.max(0, 1 - y * y));
    const normal = new Vector3(Math.cos(angle) * ring, y, Math.sin(angle) * ring);
    const isOnFace = normal.z > 0.3 && normal.y < 0.5;
    if (isOnFace) continue;
    const { x, y: turnY, z } = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(up, normal.clone().add(lean).normalize()));
    const at = normal.clone().multiply(new Vector3(R * 0.95, R * 1.06, R * 0.97)).addScaledVector(normal, length * 0.3);
    locks.push(part(new ConeGeometry(width, length, 7), color, { at: [at.x, at.y, at.z], turn: [x, turnY, z] }));
  }
  return locks;
}

const HAIR: Record<HairStyle, (color: string, isHatted: boolean) => Parts> = {
  bald: () => [],
  crop: (color, isHatted) => [skullcap(color), ...(isHatted ? [] : tufts(color, { count: 90, length: 2.6, width: 1.3, lean: new Vector3(0, 0.4, 0.5) }))],
  tousled: (color) => [skullcap(color, 1.07), ...tufts(color, { count: 78, length: 7, width: 2.7, lean: new Vector3(0.5, 0.1, 0.55) })],
  swept: (color) => [
    skullcap(color),
    ...tufts(color, { count: 44, length: 4.2, width: 2.2, lean: new Vector3(0.3, 0.5, -0.4) }),
    ...[-6, -3, 0, 3, 6].map((x) => part(new CapsuleGeometry(2.1, 5.5, 3, 8), color, { at: [x, 10.6 - Math.abs(x) * 0.16, 5.6], turn: [-0.75, 0, -0.35] })),
  ],
  mohawk: (color) => [0, 1, 2, 3, 4, 5, 6].map((index) => {
    const angle = 0.75 - index * 0.36;
    return part(new ConeGeometry(2.4, 9.5, 7), color, { at: [0, Math.cos(angle) * 14, Math.sin(angle) * 13], turn: [angle, 0, 0], size: [0.7, 1, 1.25] });
  }),
  afro: (color) => [
    part(ball(R * 1.25, 22), color, { at: [0, 6.5, -6.4] }),
    ...[-1, 1].map((side) => part(ball(5), color, { at: [side * 10.5, 1.5, -5] })),
  ],
  long: (color) => [
    skullcap(color, 1.09),
    part(new CapsuleGeometry(R * 0.92, 11, 6, 18), color, { at: [0, -4, -4.6], size: [1.02, 1, 0.6] }),
    ...[-1, 1].map((side) => part(new CapsuleGeometry(2.5, 11, 4, 10), color, { at: [side * 10.6, -2.5, 0.5], turn: [0, 0, side * 0.08] })),
  ],
  cap: (color) => [
    part(ball(R * 1.06, 22), color, { at: [0, 6.6, 0.2], size: [1.05, 0.55, 1.12] }),
    part(ball(R * 0.72, 18), color, { at: [0, 5.2, 8.8], size: [1.15, 0.2, 0.85], turn: [0.14, 0, 0] }),
  ],
  spikes: (color) => [skullcap(color), ...tufts(color, { count: 46, length: 9, width: 2.7, lean: new Vector3(0, 0.6, 0) })],
  bun: (color) => [skullcap(color), part(ball(4.8), color, { at: [0, 14.2, -3] })],
  headband: (color) => [skullcap(color), part(new TorusGeometry(R * 0.985, 1.25, 8, 30), '#e23b4e', { at: [0, 5, -0.3], turn: [Math.PI / 2 - 0.1, 0, 0] })],
};

// ---- Accessories ---------------------------------------------------------

const GOLD = '#f2b92c';
const HAT_GREEN = '#6f8a4c';

const ACCESSORIES: Record<Accessory, () => Parts> = {
  crown: () => [
    part(new CylinderGeometry(7.6, 7, 4, 22, 1, true), GOLD, { at: [-1, 13.6, -0.5], turn: [0, 0, 0.13] }),
    part(new CylinderGeometry(7.3, 6.8, 3.9, 22, 1), '#8f6412', { at: [-1, 13.4, -0.5], turn: [0, 0, 0.13] }),
    ...[0, 1, 2, 3, 4, 5, 6].flatMap((index) => {
      const angle = (index * Math.PI * 2) / 7 + 0.2;
      const [x, z] = [Math.sin(angle) * 7.4 - 1.4, Math.cos(angle) * 7.4 - 0.5];
      const y = 17.2 + x * 0.13;
      return [
        part(new ConeGeometry(2.1, 5, 4), GOLD, { at: [x, y, z] }),
        part(ball(0.95, 8), index % 2 ? '#d33a5e' : '#3a73d3', { at: [x, y + 2.8, z] }),
      ];
    }),
  ],
  bucketHat: () => [
    part(new CylinderGeometry(8.6, 11.6, 8.5, 26), HAT_GREEN, { at: [0, 10.4, -1.6], turn: [-0.2, 0, 0] }),
    part(new CylinderGeometry(11.8, 16.2, 4, 28, 1), '#5f7840', { at: [0, 5.6, -0.8], turn: [-0.2, 0, 0] }),
  ],
  glasses: () => [
    ...[-1, 1].flatMap((side) => [
      ...squareFrame(side * 4.2),
      part(new CylinderGeometry(0.45, 0.45, 9, 6), '#14141a', { at: [side * 9.4, 2.6, 6.8], turn: [Math.PI / 2, 0, side * 0.12] }),
    ]),
    part(new CylinderGeometry(0.55, 0.55, 1.8, 6), '#14141a', { at: [0, 2.6, 11.9], turn: [0, 0, Math.PI / 2] }),
  ],
  scarf: () => [
    part(new TorusGeometry(6.6, 2.4, 10, 24), '#7a3fae', { at: [0, -12.2, 0.2], turn: [Math.PI / 2, 0, 0], size: [1, 0.92, 1] }),
    part(new CapsuleGeometry(1.9, 5, 3, 8), '#6b3399', { at: [3.4, -16, 6.4], turn: [0.15, 0, 0.2], size: [1, 1, 0.6] }),
  ],
};

function squareFrame(centerX: number): Parts {
  const bar = (x: number, y: number, width: number, height: number): BufferGeometry =>
    part(new CylinderGeometry(0.7, 0.7, 1, 6), '#14141a', {
      at: [x, y, 11.8], turn: [0, 0, width > height ? Math.PI / 2 : 0], size: [1, Math.max(width, height), 1],
    });
  return [bar(centerX, 5.6, 7.6, 1), bar(centerX, -1.2, 7.6, 1), bar(centerX - 3.6, 2.2, 1, 7.4), bar(centerX + 3.6, 2.2, 1, 7.4)];
}

import {
  type BufferGeometry, CapsuleGeometry, CylinderGeometry, Euler, LatheGeometry, Matrix4, type Mesh, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three';
import { Random } from '../core/random.ts';
import type { Accessory, Character, HairStyle } from '../data/teams.ts';
import { shade } from '../render/canvas.ts';
import type { Finish } from './finishes.ts';
import { assemble, part, type Placement } from './parts.ts';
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

const EYE = { x: 4.1, y: 0.9, radius: 2.45 };

const ears = ({ skin }: Character): Parts => [-1, 1].flatMap((side) => [
  part(ball(4), skin, { finish: 'skin', at: [side * 11.9, -1.6, -0.8], turn: [0, side * -0.7, side * -0.16], size: [0.42, 1.12, 0.86] }),
  part(ball(2.7), shade(skin, 0.8), { finish: 'skin', at: [side * 12.5, -1.4, 0.1], turn: [0, side * -0.7, side * -0.16], size: [0.36, 1.1, 0.75] }),
]);

/** How far the lids come down over the eye, as a tilt: heavy lids look sure of themselves. */
const LIDS = { upper: -0.36, lower: 0.36 };

function eyes({ skin, eyes: iris, jaw = 0.5, eyeSize = 1 }: Character): Parts {
  const radius = EYE.radius * eyeSize;
  return [-1, 1].flatMap((side) => {
    const { x, y, z } = onFace(side * EYE.x, EYE.y, jaw).add(new Vector3(0, 0, -1.05));
    const slant = side * 0.1;
    const inFront = (depth: number, up = 0, across = 0): Triple => [x + across * eyeSize, y + up * eyeSize, z + depth * eyeSize];
    const lid = (from: number, tilt: number, color: string): BufferGeometry =>
      part(new SphereGeometry(radius * 1.1, 20, 8, 0, Math.PI * 2, from, Math.PI / 2), color, { finish: 'skin', at: [x, y, z], turn: [tilt, side * 0.25, slant], size: [1.14, 1, 1] });
    return [
      part(ball(radius, 20), '#fdfaf4', { at: [x, y, z], size: [1.1, 0.95, 1] }),
      part(ball(1.4, 14), iris, { at: inFront(1.95), size: [eyeSize, eyeSize, 0.5 * eyeSize] }),
      part(ball(0.8, 10), '#120c0a', { at: inFront(2.35), size: [eyeSize, eyeSize, 0.5 * eyeSize] }),
      part(ball(0.36, 6), '#ffffff', { at: inFront(2.7, 0.45, 0.42) }),
      lid(0, LIDS.upper, shade(skin, 0.92)),
      lid(Math.PI / 2, LIDS.lower, shade(skin, 0.97)),
    ];
  });
}

/** Low towards the nose, and one raised higher than the other: everybody here fancies their chances. */
function brows({ hair: color, jaw = 0.5, browSize = 1 }: Character): Parts {
  const paint = shade(color, 0.72);
  return [-1, 1].flatMap((side) => {
    const lift = side > 0 ? 0.9 : 0;
    const inner = onFace(side * 1.9, 3.7 + lift * 0.4, jaw);
    const middle = onFace(side * 5, 5.1 + lift, jaw);
    const outer = onFace(side * 7.5, 4 + lift, jaw);
    return [bar(inner, middle, 0.85 * browSize, paint, 'hair'), bar(middle, outer, 0.6 * browSize, paint, 'hair')];
  });
}

/** A rounded rod from one point to another. */
function bar(from: Vector3, to: Vector3, radius: number, color: string, finish: Finish = 'plain'): BufferGeometry {
  const along = to.clone().sub(from);
  const { x, y, z } = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), along.clone().normalize()));
  return part(new CapsuleGeometry(radius, along.length(), 4, 8), color, { finish, at: from.clone().lerp(to, 0.5).toArray(), turn: [x, y, z] });
}

function noseAndMouth({ skin, jaw = 0.5 }: Character): Parts {
  const nose = shade(skin, 0.97);
  const smirk = Array.from({ length: 9 }, (_, index) => {
    const share = index / 4 - 1;
    return onFace(share * 3.7, -6.4 + share ** 2 * 0.75 + share * 0.5, jaw);
  });
  return [
    part(ball(1.75), nose, { finish: 'skin', at: onFace(0, -2.2, jaw).add(new Vector3(0, 0, 0.75)).toArray(), size: [1, 0.85, 1.05] }),
    part(ball(1.4), nose, { finish: 'skin', at: onFace(0, 0, jaw).add(new Vector3(0, 0, -0.1)).toArray(), turn: [-0.22, 0, 0], size: [0.72, 2, 0.8] }),
    ...[-1, 1].map((side) => part(ball(0.95), nose, { finish: 'skin', at: onFace(side * 1.45, -2.6, jaw).toArray() })),
    ...smirk.slice(1).map((point, index) => bar(smirk[index]!, point, 0.3, '#7a3a33')),
    part(ball(1.5), shade(skin, 0.86), { finish: 'skin', at: onFace(0.2, -7.2, jaw).add(new Vector3(0, 0, -0.35)).toArray(), size: [1.35, 0.4, 0.5] }),
  ];
}

// ---- Hair ----------------------------------------------------------------

interface Tuft { length: number; width: number; lift: number; mess: number }
interface HairCut { count: number; top: Tuft; sides: Tuft; comb: (at: Vector3) => Vector3 }

/** Where the hair starts from, just behind the crown of the head. */
const WHORL = new Vector3(0, 0.86, -0.5);

/** The part of a direction that runs along the scalp. */
const alongScalp = (direction: Vector3, at: Vector3): Vector3 => direction.clone().addScaledVector(at, -direction.dot(at)).normalize();

const awayFromWhorl = (at: Vector3): Vector3 => alongScalp(at.clone().sub(WHORL), at);

/** Keeps a fringe up off the forehead, where the brows need to be seen. */
const liftedFringe = (at: Vector3): Vector3 => awayFromWhorl(at).add(new Vector3(0, at.z > 0.35 ? 0.62 : 0, 0));

const clipped = (length: number): Tuft => ({ length, width: 1.5, lift: 0.1, mess: 0.16 });

/** Short at the sides and full on top; `comb` says which way the top goes. */
const HAIR_CUTS: Record<HairStyle, HairCut> = {
  crop: { count: 520, top: { length: 5, width: 1.45, lift: 0.3, mess: 0.22 }, sides: clipped(3.6), comb: liftedFringe },
  tousled: { count: 400, top: { length: 8, width: 1.95, lift: 0.42, mess: 0.4 }, sides: clipped(5), comb: (at) => liftedFringe(at).add(new Vector3(-0.35, 0, 0.1)) },
  quiff: {
    count: 440, top: { length: 6.8, width: 1.65, lift: 0.4, mess: 0.14 }, sides: clipped(3.8),
    comb: (at) => (at.z > 0.1 ? new Vector3(at.x * 0.4, 0.85, 0.5) : awayFromWhorl(at)),
  },
  swept: {
    count: 400, top: { length: 8.6, width: 1.95, lift: 0.5, mess: 0.2 }, sides: clipped(4.4),
    comb: (at) => (at.z > 0 ? new Vector3(-0.9, 0.35, 0.45) : awayFromWhorl(at)),
  },
};

const DOWNWARDS = new Vector3(0, -1, -0.25);
const TOP_STARTS = 0.36;

function hair({ hair: color, hairStyle, accessories = [], jaw = 0.5 }: Character): Parts {
  const covered = Math.min(...accessories.map((accessory) => COVERED_FROM[accessory] ?? 1), 1);
  const { count, top, sides, comb } = HAIR_CUTS[hairStyle];
  const isOnTop = (at: Vector3): boolean => at.y > TOP_STARTS;
  return [
    ...locks((at) => isScalp(at) && isOnTop(at) && at.y < covered, { ...top, count, comb, color, jaw }),
    ...locks((at) => isScalp(at) && !isOnTop(at) && at.y < covered, { ...sides, count, comb: (at) => alongScalp(DOWNWARDS, at), color, jaw }),
  ];
}

const beard = ({ hair: color, jaw = 0.5 }: Character): Parts => locks(isBeard, {
  count: 700, length: 2.2, width: 1.05, lift: 0.18, mess: 0.2, color: beardColor(color), jaw, comb: (at) => new Vector3(at.x * 0.3, -1, 0.1),
});

/** A flat, pointed tuft one unit long that curls in at the tip. */
function tuftShape(): BufferGeometry {
  const outline = [[0.55, -0.5], [1, -0.2], [0.85, 0.12], [0.5, 0.36], [0.02, 0.5]].map(([radius, y]) => new Vector2(radius, y));
  const shape = new LatheGeometry(outline, 6);
  const positions = shape.getAttribute('position');
  for (let vertex = 0; vertex < positions.count; vertex += 1) {
    const along = positions.getY(vertex) + 0.5;
    positions.setZ(vertex, positions.getZ(vertex) * 0.6 - along ** 2 * 0.9);
  }
  shape.computeVertexNormals();
  return shape;
}

type Growth = Tuft & Pick<HairCut, 'count' | 'comb'> & { color: string; jaw: number };

/** Overlapping clay-like tufts, spread evenly over one region of the head. */
function locks(isInRegion: (at: Vector3) => boolean, { count, length, width, lift, mess, comb, color, jaw }: Growth): Parts {
  const random = new Random(count);
  const shape = tuftShape();
  return spreadOverBall(count).filter(isInRegion).map((at) => {
    const stray = new Vector3(random.between(-1, 1), random.between(-1, 1), random.between(-1, 1)).multiplyScalar(mess);
    const heading = comb(at).normalize().addScaledVector(at, lift).add(stray).normalize();
    const size = random.between(0.8, 1.2);
    return part(shape.clone(), shade(color, random.between(0.86, 1.12)), {
      finish: 'hair',
      at: onSkull(at, jaw).multiplyScalar(1.03).addScaledVector(heading, length * 0.28).toArray(),
      turn: lyingAlong(heading, at), size: [width * size, length * size, width * size],
    });
  });
}

/** Points a tuft along `heading` with its flat back towards the head. */
function lyingAlong(heading: Vector3, outwards: Vector3): Triple {
  const sideways = heading.clone().cross(outwards).normalize();
  const { x, y, z } = new Euler().setFromRotationMatrix(new Matrix4().makeBasis(sideways, heading, sideways.clone().cross(heading)));
  return [x, y, z];
}

const GOLDEN_ANGLE = 2.39996;

const spreadOverBall = (count: number): Vector3[] => Array.from({ length: count }, (_, index) => {
  const y = 1 - ((index + 0.5) / count) * 2;
  const ring = Math.sqrt(1 - y * y);
  return new Vector3(Math.cos(index * GOLDEN_ANGLE) * ring, y, Math.sin(index * GOLDEN_ANGLE) * ring);
});

// ---- Accessories ---------------------------------------------------------

const GOLD = '#eab02a';
const HAT_GREEN = '#5d7348';
const FRAME_BLACK = '#14141a';

/** No hair grows above this height under a hat, on a scale from -1 to 1. */
const COVERED_FROM: Partial<Record<Accessory, number>> = { bucketHat: 0.3, crown: 0.86 };

const ACCESSORIES: Record<Accessory, () => Parts> = {
  crown, bucketHat, glasses,
  scarf: () => [
    part(new TorusGeometry(5, 1.6, 10, 26), '#7a3fae', { finish: 'knit', at: [0, -12.2, 0.2], turn: [Math.PI / 2 + 0.1, 0, 0] }),
    part(new TorusGeometry(5.6, 1.5, 10, 26), '#6b3399', { finish: 'knit', at: [0, -13.7, 0.7], turn: [Math.PI / 2 + 0.24, 0.06, 0] }),
  ],
};

const CROWN = { points: 6, stepsPerPoint: 6, radius: 7.6, band: 3.2, peak: 4.6 };

/** A gold band that swoops up into points, each tipped with a bead, with a jewel under every point. */
function crown(): Parts {
  const tilt: Triple = [0.05, 0, 0.11];
  const middle = new Vector3(-0.6, 12.2, -0.6);
  const place = (angle: number, reach: number, height: number): Triple =>
    new Vector3(Math.sin(angle) * reach, height, Math.cos(angle) * reach).applyEuler(new Euler(...tilt)).add(middle).toArray();
  const at = middle.toArray();
  return [
    part(crownWall(CROWN.radius), GOLD, { at, turn: tilt }),
    part(insideOut(crownWall(CROWN.radius - 0.6)), shade(GOLD, 0.7), { at, turn: tilt }),
    part(new TorusGeometry(CROWN.radius, 0.55, 6, 36), shade(GOLD, 0.92), { at: place(0, 0, -CROWN.band / 2), turn: [Math.PI / 2 + tilt[0], tilt[2], 0] }),
    ...Array.from({ length: CROWN.points }, (_, point) => (point * Math.PI * 2) / CROWN.points).flatMap((angle, point) => [
      part(ball(0.95, 10), GOLD, { at: place(angle, CROWN.radius * 1.16, CROWN.band / 2 + CROWN.peak + 0.5) }),
      part(ball(1.05, 10), point % 2 ? '#b5307c' : '#2566b8', { at: place(angle, CROWN.radius * 1.04, 0.3) }),
    ]),
  ];
}

function insideOut(wall: BufferGeometry): BufferGeometry {
  wall.scale(-1, 1, 1);
  wall.computeVertexNormals();
  return wall;
}

function crownWall(radius: number): BufferGeometry {
  const around = CROWN.points * CROWN.stepsPerPoint;
  const wall = new CylinderGeometry(radius * 1.05, radius, CROWN.band, around, 1, true);
  const positions = wall.getAttribute('position');
  for (let column = 0; column <= around; column += 1) {
    const fromPeak = Math.min(column % CROWN.stepsPerPoint, CROWN.stepsPerPoint - (column % CROWN.stepsPerPoint)) / (CROWN.stepsPerPoint / 2);
    const rise = (1 - fromPeak) ** 1.6;
    const flare = 1 + rise * 0.1;
    positions.setXYZ(column, positions.getX(column) * flare, positions.getY(column) + rise * CROWN.peak, positions.getZ(column) * flare);
  }
  wall.computeVertexNormals();
  return wall;
}

function bucketHat(): Parts {
  const lathe = (points: readonly (readonly [number, number])[]): BufferGeometry =>
    new LatheGeometry(points.map(([radius, y]) => new Vector2(radius, y)), 32);
  const worn: Placement = { finish: 'cloth', at: [0, 1.5, -1], turn: [-0.27, 0, 0] };
  return [
    part(lathe([[11.4, 4.6], [11.2, 7.4], [10.2, 12], [9, 13.8], [6, 14.9], [0.05, 15.3]]), HAT_GREEN, worn),
    part(lathe([[11.5, 5.4], [11.6, 6], [11.5, 7.2], [11.1, 7.5]]), shade(HAT_GREEN, 0.82), worn),
    part(lathe([[11, 5], [15.6, 0.9], [16.1, 1.2], [15.8, 1.9], [13.6, 4.3], [11.2, 6]]), shade(HAT_GREEN, 0.92), worn),
  ];
}

function glasses(): Parts {
  const [top, bottom, depth] = [4, -2.6, 11.9];
  const rim = (corners: Vector3[]): Parts => corners.map((corner, index) => bar(corner, corners[(index + 1) % corners.length]!, 0.55, FRAME_BLACK));
  return [
    ...[-1, 1].flatMap((side) => [
      ...rim([[1.5, top], [7.9, top], [7.4, bottom], [2, bottom]].map(([x, y]) => new Vector3(side * x!, y, depth - x! * 0.12))),
      bar(new Vector3(side * 7.9, top - 1, depth - 1), new Vector3(side * 11.7, 1.4, -0.4), 0.5, FRAME_BLACK),
    ]),
    bar(new Vector3(-1.6, 2.4, depth), new Vector3(1.6, 2.4, depth), 0.5, FRAME_BLACK),
  ];
}

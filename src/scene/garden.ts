import {
  BoxGeometry, type BufferGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, LineBasicMaterial, LineSegments, Mesh,
  MeshStandardMaterial, BufferGeometry as Geometry, PlaneGeometry, SphereGeometry, type Texture, Vector3,
} from 'three';
import { Random } from '../core/random.ts';
import { GOAL, PITCH } from '../sim/tuning.ts';
import { assemble, part } from './parts.ts';
import { ballTexture, brickTexture, lawnTexture, pavingTexture } from './textures.ts';

/** The kerb is on the camera's side, so it stays low enough not to hide anybody's legs. */
const WALL = { height: 66, thickness: 14, kerb: 3 };
const COPING = { height: 4, onKerb: 1.5 };
const BRICK_TILE = { width: 92, height: 46 };
const ORANGE = '#ff6a1f';
const { halfLength, halfWidth } = PITCH;
const alcoveBack = halfLength + GOAL.depth + 10;

export function buildGarden(): Group {
  const garden = new Group();
  garden.add(
    ground(), lawn(), ...walls(), patio(), patioClutter(),
    goal(-1), goal(1), ivy(), flowerBeds(), beyondTheWall(),
  );
  return garden;
}

const textured = (map: Texture): MeshStandardMaterial => new MeshStandardMaterial({ map, roughness: 0.92 });

function flat(width: number, depth: number, material: MeshStandardMaterial, y: number): Mesh {
  const mesh = new Mesh(new PlaneGeometry(width, depth), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = y;
  mesh.receiveShadow = true;
  return mesh;
}

const ground = (): Mesh => flat(2600, 2000, new MeshStandardMaterial({ color: '#5c8540', roughness: 1 }), -1);
const lawn = (): Mesh => flat(halfLength * 2, halfWidth * 2, textured(lawnTexture()), 0);

// ---- Walls ---------------------------------------------------------------

interface WallRun { x: number; z: number; length: number; isAcross: boolean; height?: number }

function walls(): Group[] {
  const sideRun = halfWidth - GOAL.halfMouth + WALL.thickness;
  const sideCenter = GOAL.halfMouth + sideRun / 2;
  return [
    wall({ x: 0, z: -halfWidth - WALL.thickness / 2, length: halfLength * 2 + WALL.thickness * 2, isAcross: true }),
    wall({ x: 0, z: halfWidth + WALL.thickness / 2, length: halfLength * 2 + WALL.thickness * 2, isAcross: true, height: WALL.kerb }),
    ...[-1, 1].flatMap((side) => [
      wall({ x: side * (halfLength + WALL.thickness / 2), z: -sideCenter, length: sideRun, isAcross: false }),
      wall({ x: side * (halfLength + WALL.thickness / 2), z: sideCenter, length: sideRun, isAcross: false, height: WALL.kerb }),
      wall({ x: side * (alcoveBack + WALL.thickness / 2), z: 0, length: GOAL.halfMouth * 2 + 30, isAcross: false, height: WALL.height * 0.8 }),
    ]),
  ];
}

function wall({ x, z, length, isAcross, height = WALL.height }: WallRun): Group {
  const group = new Group();
  const body = new Mesh(
    new BoxGeometry(length, height, WALL.thickness),
    textured(brickTexture(length / BRICK_TILE.width, height / BRICK_TILE.height)),
  );
  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  const copingHeight = height === WALL.kerb ? COPING.onKerb : COPING.height;
  const coping = assemble([part(new BoxGeometry(length + 2, copingHeight, WALL.thickness + 5), '#cbbfa8', { at: [0, height + copingHeight / 2, 0] })]);
  group.add(body, coping);
  group.position.set(x, 0, z);
  if (!isAcross) group.rotation.y = Math.PI / 2;
  return group;
}

// ---- Goals ---------------------------------------------------------------

function goal(side: -1 | 1): Group {
  const group = new Group();
  const { halfMouth, height, depth } = GOAL;
  const tube = (length: number): CylinderGeometry => new CylinderGeometry(2.1, 2.1, length, 12);
  group.add(assemble([
    part(tube(height), ORANGE, { at: [0, height / 2, -halfMouth] }),
    part(tube(height), ORANGE, { at: [0, height / 2, halfMouth] }),
    part(tube(halfMouth * 2 + 4), ORANGE, { at: [0, height, 0], turn: [Math.PI / 2, 0, 0] }),
    ...[-1, 1].map((end) => part(tube(depth), '#f4f1e8', { at: [(side * depth) / 2, 1.5, end * halfMouth], turn: [0, 0, Math.PI / 2] })),
    part(tube(halfMouth * 2), '#f4f1e8', { at: [side * depth, 1.5, 0], turn: [Math.PI / 2, 0, 0] }),
  ]), net(side));
  group.position.x = side * halfLength;
  return group;
}

/** The net slopes from the crossbar down to the back bar, like a pop-up garden goal. */
function net(side: -1 | 1): LineSegments {
  const { halfMouth, height, depth } = GOAL;
  const points: Vector3[] = [];
  const topDepth = 9;
  const slope = (down: number): [number, number] => [side * (topDepth + (depth - topDepth) * down), height * (1 - down)];
  for (let z = -halfMouth; z <= halfMouth; z += 7) {
    points.push(new Vector3(0, height, z), new Vector3(side * topDepth, height, z));
    points.push(new Vector3(side * topDepth, height, z), new Vector3(side * depth, 0, z));
  }
  for (let step = 0; step <= 8; step += 1) {
    const [x, y] = slope(step / 8);
    points.push(new Vector3(x, y, -halfMouth), new Vector3(x, y, halfMouth));
    for (const end of [-halfMouth, halfMouth]) points.push(new Vector3(0, y, end), new Vector3(x, y, end));
  }
  for (const end of [-halfMouth, halfMouth]) {
    for (let x = 0; x <= depth; x += 7) {
      const top = x <= topDepth ? height : height * (1 - (x - topDepth) / (depth - topDepth));
      points.push(new Vector3(side * x, 0, end), new Vector3(side * x, top, end));
    }
  }
  return new LineSegments(new Geometry().setFromPoints(points), new LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 }));
}

// ---- Patio ---------------------------------------------------------------

function patio(): Mesh {
  const depth = 190;
  const mesh = flat(halfLength * 2 + 300, depth, textured(pavingTexture(13, 2)), 0.4);
  mesh.position.z = halfWidth + WALL.thickness + depth / 2;
  return mesh;
}

function patioClutter(): Group {
  const group = new Group();
  const front = halfWidth + 50;
  const pot = (x: number, color: string): BufferGeometry[] => [
    part(new CylinderGeometry(9, 6.5, 14, 16), '#c46a41', { at: [x, 7, front] }),
    ...blob(x, 20, front, 11, ['#4f8a34', '#5f9c3e', '#437a2c'], 9),
    ...blob(x, 25, front + 2, 9, [color], 7, 3),
  ];
  group.add(assemble([
    part(new BoxGeometry(66, 26, 28), '#5f7260', { at: [-250, 13, front] }),
    part(new BoxGeometry(70, 4, 31), '#7a8f79', { at: [-250, 28, front] }),
    part(new CylinderGeometry(7, 8, 14, 18), '#3d8f63', { at: [-185, 7, front + 4] }),
    part(new CylinderGeometry(1.3, 1.6, 17, 8), '#3d8f63', { at: [-173, 9, front + 4], turn: [0, 0, -0.95] }),
    ...pot(-60, '#f06fa3'), ...pot(140, '#ffd23f'), ...pot(330, '#ff7a4d'),
  ]));
  const spareBall = new Mesh(new SphereGeometry(6, 24, 16), new MeshStandardMaterial({ map: ballTexture(), roughness: 0.4 }));
  spareBall.position.set(-150, 6.4, front + 6);
  spareBall.castShadow = true;
  group.add(spareBall);
  return group;
}

/** A clump of overlapping leafy balls. */
function blob(x: number, y: number, z: number, spread: number, colors: readonly string[], count: number, size = spread * 0.55): BufferGeometry[] {
  const random = new Random(Math.round(x * 7 + z + count));
  return Array.from({ length: count }, () => part(new SphereGeometry(size * random.between(0.7, 1.15), 8, 6), random.pick(colors), {
    at: [x + random.between(-spread, spread) * 0.8, y + random.between(-spread, spread) * 0.5, z + random.between(-spread, spread) * 0.6],
  }));
}

function ivy(): Mesh {
  const random = new Random(21);
  const leaves: BufferGeometry[] = [];
  for (const [center, spread] of [[-330, 60], [-120, 34], [150, 70], [370, 40]] as const) {
    for (let index = 0; index < spread * 2.6; index += 1) {
      const x = center + random.between(-spread, spread);
      const hang = 1 - Math.abs(x - center) / spread;
      leaves.push(part(new SphereGeometry(random.between(2.4, 4.4), 6, 4), random.pick(['#3f7a2f', '#4f8f38', '#2f6428', '#63a347']), {
        at: [x, WALL.height + 5 - random.next() * (18 + hang * 42), -halfWidth + random.between(-0.5, 1.6)], size: [1, 1, 0.5],
      }));
    }
  }
  return assemble(leaves);
}

function flowerBeds(): Mesh {
  const random = new Random(4);
  const plants: BufferGeometry[] = [];
  for (let x = -halfLength - 200; x < halfLength + 200; x += 34) {
    plants.push(...blob(x, 12, -halfWidth - 48 + random.between(-8, 8), 17, ['#5a9440', '#4b8335', '#76ab4e'], 6));
  }
  return assemble(plants);
}

// ---- Next door -----------------------------------------------------------

function beyondTheWall(): Group {
  const group = new Group();
  group.add(gate(), washingLine(), ...[-520, -170, 180, 530].map(house));
  for (const [x, z] of [[-350, -270], [10, -300], [350, -280], [-640, -120], [640, -140], [-660, 120], [660, 130]] as const) group.add(tree(x, z));
  return group;
}

function gate(): Mesh {
  const planks = Array.from({ length: 7 }, (_, index) => part(new BoxGeometry(7, 58, 3), index % 2 ? '#8d623a' : '#9c6f44', { at: [-24 + index * 8, 29, 0] }));
  const mesh = assemble([
    ...planks,
    part(new BoxGeometry(56, 5, 4.5), '#70492a', { at: [0, 14, 1] }), part(new BoxGeometry(56, 5, 4.5), '#70492a', { at: [0, 44, 1] }),
    part(new SphereGeometry(2, 10, 8), '#d6b25a', { at: [19, 31, 4] }),
  ]);
  mesh.position.set(20, 0, -halfWidth + 1.5);
  return mesh;
}

function washingLine(): Mesh {
  const z = -halfWidth - 78;
  const shirts = ['#c93a72', '#f4f1e8', '#14828a', '#ffd23f', '#e8372c', '#2f6bff'];
  return assemble([
    ...[80, 330].map((x) => part(new CylinderGeometry(2, 2, 104, 8), '#8d623a', { at: [x, 52, z] })),
    part(new CylinderGeometry(0.5, 0.5, 250, 5), '#eeeeee', { at: [205, 101, z], turn: [0, 0, Math.PI / 2] }),
    ...shirts.flatMap((color, index) => {
      const x = 105 + index * 40;
      return [
        part(new BoxGeometry(17, 22, 1.6), color, { at: [x, 88, z] }),
        part(new BoxGeometry(29, 8, 1.6), color, { at: [x, 94, z] }),
      ];
    }),
  ]);
}

function house(x: number): Group {
  const group = new Group();
  const [width, height, depth] = [300, 130, 110];
  const body = new Mesh(new BoxGeometry(width, height, depth), textured(brickTexture(width / 60, height / 30)));
  body.position.y = height / 2;
  const roof = new Mesh(new ConeGeometry(1, 1, 4, 1), new MeshStandardMaterial({ color: '#6d4a42', roughness: 0.95, side: DoubleSide }));
  roof.rotation.y = Math.PI / 4;
  roof.scale.set(1, 1, 1);
  const roofPivot = new Group();
  roofPivot.add(roof);
  roofPivot.scale.set(width * 0.78, 80, depth * 0.95);
  roofPivot.position.y = height + 40;
  const windows = [-100, -34, 34, 100].flatMap((offset) => [
    part(new BoxGeometry(34, 40, 3), '#f4f1e8', { at: [offset, 82, depth / 2] }),
    part(new BoxGeometry(28, 34, 4), '#8fb6cc', { at: [offset, 82, depth / 2] }),
    part(new BoxGeometry(2, 34, 5), '#f4f1e8', { at: [offset, 82, depth / 2] }),
  ]);
  group.add(body, roofPivot, assemble([...windows, part(new BoxGeometry(22, 60, 22), '#8f4634', { at: [80, height + 62, 0] })]));
  group.position.set(x, 0, -halfWidth - 270);
  return group;
}

function tree(x: number, z: number): Mesh {
  const greens = ['#4f8a34', '#5f9c3e', '#3f7430', '#72ab4a'];
  const mesh = assemble([
    part(new CylinderGeometry(6, 9, 70, 10), '#6e4c30', { at: [0, 35, 0] }),
    ...blob(0, 92, 0, 46, greens, 16, 25),
  ]);
  mesh.position.set(x, 0, z);
  return mesh;
}

import { BufferAttribute, type BufferGeometry, Color, SphereGeometry, Vector3 } from 'three';
import type { Character } from '../data/teams.ts';
import { shade } from '../render/canvas.ts';
import { setFinish } from './finishes.ts';

export const HEAD_RADIUS = 11.5;

const WIDTH = HEAD_RADIUS * 0.94;
const HEIGHT = HEAD_RADIUS * 1.08;
const DEPTH = HEAD_RADIUS * 0.96;
const BLUSH = new Color('#e0605a');
const STUBBLE = new Color('#5b4335');

/** How far the head reaches sideways at this height, from 0 to 1. A squarer jaw stays wide for longer. */
function breadth(height: number, jaw: number): number {
  const roundness = height < 0 ? 2 + jaw : 2.2;
  const taper = height < 0 ? 1 + height * (0.24 - jaw * 0.14) : 1;
  return taper * (1 - Math.min(1, Math.abs(height)) ** roundness) ** (1 / roundness);
}

/** Moves a point from a unit ball onto the head. */
export function onSkull(direction: Vector3, jaw: number): Vector3 {
  const { x, y, z } = direction;
  const ring = Math.hypot(x, z) || 1;
  const reach = breadth(y, jaw);
  return new Vector3((x / ring) * reach * WIDTH, y * HEIGHT, (z / ring) * reach * DEPTH);
}

/** The spot on the front of the face at this place, seen from straight ahead. */
export function onFace(x: number, y: number, jaw: number): Vector3 {
  const reach = breadth(y / HEIGHT, jaw);
  return new Vector3(x, y, Math.sqrt(Math.max(0, reach ** 2 - (x / WIDTH) ** 2)) * DEPTH);
}

const FRONT_HAIRLINE = 0.57;
const EAR_HAIRLINE = -0.12;
const NAPE_HAIRLINE = -0.52;
const EAR = { y: -0.12, z: -0.08, clearance: 0.3 };
/** Hair sits proud of the skin, like a cap. */
const HAIR_THICKNESS = 1.05;

const ramp = (value: number, from: number, to: number): number => Math.min(1, Math.max(0, (value - from) / (to - from)));

/** High over the forehead, down in front of the ears, low at the back. */
export function isScalp({ x, y, z }: Vector3): boolean {
  const isEar = Math.abs(x) > 0.6 && Math.hypot(y - EAR.y, z - EAR.z) < EAR.clearance;
  if (isEar) return false;
  const aroundFromFront = Math.atan2(Math.abs(x), z);
  const hairline = FRONT_HAIRLINE + (EAR_HAIRLINE - FRONT_HAIRLINE) * ramp(aroundFromFront, 0.85, 1.25) +
    (NAPE_HAIRLINE - EAR_HAIRLINE) * ramp(aroundFromFront, 1.6, 2.1);
  return y > hairline;
}

/** Jaw, chin and upper lip, leaving the mouth itself clear. */
export function isBeard({ x, y, z }: Vector3): boolean {
  const aroundFromFront = Math.atan2(Math.abs(x), z);
  if (aroundFromFront > 1.5) return false;
  const isMouth = Math.hypot(x / 0.38, (y + 0.57) / 0.145) < 1;
  const topEdge = aroundFromFront < 0.45 ? -0.33 : -0.42 + 0.35 * ramp(aroundFromFront, 0.7, 1.4);
  return y < topEdge && !isMouth;
}

export const beardColor = (hair: string): string => shade(hair, 0.72);

/** One smooth head with its blush, stubble and hair roots painted straight on. */
export function buildSkull(character: Character): BufferGeometry {
  const { jaw = 0.5 } = character;
  const geometry = new SphereGeometry(1, 40, 28);
  const positions = geometry.getAttribute('position');
  const colors = new Float32Array(positions.count * 3);
  for (let vertex = 0; vertex < positions.count; vertex += 1) {
    const direction = new Vector3().fromBufferAttribute(positions, vertex);
    complexion(character, direction).toArray(colors, vertex * 3);
    positions.setXYZ(vertex, ...onSkull(direction, jaw).multiplyScalar(isScalp(direction) ? HAIR_THICKNESS : 1).toArray());
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return setFinish(geometry, 'skin');
}

function complexion({ skin, hair, beard = 'none' }: Character, direction: Vector3): Color {
  if (isScalp(direction)) return new Color(shade(hair, 0.8));
  if (beard === 'full' && isBeard(direction)) return new Color(beardColor(hair));
  const color = new Color(skin);
  if (beard === 'stubble' && isBeard(direction)) color.lerp(STUBBLE, 0.3);
  const fromCheek = Math.hypot(Math.abs(direction.x) - 0.56, direction.y + 0.2) / 0.26;
  if (direction.z > 0) color.lerp(BLUSH, 0.38 * Math.exp(-(fromCheek ** 2)));
  return color;
}

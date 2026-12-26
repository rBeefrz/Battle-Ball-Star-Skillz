import { type BufferGeometry, type Mesh, PlaneGeometry, SphereGeometry, Vector3 } from 'three';
import type { Character } from '../data/teams.ts';
import { shade } from '../render/canvas.ts';
import { assemble, ball, bar, part } from './parts.ts';
import { onFace } from './skull.ts';

export type Mood = 'smirk' | 'gritted' | 'grin' | 'dazed' | 'gutted';

type Parts = BufferGeometry[];
type Triple = [number, number, number];
/** Height of a line across the mouth, from -1 at their right corner to 1 at their left. */
type Curve = (across: number) => number;

interface Expression {
  /** How far the lids are tipped open: 0 is half shut. */
  lids: { upper: number; lower: number };
  /** How far each end of the brows moves from its resting place. */
  brows: { inner: number; middle: number; outer: number };
  /** Extra height of their left brow. */
  cockedBrow: number;
  eyes: 'open' | 'crossedOut';
  mouth: (character: Character) => Parts;
}

const LIP = '#7a3a33';
const MOUTH_INSIDE = '#4a1219';
const TONGUE = '#d9606a';
const TEETH = '#fffaf0';
const EYE = { x: 4.1, y: 0.9, radius: 2.45 };

const EXPRESSIONS: Record<Mood, Expression> = {
  smirk: { lids: { upper: -0.36, lower: 0.36 }, brows: { inner: 0, middle: 0, outer: 0 }, cockedBrow: 0.9, eyes: 'open', mouth: smirk },
  gritted: { lids: { upper: -0.14, lower: 0.22 }, brows: { inner: -0.9, middle: 0, outer: 1 }, cockedBrow: 0, eyes: 'open', mouth: grittedTeeth },
  grin: { lids: { upper: -0.75, lower: 0.3 }, brows: { inner: 1.5, middle: 1.7, outer: 1.1 }, cockedBrow: 0, eyes: 'open', mouth: wideGrin },
  dazed: { lids: { upper: -0.9, lower: 0.9 }, brows: { inner: 1.6, middle: 0.8, outer: -0.2 }, cockedBrow: 0.8, eyes: 'crossedOut', mouth: groan },
  gutted: { lids: { upper: -0.2, lower: 0.5 }, brows: { inner: 2, middle: 0.4, outer: -1.4 }, cockedBrow: 0, eyes: 'open', mouth: frown },
};
export const MOODS = Object.keys(EXPRESSIONS) as readonly Mood[];

/** Everything on a face that moves: eyes, brows and mouth. */
export function buildFace(character: Character, mood: Mood): Mesh {
  const expression = EXPRESSIONS[mood];
  const face = assemble([...eyes(character, expression), ...brows(character, expression), ...expression.mouth(character)]);
  face.name = mood;
  return face;
}

// ---- Eyes and brows ------------------------------------------------------

function eyes(character: Character, { lids, eyes: look }: Expression): Parts {
  const { skin, jaw = 0.5, eyeSize = 1 } = character;
  const radius = EYE.radius * eyeSize;
  return [-1, 1].flatMap((side) => {
    const middle = onFace(side * EYE.x, EYE.y, jaw).add(new Vector3(0, 0, -1.05));
    const { x, y, z } = middle;
    const lid = (from: number, tilt: number, color: string): BufferGeometry =>
      part(new SphereGeometry(radius * 1.1, 20, 8, 0, Math.PI * 2, from, Math.PI / 2), color, { finish: 'skin', at: [x, y, z], turn: [tilt, side * 0.25, side * 0.1], size: [1.14, 1, 1] });
    return [
      part(ball(radius, 20), '#fdfaf4', { at: [x, y, z], size: [1.1, 0.95, 1] }),
      ...(look === 'open' ? iris(character, middle) : cross(middle, radius)),
      lid(0, lids.upper, shade(skin, 0.92)),
      lid(Math.PI / 2, lids.lower, shade(skin, 0.97)),
    ];
  });
}

function iris({ eyes: color, eyeSize = 1 }: Character, { x, y, z }: Vector3): Parts {
  const inFront = (depth: number, up = 0, across = 0): Triple => [x + across * eyeSize, y + up * eyeSize, z + depth * eyeSize];
  return [
    part(ball(1.4, 14), color, { at: inFront(1.95), size: [eyeSize, eyeSize, 0.5 * eyeSize] }),
    part(ball(0.8, 10), '#120c0a', { at: inFront(2.35), size: [eyeSize, eyeSize, 0.5 * eyeSize] }),
    part(ball(0.36, 6), '#ffffff', { at: inFront(2.7, 0.45, 0.42) }),
  ];
}

function cross(middle: Vector3, radius: number): Parts {
  const reach = radius * 0.62;
  const corner = (across: number, up: number): Vector3 => middle.clone().add(new Vector3(across * reach, up * reach, radius * 0.88));
  return [bar(corner(-1, -1), corner(1, 1), 0.42, '#1c1210'), bar(corner(-1, 1), corner(1, -1), 0.42, '#1c1210')];
}

/** At rest they dip towards the nose. */
function brows({ hair, jaw = 0.5, browSize = 1 }: Character, { brows: { inner, middle, outer }, cockedBrow }: Expression): Parts {
  const paint = shade(hair, 0.72);
  return [-1, 1].flatMap((side) => {
    const lift = side > 0 ? cockedBrow : 0;
    const nearNose = onFace(side * 1.9, 3.7 + inner + lift * 0.4, jaw);
    const peak = onFace(side * 5, 5.1 + middle + lift, jaw);
    const nearEar = onFace(side * 7.5, 4 + outer + lift, jaw);
    return [bar(nearNose, peak, 0.85 * browSize, paint, 'hair'), bar(peak, nearEar, 0.6 * browSize, paint, 'hair')];
  });
}

// ---- Mouths --------------------------------------------------------------

/** 1 in the middle of the mouth, rounding off to 0 in the corners. */
const bulge: Curve = (across) => Math.sqrt(Math.max(0, 1 - across ** 2));
const LINE_POINTS = 11;

/** How far a mouth stands out from the skin: far enough to clear any beard. */
const clearance = ({ beard }: Character): number => (beard === 'full' ? 1.35 : 0.18);

const onMouth = ({ jaw = 0.5 }: Character, x: number, y: number, depth: number): Vector3 => onFace(x, y, jaw).add(new Vector3(0, 0, depth));

interface Line { width: number; curve: Curve; radius?: number; color?: string }

function line(character: Character, { width, curve, radius = 0.32, color = LIP }: Line): Parts {
  const points = Array.from({ length: LINE_POINTS }, (_, index) => {
    const across = (index / (LINE_POINTS - 1)) * 2 - 1;
    return onMouth(character, across * width, curve(across), clearance(character));
  });
  return points.slice(1).map((point, index) => bar(points[index]!, point, radius, color));
}

interface Patch { width: number; top: Curve; bottom: Curve; color: string; layer: number }

/** A flat piece of mouth between two curves, wrapped around the face; higher layers lie on top. */
function patch(character: Character, { width, top, bottom, color, layer }: Patch): BufferGeometry {
  const sheet = new PlaneGeometry(2, 1, 18, 5);
  const positions = sheet.getAttribute('position');
  for (let vertex = 0; vertex < positions.count; vertex += 1) {
    const across = positions.getX(vertex);
    const share = positions.getY(vertex) + 0.5;
    const height = bottom(across) + (top(across) - bottom(across)) * share;
    positions.setXYZ(vertex, ...onMouth(character, across * width, height, clearance(character) + layer * 0.12).toArray());
  }
  sheet.computeVertexNormals();
  return part(sheet, color);
}

function smirk(character: Character): Parts {
  const { skin } = character;
  return [
    ...line(character, { width: 3.7, curve: (across) => -6.4 + across ** 2 * 0.75 + across * 0.5, radius: 0.3 }),
    part(ball(1.5), shade(skin, 0.86), { finish: 'skin', at: onMouth(character, 0.2, -7.2, -0.35).toArray(), size: [1.35, 0.4, 0.5] }),
  ];
}

/** Lips pulled right back, higher on one side. */
function grittedTeeth(character: Character): Parts {
  const width = 4.3;
  const middle: Curve = (across) => -6.1 + across * 0.45 + across ** 2 * 0.3;
  const top: Curve = (across) => middle(across) + 0.35 + bulge(across) * 1.05;
  const bottom: Curve = (across) => middle(across) - 0.35 - bulge(across) * 1.05;
  const gaps = [-0.66, -0.33, 0, 0.33, 0.66].map((across) => bar(
    onMouth(character, across * width, top(across), clearance(character) + 0.1), onMouth(character, across * width, bottom(across), clearance(character) + 0.1), 0.1, '#a08a78'));
  return [
    patch(character, { width, top, bottom, color: TEETH, layer: 0 }), ...gaps,
    ...line(character, { width, curve: middle, radius: 0.13, color: '#8a6f60' }),
    ...line(character, { width, curve: top }), ...line(character, { width, curve: bottom }),
  ];
}

function wideGrin(character: Character): Parts {
  const width = 4.9;
  const corners = -4.7;
  const top: Curve = (across) => corners - bulge(across) * 0.5;
  const bottom: Curve = (across) => corners - bulge(across) * 4.3;
  return [
    patch(character, { width, top, bottom, color: MOUTH_INSIDE, layer: 0 }),
    patch(character, { width: width * 0.55, top: (across) => -7.6 + bulge(across) * 0.7, bottom: (across) => corners - 0.15 - bulge(across * 0.55) * 4.1, color: TONGUE, layer: 1 }),
    patch(character, { width: width * 0.94, top, bottom: (across) => top(across) - bulge(across) * 1.35, color: TEETH, layer: 2 }),
    ...line(character, { width, curve: top }), ...line(character, { width, curve: bottom }),
  ];
}

/** A wobbly open mouth. */
function groan(character: Character): Parts {
  const width = 2.7;
  const wobble: Curve = (across) => Math.sin(across * 5) * 0.3;
  const top: Curve = (across) => -5.9 + bulge(across) * 1.1 + wobble(across);
  const bottom: Curve = (across) => -5.9 - bulge(across) * 1.9 + wobble(across);
  return [
    patch(character, { width, top, bottom, color: MOUTH_INSIDE, layer: 0 }),
    ...line(character, { width, curve: top }), ...line(character, { width, curve: bottom }),
  ];
}

function frown(character: Character): Parts {
  return line(character, { width: 3.3, curve: (across) => -5.7 - across ** 2 * 1.5, radius: 0.36 });
}

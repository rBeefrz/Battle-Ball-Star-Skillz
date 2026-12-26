import { Euler, Quaternion, Vector3 } from 'three';
import type { Bobblehead } from './bobblehead.ts';

export interface LimbTurn { upper: Quaternion; lower: Quaternion }
type Pair<T> = [T, T];

/** One moment of movement: how far each joint is turned. Pairs are [their right, their left]. */
export interface BodyFrame {
  /** Tips the whole figure over around its feet. */
  tilt: Quaternion;
  pelvis: Quaternion;
  spine: Quaternion;
  head: Quaternion;
  arms: Pair<LimbTurn>;
  legs: Pair<LimbTurn>;
  /** Where the hips are, measured in leg lengths. */
  hips: Vector3;
}

const SMOOTHING = 22;
const OUTWARDS = [-1, 1] as const;

export const turn = (x: number, y = 0, z = 0): Quaternion => new Quaternion().setFromEuler(new Euler(x, y, z));

/** Eases every joint towards the frame, so that changes of action never snap. */
export function easeInto(figure: Bobblehead, frame: BodyFrame, seconds: number): void {
  const blend = 1 - Math.exp(-SMOOTHING * seconds);
  keepArmsClear(figure, frame);
  figure.tilt.quaternion.slerp(frame.tilt, blend);
  figure.pelvis.quaternion.slerp(frame.pelvis, blend);
  figure.spine.quaternion.slerp(frame.spine, blend);
  figure.head.quaternion.slerp(frame.head, blend);
  for (const side of [0, 1] as const) {
    for (const [limb, target] of [[figure.arms[side], frame.arms[side]], [figure.legs[side], frame.legs[side]]] as const) {
      limb.upper.quaternion.slerp(target.upper, blend);
      limb.lower.quaternion.slerp(target.lower, blend);
    }
  }
  figure.pelvis.position.lerp(frame.hips.clone().multiplyScalar(figure.legLength), blend);
  restOnGround(figure);
}

const HANGING = new Vector3(0, -1, 0);

/** Borrowed movement comes from a slim person with a small head: swing the arms wide of ours. */
function keepArmsClear({ girth }: Bobblehead, { arms }: BodyFrame): void {
  for (const side of [0, 1] as const) {
    const { upper, lower } = arms[side];
    const forearm = upper.clone().multiply(lower);
    swingWide(upper, OUTWARDS[side], girth);
    swingWide(forearm, OUTWARDS[side], girth);
    lower.copy(upper).invert().multiply(forearm);
  }
}

function swingWide(limb: Quaternion, outwards: number, girth: number): void {
  const direction = HANGING.clone().applyQuaternion(limb);
  const needed = direction.y > 0 ? direction.y * 0.75 : -direction.y * (girth - 0.8) * 0.35;
  if (direction.x * outwards >= needed) return;
  const wider = direction.clone().setX(needed * outwards).normalize();
  limb.premultiply(new Quaternion().setFromUnitVectors(direction, wider));
}

/** Big heads and tummies would sink into the lawn when lying down, so lift the figure until nothing does. */
function restOnGround(figure: Bobblehead): void {
  figure.tilt.position.y = 0;
  const spine = figure.pelvis.quaternion.clone().multiply(figure.spine.quaternion);
  const heightOf = (offset: Vector3): number => offset.add(figure.pelvis.position).applyQuaternion(figure.tilt.quaternion).y;
  const lowest = Math.min(...figure.bulk.map(({ alongSpine, radius }) =>
    heightOf(new Vector3(0, alongSpine, 0).applyQuaternion(spine)) - radius));
  figure.tilt.position.y = Math.max(0, -lowest);
}

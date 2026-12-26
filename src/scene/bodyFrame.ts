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

/** A movement part of the way between two others: 0 is all `from`, 1 all `to`. */
export function blendFrames(from: BodyFrame, to: BodyFrame, share: number): BodyFrame {
  const mix = (a: Quaternion, b: Quaternion): Quaternion => a.clone().slerp(b, share);
  const mixLimb = (a: LimbTurn, b: LimbTurn): LimbTurn => ({ upper: mix(a.upper, b.upper), lower: mix(a.lower, b.lower) });
  return {
    tilt: mix(from.tilt, to.tilt), pelvis: mix(from.pelvis, to.pelvis), spine: mix(from.spine, to.spine), head: mix(from.head, to.head),
    arms: [mixLimb(from.arms[0], to.arms[0]), mixLimb(from.arms[1], to.arms[1])],
    legs: [mixLimb(from.legs[0], to.legs[0]), mixLimb(from.legs[1], to.legs[1])],
    hips: from.hips.clone().lerp(to.hips, share),
  };
}

const UPRIGHT = turn(0);
const STRAIGHTEN_BACK = 0.4;
const LIFT_HEAD = 0.8;
/** Chins up a little, because the camera looks down on everybody. */
const CHIN_UP = -0.16;

/** A big head on a leaning back stares at the floor: straighten the back and look up at the play instead. */
export function lookUp(frame: BodyFrame, glance: number): BodyFrame {
  const leaningChest = frame.pelvis.clone().multiply(frame.spine);
  const facing = leaningChest.clone().multiply(frame.head);
  const chest = leaningChest.slerp(UPRIGHT, STRAIGHTEN_BACK);
  const gaze = facing.slerp(turn(CHIN_UP, glance), LIFT_HEAD);
  return {
    ...frame,
    spine: frame.pelvis.clone().invert().multiply(chest),
    head: chest.clone().invert().multiply(gaze),
  };
}

const HALF_LEG = new Vector3(0, -0.5, 0);
const WIDEST_SWING = 2.4;
/** How much more the arms swing for every bit extra the legs do. */
const ARM_SHARE = 0.8;
const KNEE_SHARE = 0.35;

/** Extra height at full stride, so that short legs fly instead of doing the splits. */
const LEAP = 0.3;

/** The same stride with bigger swings and longer leaps: 1 changes nothing. */
export function exaggerate(frame: BodyFrame, gusto: number): BodyFrame {
  const extra = gusto - 1;
  const swing = ({ upper, lower }: LimbTurn, upperShare: number, lowerShare: number): LimbTurn => ({
    upper: turnFurther(upper, 1 + extra * upperShare), lower: turnFurther(lower, 1 + extra * lowerShare),
  });
  const bigger: BodyFrame = {
    ...frame,
    arms: [swing(frame.arms[0], ARM_SHARE, 0), swing(frame.arms[1], ARM_SHARE, 0)],
    legs: [swing(frame.legs[0], 1, KNEE_SHARE), swing(frame.legs[1], 1, KNEE_SHARE)],
  };
  const sunkBy = Math.max(0, lowestFoot(frame) - lowestFoot(bigger));
  const leap = Math.abs(footReach(bigger, 0) - footReach(bigger, 1)) * extra * LEAP;
  return { ...bigger, hips: frame.hips.clone().add(new Vector3(0, sunkBy + leap, 0)) };
}

function turnFurther(joint: Quaternion, factor: number): Quaternion {
  const { x, y, z, w } = joint.w < 0 ? new Quaternion(-joint.x, -joint.y, -joint.z, -joint.w) : joint;
  const axis = new Vector3(x, y, z);
  if (axis.lengthSq() < 1e-8) return joint.clone();
  const angle = 2 * Math.acos(Math.min(1, w));
  return new Quaternion().setFromAxisAngle(axis.normalize(), Math.max(angle, Math.min(WIDEST_SWING, angle * factor)));
}

/** Where a foot is compared with the hips, in leg lengths. */
function footFromHips({ pelvis, legs }: BodyFrame, side: 0 | 1): Vector3 {
  const thigh = pelvis.clone().multiply(legs[side].upper);
  const shin = thigh.clone().multiply(legs[side].lower);
  return HALF_LEG.clone().applyQuaternion(thigh).add(HALF_LEG.clone().applyQuaternion(shin));
}

const footReach = (frame: BodyFrame, side: 0 | 1): number => footFromHips(frame, side).z;
const lowestFoot = (frame: BodyFrame): number => frame.hips.y + Math.min(footFromHips(frame, 0).y, footFromHips(frame, 1).y);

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

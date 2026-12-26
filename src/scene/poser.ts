import { Vector3 } from 'three';
import type { Action } from './action.ts';
import type { Bobblehead } from './bobblehead.ts';
import { type BodyFrame, easeInto, lookUp, turn } from './bodyFrame.ts';
import { moodOf } from './moods.ts';
import { recordedFrame } from './recordedMoves.ts';

/** Joint angles in radians. Pairs are [their right, their left]; negative x-turns swing a limb forwards. */
interface Pose {
  fall: number; roll: number; lean: number; twist: number; hop: number; nod: number;
  hips: [number, number]; knees: [number, number];
  shoulders: [number, number]; armSpread: [number, number]; elbows: [number, number];
}

const FULL_RUN = 170;
const KICK_TIME = 0.28;

const standing = (time: number): Pose => ({
  fall: 0, roll: 0, lean: 0.05, twist: 0, hop: 0, nod: Math.sin(time * 2.4) * 0.03,
  hips: [-0.08, -0.08], knees: [0.16, 0.16],
  shoulders: [0.05, 0.05], armSpread: [0.28, 0.28], elbows: [-0.45, -0.45],
});

function choosePose(action: Action): Pose {
  if (action.stance === 'down') return flatOut(action.time);
  if (action.stance === 'dive') return diving(action);
  if (action.stance === 'lunge') return charging(action.time);
  if (action.stance === 'slide') return slidingTackle(action.time);
  if (action.celebratingFor > 0) return cheering(action.time);
  const pose = action.speed > 12 ? running(action) : standing(action.time);
  if (action.isReaching) spreadArms(pose);
  if (action.charge > 0) windUp(pose, action.charge);
  if (action.sinceKick < KICK_TIME) followThrough(pose, action.sinceKick / KICK_TIME);
  return pose;
}

function running({ strides, speed, time }: Action): Pose {
  const effort = Math.min(1.25, speed / FULL_RUN);
  const phase = strides * Math.PI * 2;
  const swing = Math.sin(phase) * effort;
  const kneeBend = (offset: number): number => 0.25 + Math.max(0, Math.cos(phase + offset)) * 1.45 * effort;
  return {
    ...standing(time),
    lean: 0.1 + effort * 0.2, twist: swing * 0.22, hop: Math.abs(Math.cos(phase)) * 2.6 * effort, nod: Math.sin(phase * 2) * 0.05,
    hips: [-swing * 0.95 - 0.15, swing * 0.95 - 0.15], knees: [kneeBend(0), kneeBend(Math.PI)],
    shoulders: [swing * 0.95, -swing * 0.95], armSpread: [0.25, 0.25], elbows: [-1.25, -1.25],
  };
}

const cheering = (time: number): Pose => ({
  ...standing(time),
  lean: -0.08, hop: Math.abs(Math.sin(time * 9)) * 11, nod: -0.15,
  hips: [-0.3, 0.2], knees: [0.5, 0.35],
  shoulders: [-2.75, -2.75], armSpread: [0.45, 0.45], elbows: [-0.25 + Math.sin(time * 18) * 0.2, -0.25 - Math.sin(time * 18) * 0.2],
});

const charging = (time: number): Pose => ({
  ...standing(time),
  fall: 0.32, lean: 0.45, twist: 0.65,
  hips: [-0.9, 0.7], knees: [0.7, 0.6],
  shoulders: [-0.6, 0.7], armSpread: [0.1, 0.35], elbows: [-1.7, -1.1],
});

const flatOut = (time: number): Pose => ({
  ...standing(time),
  fall: -Math.PI / 2, lean: -0.08, nod: 0.15 + Math.sin(time * 6) * 0.05,
  hips: [-0.35, 0.05], knees: [0.7, 0.2],
  shoulders: [-0.3, -0.2], armSpread: [1.25, 1.35], elbows: [-0.3, -0.35],
});

const diving = ({ diveSide, time }: Action): Pose => ({
  ...standing(time),
  roll: -diveSide * 1.15, hop: 5,
  hips: [-0.25, 0.25], knees: [0.7, 0.4],
  shoulders: [-2.9, -2.9], armSpread: [0.1, 0.1], elbows: [-0.1, -0.1],
});

function spreadArms(pose: Pose): void {
  pose.shoulders = [-0.7, -0.7];
  pose.armSpread = [0.95, 0.95];
  pose.elbows = [-0.4, -0.4];
}

function windUp(pose: Pose, charge: number): void {
  pose.hips[1] = 0.35 + charge * 0.8;
  pose.knees[1] = 0.6 + charge * 0.9;
  pose.twist = -0.3 * charge;
  pose.armSpread = [0.9, 0.7];
}

function followThrough(pose: Pose, progress: number): void {
  pose.hips[1] = -1.7 + progress * 1.2;
  pose.knees[1] = 0.1;
  pose.lean = -0.18;
  pose.shoulders[0] = -1;
}

/** Hop heights were drawn for a leg of this length. */
const TYPICAL_LEG = 17;

function toFrame(pose: Pose): BodyFrame {
  const arm = (side: 0 | 1) => ({
    upper: turn(pose.shoulders[side], 0, (side === 0 ? -1 : 1) * pose.armSpread[side]), lower: turn(pose.elbows[side]),
  });
  const leg = (side: 0 | 1) => ({ upper: turn(pose.hips[side]), lower: turn(pose.knees[side]) });
  return {
    tilt: turn(pose.fall, 0, pose.roll), pelvis: turn(0), spine: turn(pose.lean, pose.twist),
    head: turn(pose.nod - pose.lean * 0.7, -pose.twist * 0.8),
    arms: [arm(0), arm(1)], legs: [leg(0), leg(1)], hips: new Vector3(0, 1 + pose.hop / TYPICAL_LEG, 0),
  };
}

const slidingTackle = (time: number): Pose => ({
  ...standing(time),
  fall: -1.05, lean: 0.35, nod: 0.4,
  hips: [-0.5, 0.1], knees: [0.05, 1.3],
  shoulders: [0.5, 0.3], armSpread: [0.7, 1], elbows: [-0.3, -0.5],
});

/** Recorded movement where we have it, hand-made poses everywhere else. */
export function animate(figure: Bobblehead, action: Action, seconds: number): void {
  figure.show(moodOf(action));
  if (action.stance === 'frozen') return;
  const frame = recordedFrame(action, figure.mannerisms) ?? toFrame(choosePose(action));
  const isPlaying = action.stance === 'active' && action.celebratingFor === 0;
  easeInto(figure, isPlaying ? lookUp(frame, action.glance) : frame, seconds);
}

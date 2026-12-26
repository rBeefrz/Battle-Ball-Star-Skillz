import type { Stance } from '../sim/types.ts';
import type { Bobblehead } from './bobblehead.ts';

/** What a figure is doing right now, in terms the animation understands. */
export interface Action {
  stance: Stance;
  speed: number;
  /** Distance run, which drives the legs. */
  travelled: number;
  charge: number;
  /** Seconds since the last kick. */
  sinceKick: number;
  isCelebrating: boolean;
  isReaching: boolean;
  /** Which way a keeper dives, seen from behind: -1 left, 1 right. */
  diveSide: number;
  time: number;
}

/** Joint angles in radians. Pairs are [left, right]; negative x-turns swing a limb forwards. */
interface Pose {
  fall: number; roll: number; lean: number; twist: number; hop: number; nod: number;
  hips: [number, number]; knees: [number, number];
  shoulders: [number, number]; armSpread: [number, number]; elbows: [number, number];
}

const STRIDE_LENGTH = 52;
const FULL_RUN = 170;
const KICK_TIME = 0.28;
const SMOOTHING = 20;

const standing = (time: number): Pose => ({
  fall: 0, roll: 0, lean: 0.05, twist: 0, hop: 0, nod: Math.sin(time * 2.4) * 0.03,
  hips: [-0.08, -0.08], knees: [0.16, 0.16],
  shoulders: [0.05, 0.05], armSpread: [0.28, 0.28], elbows: [-0.45, -0.45],
});

function choosePose(action: Action): Pose {
  if (action.stance === 'down') return flatOut(action.time);
  if (action.stance === 'dive') return diving(action);
  if (action.stance === 'lunge') return charging(action.time);
  if (action.isCelebrating) return cheering(action.time);
  const pose = action.speed > 12 ? running(action) : standing(action.time);
  if (action.isReaching) spreadArms(pose);
  if (action.charge > 0) windUp(pose, action.charge);
  if (action.sinceKick < KICK_TIME) followThrough(pose, action.sinceKick / KICK_TIME);
  return pose;
}

function running({ travelled, speed, time }: Action): Pose {
  const effort = Math.min(1.25, speed / FULL_RUN);
  const phase = (travelled / STRIDE_LENGTH) * Math.PI * 2;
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

/** Eases every joint towards the pose for this action, so changes never snap. */
export function applyPose(figure: Bobblehead, action: Action, seconds: number): void {
  if (action.stance === 'frozen') return;
  const pose = choosePose(action);
  const blend = 1 - Math.exp(-SMOOTHING * seconds);
  const ease = (current: number, target: number): number => current + (target - current) * blend;

  figure.tilt.rotation.x = ease(figure.tilt.rotation.x, pose.fall);
  figure.tilt.rotation.z = ease(figure.tilt.rotation.z, pose.roll);
  const lying = Math.max(Math.abs(figure.tilt.rotation.x), Math.abs(figure.tilt.rotation.z)) / (Math.PI / 2);
  figure.tilt.position.y = lying * 6;
  figure.pelvis.position.y = ease(figure.pelvis.position.y, figure.legLength + pose.hop);
  figure.spine.rotation.x = ease(figure.spine.rotation.x, pose.lean);
  figure.spine.rotation.y = ease(figure.spine.rotation.y, pose.twist);
  figure.head.rotation.x = ease(figure.head.rotation.x, pose.nod - pose.lean * 0.7);
  figure.head.rotation.y = ease(figure.head.rotation.y, -pose.twist * 0.8);

  for (const side of [0, 1] as const) {
    const outwards = side === 0 ? -1 : 1;
    const { [side]: arm } = figure.arms;
    const { [side]: leg } = figure.legs;
    arm.upper.rotation.x = ease(arm.upper.rotation.x, pose.shoulders[side]);
    arm.upper.rotation.z = ease(arm.upper.rotation.z, outwards * pose.armSpread[side]);
    arm.lower.rotation.x = ease(arm.lower.rotation.x, pose.elbows[side]);
    leg.upper.rotation.x = ease(leg.upper.rotation.x, pose.hips[side]);
    leg.lower.rotation.x = ease(leg.lower.rotation.x, pose.knees[side]);
  }
}

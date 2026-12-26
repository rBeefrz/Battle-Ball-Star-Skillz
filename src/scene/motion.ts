import { Quaternion, Vector3 } from 'three';
import recorded from 'virtual:motion';
import type { BodyFrame, LimbTurn } from './bodyFrame.ts';

export type ClipName =
  | 'jog' | 'run' | 'sprint' | 'plod' | 'hobble' | 'swagger'
  | 'pass' | 'strike' | 'throw' | 'slide' | 'heavySlide'
  | 'flattened' | 'faceplant' | 'trip'
  | 'keeperIdle' | 'catch' | 'dive'
  | 'cheer' | 'backflip' | 'chickenDance' | 'hipHop';

/** `turns` holds four numbers per joint, in the order written by tools/bakeMotion.mjs. */
interface RecordedFrame { hips: [number, number, number]; turns: number[] }
export interface Clip { duration: number; frames: RecordedFrame[] }

const FIRST_ARM = 3;
const FIRST_LEG = 7;

/** Undefined when the recordings are not on this computer. */
export const clipNamed = (name: ClipName): Clip | undefined => recorded[name];

export function frameAt({ duration, frames }: Clip, time: number): BodyFrame {
  const place = Math.min(Math.max(time / duration, 0), 1) * (frames.length - 1);
  const index = Math.min(Math.floor(place), frames.length - 2);
  const [before, after] = [frames[index]!, frames[index + 1]!];
  const share = place - index;
  const joint = (number: number): Quaternion =>
    new Quaternion().fromArray(before.turns, number * 4).slerp(new Quaternion().fromArray(after.turns, number * 4), share);
  const limb = (first: number): LimbTurn => ({ upper: joint(first), lower: joint(first + 1) });
  return {
    tilt: new Quaternion(), pelvis: joint(0), spine: joint(1), head: joint(2),
    arms: [limb(FIRST_ARM), limb(FIRST_ARM + 2)], legs: [limb(FIRST_LEG), limb(FIRST_LEG + 2)],
    hips: new Vector3(...before.hips).lerp(new Vector3(...after.hips), share),
  };
}

/** The same movement seen in a mirror: a dive to the right becomes a dive to the left. */
export function mirrored(frame: BodyFrame): BodyFrame {
  const flip = ({ x, y, z, w }: Quaternion): Quaternion => new Quaternion(x, -y, -z, w);
  const flipLimb = ({ upper, lower }: LimbTurn): LimbTurn => ({ upper: flip(upper), lower: flip(lower) });
  return {
    tilt: flip(frame.tilt), pelvis: flip(frame.pelvis), spine: flip(frame.spine), head: flip(frame.head),
    arms: [flipLimb(frame.arms[1]), flipLimb(frame.arms[0])], legs: [flipLimb(frame.legs[1]), flipLimb(frame.legs[0])],
    hips: new Vector3(-frame.hips.x, frame.hips.y, frame.hips.z),
  };
}

import type { Action } from './action.ts';
import type { BodyFrame } from './bodyFrame.ts';
import { type ClipName, clipNamed, frameAt, mirrored } from './motion.ts';

/** Which moment of which recording to show. */
interface Cue { clip: ClipName; time: number; isMirrored?: boolean }

/** Moments within the recordings, in seconds. */
const KICK = { windUp: 0.27, cocked: 0.42, strike: 0.56, finish: 1.0, length: 0.36 };
const SLIDE = { start: 0.72, stretched: 1.14, slowing: 1.4, standing: 2.7, holdShare: 0.4 };
const FALL = { start: 0.3, landed: 1.0, getUp: 1.45, standing: 2.25, pace: 1.7, getUpLength: 0.45 };
const DIVE = { start: 0.42, stretched: 1.0, landed: 1.6, standing: 3.1 };
const DIVE_LENGTH = 0.42;
const SLIDE_LENGTH = 0.2;
const MOVING = 12;

const between = (from: number, to: number, share: number): number => from + (to - from) * Math.min(1, Math.max(0, share));

/** Undefined when this action has no recording; the caller then falls back on the built-in poses. */
export function recordedFrame(action: Action): BodyFrame | undefined {
  const cue = chooseCue(action);
  const clip = cue && clipNamed(cue.clip);
  if (!clip) return undefined;
  const frame = frameAt(clip, cue.time);
  return cue.isMirrored ? mirrored(frame) : frame;
}

function chooseCue(action: Action): Cue | undefined {
  switch (action.stance) {
    case 'down': return falling(action);
    case 'dive': return { clip: 'dive', time: between(DIVE.start, DIVE.stretched, action.sinceStance / DIVE_LENGTH), isMirrored: action.diveSide > 0 };
    case 'lunge': return { clip: 'slide', time: between(SLIDE.start, SLIDE.stretched, action.sinceStance / SLIDE_LENGTH) };
    case 'recover': return gettingUp(action);
    default: return onTheirFeet(action);
  }
}

function falling({ sinceStance, stanceLeft }: Action): Cue {
  if (stanceLeft < FALL.getUpLength) return { clip: 'flattened', time: between(FALL.standing, FALL.getUp, stanceLeft / FALL.getUpLength) };
  return { clip: 'flattened', time: Math.min(FALL.landed, FALL.start + sinceStance * FALL.pace) };
}

function gettingUp({ previousStance, diveSide, sinceStance, stanceLeft }: Action): Cue {
  const progress = sinceStance / Math.max(0.01, sinceStance + stanceLeft);
  if (previousStance === 'dive') return { clip: 'dive', time: between(DIVE.landed, DIVE.standing, progress), isMirrored: diveSide > 0 };
  const isStillSliding = progress < SLIDE.holdShare;
  if (isStillSliding) return { clip: 'slide', time: between(SLIDE.stretched, SLIDE.slowing, progress / SLIDE.holdShare) };
  return { clip: 'slide', time: between(SLIDE.slowing, SLIDE.standing, (progress - SLIDE.holdShare) / (1 - SLIDE.holdShare)) };
}

function onTheirFeet(action: Action): Cue | undefined {
  if (action.isCelebrating) return { clip: 'cheer', time: loop('cheer', action.time) };
  if (action.sinceKick < KICK.length) return { clip: 'kick', time: between(KICK.strike, KICK.finish, action.sinceKick / KICK.length) };
  if (action.speed > MOVING) return { clip: 'run', time: loopShare('run', action.strides) };
  if (action.charge > 0) return { clip: 'kick', time: between(KICK.windUp, KICK.cocked, action.charge) };
  return undefined;
}

const lengthOf = (name: ClipName): number => clipNamed(name)?.duration ?? 1;
const loop = (name: ClipName, time: number): number => time % lengthOf(name);
const loopShare = (name: ClipName, rounds: number): number => (rounds % 1) * lengthOf(name);

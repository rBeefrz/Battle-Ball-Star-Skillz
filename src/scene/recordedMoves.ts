import type { Action, Fall, Kick } from './action.ts';
import { blendFrames, type BodyFrame, exaggerate } from './bodyFrame.ts';
import type { Mannerisms } from './mannerisms.ts';
import { type ClipName, clipNamed, frameAt, mirrored } from './motion.ts';

/** Which moment of which recording to show. */
interface Cue { clip: ClipName; time: number; isMirrored?: boolean; gusto?: number; blend?: { cue: Cue; share: number } }

/** Moments within the recordings, in seconds. */
const KICKS: Record<Kick, { clip: ClipName; strike: number; finish: number; length: number }> = {
  pass: { clip: 'pass', strike: 0.56, finish: 1.0, length: 0.36 },
  strike: { clip: 'strike', strike: 0.42, finish: 1.08, length: 0.5 },
  throw: { clip: 'throw', strike: 1.3, finish: 2.1, length: 0.5 },
};
const WIND_UP = { start: 0.12, cocked: 0.32 };
/** Down quickly, then a long skid; the last part is climbing back up. */
const SLIDES: Record<Mannerisms['slide'], { start: number; down: number; stopped: number; standing: number }> = {
  slide: { start: 0.12, down: 0.5, stopped: 0.95, standing: 1.72 },
  heavySlide: { start: 0.8, down: 1.14, stopped: 1.4, standing: 2.7 },
};
const GOING_DOWN = 0.2;
const LYING_SHARE = 0.35;
const GET_UP_LENGTH = 0.45;
/** Lying on their front they get up the way they went down, so there `standing` comes before `getUp`. */
const FALLS: Record<Fall, { clip: ClipName; start: number; landed: number; getUp: number; standing: number; pace: number }> = {
  backwards: { clip: 'flattened', start: 0.3, landed: 1.0, getUp: 1.45, standing: 2.25, pace: 1.7 },
  faceplant: { clip: 'faceplant', start: 0.45, landed: 2.1, getUp: 1.0, standing: 0.62, pace: 1.8 },
  trip: { clip: 'trip', start: 0.2, landed: 1.2, getUp: 0.75, standing: 0.3, pace: 1.5 },
};
const CATCH = { start: 0.42, held: 1.27, length: 0.4 };
/** Recordings that hold more than one full stride. */
const STRIDES_RECORDED: Partial<Record<ClipName, number>> = { swagger: 2 };
const DIVE = { start: 0.42, stretched: 1.0, landed: 1.6, standing: 3.1 };
const DIVE_LENGTH = 0.42;
const MOVING = 12;
/** A limp stays at full strength until it starts to fade. */
const LIMP = { fadesFrom: 1.5, gone: 3 };

const between = (from: number, to: number, share: number): number => from + (to - from) * Math.min(1, Math.max(0, share));

/** Undefined when this action has no recording; the caller then falls back on the built-in poses. */
export function recordedFrame(action: Action, mannerisms: Mannerisms): BodyFrame | undefined {
  const cue = chooseCue(action, mannerisms);
  return cue && play(cue);
}

function play({ clip: name, time, isMirrored, gusto, blend }: Cue): BodyFrame | undefined {
  const clip = clipNamed(name);
  if (!clip) return undefined;
  const recorded = isMirrored ? mirrored(frameAt(clip, time)) : frameAt(clip, time);
  const frame = gusto ? exaggerate(recorded, gusto) : recorded;
  const other = blend && play(blend.cue);
  return other ? blendFrames(frame, other, blend.share) : frame;
}

function chooseCue(action: Action, mannerisms: Mannerisms): Cue | undefined {
  switch (action.stance) {
    case 'down': return falling(action);
    case 'dive': return { clip: 'dive', time: between(DIVE.start, DIVE.stretched, action.sinceStance / DIVE_LENGTH), isMirrored: action.diveSide > 0 };
    case 'slide': return sliding(action, mannerisms);
    case 'lunge': return undefined;
    case 'recover': return gettingUp(action, mannerisms);
    default: return onTheirFeet(action, mannerisms);
  }
}

function falling({ fall, sinceStance, stanceLeft }: Action): Cue {
  const { clip, start, landed, getUp, standing, pace } = FALLS[fall];
  if (stanceLeft < GET_UP_LENGTH) return { clip, time: between(standing, getUp, stanceLeft / GET_UP_LENGTH) };
  return { clip, time: Math.min(landed, start + sinceStance * pace) };
}

function sliding({ sinceStance }: Action, { slide }: Mannerisms): Cue {
  const { start, down } = SLIDES[slide];
  return { clip: slide, time: between(start, down, sinceStance / GOING_DOWN) };
}

function gettingUp(action: Action, mannerisms: Mannerisms): Cue | undefined {
  const { previousStance, diveSide, sinceStance, stanceLeft } = action;
  const progress = sinceStance / Math.max(0.01, sinceStance + stanceLeft);
  if (previousStance === 'dive') return { clip: 'dive', time: between(DIVE.landed, DIVE.standing, progress), isMirrored: diveSide > 0 };
  if (previousStance !== 'slide') return onTheirFeet(action, mannerisms);
  const { down, stopped, standing } = SLIDES[mannerisms.slide];
  const time = progress < LYING_SHARE ? between(down, stopped, progress / LYING_SHARE) : between(stopped, standing, (progress - LYING_SHARE) / (1 - LYING_SHARE));
  return { clip: mannerisms.slide, time };
}

function onTheirFeet(action: Action, mannerisms: Mannerisms): Cue | undefined {
  if (action.celebratingFor > 0) return celebrating(action, mannerisms);
  if (action.sinceKick < KICKS[action.kick].length) return kicking(action);
  if (action.speed > MOVING) return running(action, mannerisms);
  if (action.holdingFor > 0) return { clip: 'catch', time: between(CATCH.start, CATCH.held, action.holdingFor / CATCH.length) };
  if (action.charge > 0) return { clip: 'strike', time: between(WIND_UP.start, WIND_UP.cocked, action.charge) };
  if (action.isKeeper) return { clip: 'keeperIdle', time: action.time % lengthOf('keeperIdle') };
  return undefined;
}

/** Their own party piece once, then arms aloft until the restart. */
function celebrating({ celebratingFor }: Action, { celebration }: Mannerisms): Cue {
  if (celebratingFor < lengthOf(celebration)) return { clip: celebration, time: celebratingFor };
  return { clip: 'cheer', time: celebratingFor % lengthOf('cheer') };
}

function kicking({ kick, sinceKick }: Action): Cue {
  const { clip, strike, finish, length } = KICKS[kick];
  return { clip, time: between(strike, finish, sinceKick / length) };
}

function running({ isSprinting, strides, sinceGettingUp }: Action, { jog, sprint, limp, gusto }: Mannerisms): Cue {
  const cue = { ...striding(isSprinting ? sprint : jog, strides), gusto };
  if (!limp || sinceGettingUp >= LIMP.gone) return cue;
  return { ...cue, blend: { cue: striding(limp, strides), share: between(1, 0, (sinceGettingUp - LIMP.fadesFrom) / (LIMP.gone - LIMP.fadesFrom)) } };
}

function striding(clip: ClipName, strides: number): Cue {
  const rounds = strides / (STRIDES_RECORDED[clip] ?? 1);
  return { clip, time: (rounds % 1) * lengthOf(clip) };
}

const lengthOf = (name: ClipName): number => clipNamed(name)?.duration ?? 1;

import type { Stance } from '../sim/types.ts';

export type Kick = 'pass' | 'strike' | 'throw';
export type Fall = 'backwards' | 'faceplant' | 'trip';

/** What a figure is doing right now, in terms the animation understands. */
export interface Action {
  stance: Stance;
  previousStance: Stance;
  sinceStance: number;
  stanceLeft: number;
  speed: number;
  /** Full running strides taken so far; the part after the point drives the legs. */
  strides: number;
  isSprinting: boolean;
  /** Seconds since getting up from the last knock-down. */
  sinceGettingUp: number;
  charge: number;
  /** Seconds since the last kick. */
  sinceKick: number;
  kick: Kick;
  fall: Fall;
  /** Seconds spent celebrating; 0 when there is nothing to celebrate. */
  celebratingFor: number;
  /** The other side has just scored. */
  hasConceded: boolean;
  isKeeper: boolean;
  isReaching: boolean;
  /** Seconds a keeper has had the ball in their hands; 0 without it. */
  holdingFor: number;
  /** Which way a keeper dives: -1 to their own right, 1 to their left. */
  diveSide: number;
  /** How far the head is turned to watch the ball; positive is to their left. */
  glance: number;
  time: number;
}

export const AT_EASE: Action = {
  stance: 'active', previousStance: 'active', sinceStance: 0, stanceLeft: 0, speed: 0, strides: 0, isSprinting: false, sinceGettingUp: Infinity, charge: 0, sinceKick: Infinity,
  kick: 'pass', fall: 'backwards', celebratingFor: 0, hasConceded: false, isKeeper: false, isReaching: false, holdingFor: 0, diveSide: 0, glance: 0, time: 0,
};

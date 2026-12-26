import type { Stance } from '../sim/types.ts';

/** What a figure is doing right now, in terms the animation understands. */
export interface Action {
  stance: Stance;
  previousStance: Stance;
  sinceStance: number;
  stanceLeft: number;
  speed: number;
  /** Full running strides taken so far; the part after the point drives the legs. */
  strides: number;
  charge: number;
  /** Seconds since the last kick. */
  sinceKick: number;
  isCelebrating: boolean;
  isReaching: boolean;
  /** Which way a keeper dives: -1 to their own right, 1 to their left. */
  diveSide: number;
  time: number;
}

export const AT_EASE: Action = {
  stance: 'active', previousStance: 'active', sinceStance: 0, stanceLeft: 0, speed: 0, strides: 0, charge: 0, sinceKick: Infinity,
  isCelebrating: false, isReaching: false, diveSide: 0, time: 0,
};

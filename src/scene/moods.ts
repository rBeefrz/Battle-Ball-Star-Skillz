import type { Action } from './action.ts';
import type { Mood } from './face.ts';

const STRAINING: readonly Action['stance'][] = ['lunge', 'slide', 'dive', 'frozen'];

/** What a player's face shows for what they are doing. */
export function moodOf({ stance, celebratingFor, hasConceded, charge, isSprinting }: Action): Mood {
  if (stance === 'down') return 'dazed';
  if (celebratingFor > 0) return 'grin';
  if (hasConceded) return 'gutted';
  const isStraining = STRAINING.includes(stance) || charge > 0 || isSprinting;
  return isStraining ? 'gritted' : 'smirk';
}

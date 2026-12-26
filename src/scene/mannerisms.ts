import type { ClipName } from './motion.ts';

/** How one character moves when nothing more urgent is going on. */
export interface Mannerisms {
  jog: ClipName;
  sprint: ClipName;
  /** How far their strides are blown up: 1 is life-like. */
  gusto: number;
  celebration: ClipName;
  slide: 'slide' | 'heavySlide';
  /** How they run while still sore from being knocked down. */
  limp?: ClipName;
}

const ORDINARY: Mannerisms = { jog: 'jog', sprint: 'sprint', gusto: 1.35, celebration: 'cheer', slide: 'slide' };

const MANNERISMS: Record<string, Mannerisms> = {
  scruff: { jog: 'swagger', sprint: 'run', gusto: 1.5, celebration: 'cheer', slide: 'slide' },
  gravy: { jog: 'plod', sprint: 'plod', gusto: 1.5, celebration: 'chickenDance', slide: 'heavySlide' },
  dash: { jog: 'run', sprint: 'sprint', gusto: 1.6, celebration: 'backflip', slide: 'slide' },
  stilts: { jog: 'jog', sprint: 'sprint', gusto: 1.4, celebration: 'hipHop', slide: 'slide' },
  wily: { jog: 'plod', sprint: 'run', gusto: 1.4, celebration: 'chickenDance', slide: 'heavySlide', limp: 'hobble' },
  bounce: { jog: 'run', sprint: 'sprint', gusto: 1.6, celebration: 'backflip', slide: 'slide' },
};

export const mannerismsOf = (characterId: string): Mannerisms => MANNERISMS[characterId] ?? ORDINARY;

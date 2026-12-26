import type { ClipName } from './motion.ts';

/** How one character moves when nothing more urgent is going on. */
export interface Mannerisms {
  jog: ClipName;
  sprint: ClipName;
  celebration: ClipName;
  slide: 'slide' | 'heavySlide';
  /** How they run while still sore from being knocked down. */
  limp?: ClipName;
}

const ORDINARY: Mannerisms = { jog: 'jog', sprint: 'sprint', celebration: 'cheer', slide: 'slide' };

const MANNERISMS: Record<string, Mannerisms> = {
  scruff: { jog: 'swagger', sprint: 'run', celebration: 'cheer', slide: 'slide' },
  gravy: { jog: 'plod', sprint: 'plod', celebration: 'chickenDance', slide: 'heavySlide' },
  dash: { jog: 'run', sprint: 'sprint', celebration: 'backflip', slide: 'slide' },
  stilts: { jog: 'jog', sprint: 'sprint', celebration: 'hipHop', slide: 'slide' },
  wily: { jog: 'plod', sprint: 'run', celebration: 'chickenDance', slide: 'heavySlide', limp: 'hobble' },
  bounce: { jog: 'run', sprint: 'sprint', celebration: 'backflip', slide: 'slide' },
};

export const mannerismsOf = (characterId: string): Mannerisms => MANNERISMS[characterId] ?? ORDINARY;

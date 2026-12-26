import type { ClipName } from './motion.ts';

/** How one character moves when nothing more urgent is going on. */
export interface Mannerisms {
  jog: ClipName;
  sprint: ClipName;
  celebration: ClipName;
  /** How they run while still sore from being knocked down. */
  limp?: ClipName;
}

const ORDINARY: Mannerisms = { jog: 'jog', sprint: 'sprint', celebration: 'cheer' };

const MANNERISMS: Record<string, Mannerisms> = {
  scruff: { jog: 'swagger', sprint: 'run', celebration: 'cheer' },
  gravy: { jog: 'plod', sprint: 'plod', celebration: 'chickenDance' },
  dash: { jog: 'run', sprint: 'sprint', celebration: 'backflip' },
  stilts: { jog: 'jog', sprint: 'sprint', celebration: 'hipHop' },
  wily: { jog: 'plod', sprint: 'run', celebration: 'chickenDance', limp: 'hobble' },
  bounce: { jog: 'run', sprint: 'sprint', celebration: 'backflip' },
};

export const mannerismsOf = (characterId: string): Mannerisms => MANNERISMS[characterId] ?? ORDINARY;

import type { ClipName } from './motion.ts';

/** How one character moves when nothing more urgent is going on. */
export interface Mannerisms { jog: ClipName; sprint: ClipName; celebration: ClipName }

const ORDINARY: Mannerisms = { jog: 'jog', sprint: 'sprint', celebration: 'cheer' };

const MANNERISMS: Record<string, Mannerisms> = {
  scruff: { jog: 'swagger', sprint: 'run', celebration: 'cheer' },
  gravy: { jog: 'plod', sprint: 'plod', celebration: 'chickenDance' },
  dash: { jog: 'run', sprint: 'sprint', celebration: 'backflip' },
  stilts: { jog: 'jog', sprint: 'sprint', celebration: 'hipHop' },
  wily: { jog: 'hobble', sprint: 'plod', celebration: 'chickenDance' },
  bounce: { jog: 'run', sprint: 'sprint', celebration: 'backflip' },
};

export const mannerismsOf = (characterId: string): Mannerisms => MANNERISMS[characterId] ?? ORDINARY;

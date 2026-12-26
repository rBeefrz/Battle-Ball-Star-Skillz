import type { TipMemory } from './coach.ts';

const STORAGE_KEY = 'battle-ball-tips-read';

/** Keeps the tips that have been read in this browser, or just for this visit when storage is switched off. */
export function loadTipMemory(): TipMemory {
  const read = new Set(loadTips());
  return {
    has: (tip) => read.has(tip),
    add: (tip) => {
      read.add(tip);
      saveTips([...read]);
    },
  };
}

function loadTips(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
}

function saveTips(tips: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tips));
  } catch (error) {
    console.info('Tips will be shown again next time', error);
  }
}

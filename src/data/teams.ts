export type StarSkill = 'comet' | 'phantom' | 'splitter' | 'quake' | 'zigzag';
export type HairStyle = 'crop' | 'tousled' | 'swept';
export type Beard = 'none' | 'stubble' | 'full';
export type Accessory = 'crown' | 'bucketHat' | 'glasses' | 'scarf';

export interface Character {
  id: string;
  name: string;
  skin: string;
  hair: string;
  hairStyle: HairStyle;
  /** Each stat runs from 1 to 5. */
  speed: number;
  power: number;
  skill: number;
  starSkill: StarSkill;
  /** Multiples of an average player; both default to 1. */
  height?: number;
  girth?: number;
  beard?: Beard;
  accessories?: readonly Accessory[];
  boots?: string;
}

export type ShirtPattern = 'stripe' | 'hoops' | 'sash';

export interface Kit { shirt: string; trim: string; shorts: string; pattern?: ShirtPattern }

export interface Team {
  id: string;
  name: string;
  shortName: string;
  kit: Kit;
  keeperKit: Kit;
  squad: readonly [Character, Character, Character];
}

export const STAR_SKILL_INFO: Record<StarSkill, { name: string; blurb: string }> = {
  comet: { name: 'COMET CURL', blurb: 'A BURNING BANANA SHOT' },
  phantom: { name: 'PHANTOM', blurb: 'THE BALL VANISHES' },
  splitter: { name: 'TRIPLE TAKE', blurb: 'TWO OF THEM ARE FAKE' },
  quake: { name: 'QUAKE', blurb: 'FLOORS EVERYONE NEARBY' },
  zigzag: { name: 'LIVE WIRE', blurb: 'ZIGZAGS LIKE LIGHTNING' },
};

export const TEAMS: readonly Team[] = [
  {
    id: 'hoppers', name: 'HEDGE HOPPERS', shortName: 'HOP',
    kit: { shirt: '#c93a72', trim: '#f7ecd8', shorts: '#5c1838', pattern: 'hoops' },
    keeperKit: { shirt: '#f2c230', trim: '#5c1838', shorts: '#3a2a10' },
    squad: [
      { id: 'scruff', name: 'SCRUFF', skin: '#eebb98', hair: '#6b4226', hairStyle: 'tousled', speed: 3, power: 3, skill: 4, starSkill: 'splitter', beard: 'full', accessories: ['crown'] },
      { id: 'gravy', name: 'GRAVY', skin: '#f0bd9c', hair: '#3d2617', hairStyle: 'swept', speed: 2, power: 5, skill: 3, starSkill: 'quake', girth: 1.38, beard: 'stubble' },
      { id: 'dash', name: 'DASH', skin: '#f8cdb0', hair: '#ecd58c', hairStyle: 'crop', speed: 5, power: 2, skill: 3, starSkill: 'zigzag', height: 0.74, girth: 0.82, boots: '#ffd21f' },
    ],
  },
  {
    id: 'crashers', name: 'GATE CRASHERS', shortName: 'CRA',
    kit: { shirt: '#14828a', trim: '#f4f1e8', shorts: '#1e2f86', pattern: 'sash' },
    keeperKit: { shirt: '#ff8a3c', trim: '#1e2f86', shorts: '#26305e' },
    squad: [
      { id: 'stilts', name: 'STILTS', skin: '#f3c3a4', hair: '#5f3d22', hairStyle: 'swept', speed: 3, power: 3, skill: 4, starSkill: 'comet', height: 1.42, girth: 0.86 },
      { id: 'wily', name: 'WILY', skin: '#f9cdb8', hair: '#c9ccd0', hairStyle: 'crop', speed: 2, power: 4, skill: 4, starSkill: 'phantom', girth: 1.22, accessories: ['bucketHat'] },
      { id: 'bounce', name: 'BOUNCE', skin: '#f6c8a6', hair: '#d9b160', hairStyle: 'tousled', speed: 5, power: 2, skill: 3, starSkill: 'zigzag', height: 0.78, girth: 0.84, accessories: ['glasses', 'scarf'] },
    ],
  },
];

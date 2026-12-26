export type StarSkill = 'comet' | 'phantom' | 'splitter' | 'quake' | 'zigzag';
export type HairStyle = 'crop' | 'tousled' | 'quiff' | 'swept';
export type Beard = 'none' | 'stubble' | 'full';
export type Accessory = 'crown' | 'bucketHat' | 'glasses' | 'scarf';

export interface Character {
  id: string;
  name: string;
  /** On the back of the shirt. */
  number: number;
  skin: string;
  hair: string;
  /** Colour of the irises. */
  eyes: string;
  hairStyle: HairStyle;
  /** Each stat runs from 1 to 5. */
  speed: number;
  power: number;
  skill: number;
  starSkill: StarSkill;
  /** Multiples of an average player; all default to 1. */
  height?: number;
  girth?: number;
  headSize?: number;
  eyeSize?: number;
  browSize?: number;
  /** 0 is an egg-shaped face, 1.5 a square one. */
  jaw?: number;
  sleeves?: 'short' | 'rolled';
  beard?: Beard;
  accessories?: readonly Accessory[];
  boots?: string;
  soles?: string;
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
    kit: { shirt: '#aa315f', trim: '#f7ecd8', shorts: '#5c1838', pattern: 'hoops' },
    keeperKit: { shirt: '#f2c230', trim: '#5c1838', shorts: '#3a2a10' },
    squad: [
      { id: 'scruff', eyes: '#a87a2c', jaw: 0.6, browSize: 1.05, name: 'SCRUFF', number: 10, skin: '#eebb98', hair: '#6b4226', hairStyle: 'tousled', speed: 3, power: 3, skill: 4, starSkill: 'splitter', beard: 'full', accessories: ['crown'] },
      { id: 'gravy', eyes: '#8a7426', jaw: 1.3, browSize: 1.45, sleeves: 'rolled', name: 'GRAVY', number: 4, skin: '#f0bd9c', hair: '#4a2f1e', hairStyle: 'quiff', speed: 2, power: 5, skill: 3, starSkill: 'quake', girth: 1.38, beard: 'stubble' },
      { id: 'dash', eyes: '#8a5a22', jaw: 0.6, headSize: 1.04, eyeSize: 1.2, browSize: 0.8, name: 'DASH', number: 7, skin: '#f8cdb0', hair: '#dcc588', hairStyle: 'crop', speed: 5, power: 2, skill: 3, starSkill: 'zigzag', height: 0.74, girth: 0.82, boots: '#ffd21f', soles: '#efe6d2' },
    ],
  },
  {
    id: 'crashers', name: 'GATE CRASHERS', shortName: 'CRA',
    kit: { shirt: '#107178', trim: '#f4f1e8', shorts: '#1e2f86', pattern: 'sash' },
    keeperKit: { shirt: '#ff8a3c', trim: '#1e2f86', shorts: '#26305e' },
    squad: [
      { id: 'stilts', eyes: '#3f86c4', jaw: 0.3, headSize: 0.9, eyeSize: 0.95, browSize: 0.95, name: 'STILTS', number: 9, skin: '#f3c3a4', hair: '#5f3d22', hairStyle: 'swept', speed: 3, power: 3, skill: 4, starSkill: 'comet', height: 1.42, girth: 0.86 },
      { id: 'wily', eyes: '#8a6428', jaw: 1.1, browSize: 1.35, name: 'WILY', number: 8, skin: '#f9cdb8', hair: '#c9ccd0', hairStyle: 'crop', speed: 2, power: 4, skill: 4, starSkill: 'phantom', girth: 1.22, accessories: ['bucketHat'] },
      { id: 'bounce', eyes: '#9a6a28', jaw: 0.45, eyeSize: 1.2, browSize: 0.8, name: 'BOUNCE', number: 11, skin: '#f6c8a6', hair: '#c39a55', hairStyle: 'tousled', speed: 5, power: 2, skill: 3, starSkill: 'zigzag', height: 0.78, girth: 0.84, accessories: ['glasses', 'scarf'] },
    ],
  },
];

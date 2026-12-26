export type StarSkill = 'comet' | 'phantom' | 'splitter' | 'quake' | 'zigzag';
export type HairStyle = 'mohawk' | 'afro' | 'bald' | 'long' | 'cap' | 'spikes' | 'bun' | 'headband'
  | 'crop' | 'tousled' | 'swept';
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
  keeper: Character;
}

export const STAR_SKILL_INFO: Record<StarSkill, { name: string; blurb: string }> = {
  comet: { name: 'COMET CURL', blurb: 'A BURNING BANANA SHOT' },
  phantom: { name: 'PHANTOM', blurb: 'THE BALL VANISHES' },
  splitter: { name: 'TRIPLE TAKE', blurb: 'TWO OF THEM ARE FAKE' },
  quake: { name: 'QUAKE', blurb: 'FLOORS EVERYONE NEARBY' },
  zigzag: { name: 'LIVE WIRE', blurb: 'ZIGZAGS LIKE LIGHTNING' },
};

const keeper = (id: string, name: string, skin: string, hair: string, hairStyle: HairStyle): Character =>
  ({ id, name, skin, hair, hairStyle, speed: 3, power: 3, skill: 3, starSkill: 'comet' });

export const TEAMS: readonly Team[] = [
  {
    id: 'dynamos', name: 'DOCKSIDE DYNAMOS', shortName: 'DYN',
    kit: { shirt: '#e8372c', trim: '#ffe9c9', shorts: '#7d1420' },
    keeperKit: { shirt: '#f2c230', trim: '#3a2a10', shorts: '#3a2a10' },
    squad: [
      { id: 'brick', name: 'BRICK', skin: '#c98a5b', hair: '#2a1a14', hairStyle: 'bald', speed: 2, power: 5, skill: 2, starSkill: 'quake', girth: 1.35, beard: 'stubble' },
      { id: 'pepper', name: 'PEPPER', skin: '#f1bd91', hair: '#ff7a1f', hairStyle: 'mohawk', speed: 4, power: 3, skill: 3, starSkill: 'comet' },
      { id: 'tugboat', name: 'TUGBOAT', skin: '#7a4a2e', hair: '#f5f0e0', hairStyle: 'cap', speed: 3, power: 4, skill: 3, starSkill: 'splitter', girth: 1.2 },
    ],
    keeper: keeper('anchor', 'ANCHOR', '#e6a97c', '#5a3420', 'headband'),
  },
  {
    id: 'volts', name: 'VOLT CITY', shortName: 'VLT',
    kit: { shirt: '#2f6bff', trim: '#ffe14a', shorts: '#14287a' },
    keeperKit: { shirt: '#ff8ad0', trim: '#5a1450', shorts: '#5a1450' },
    squad: [
      { id: 'zap', name: 'ZAP', skin: '#ffd2ad', hair: '#ffe14a', hairStyle: 'spikes', speed: 5, power: 2, skill: 3, starSkill: 'zigzag', height: 0.92, girth: 0.88 },
      { id: 'ohmega', name: 'OHMEGA', skin: '#5b3524', hair: '#1a1220', hairStyle: 'afro', speed: 3, power: 3, skill: 4, starSkill: 'splitter' },
      { id: 'static', name: 'STATIC', skin: '#d99b6c', hair: '#b8f3ff', hairStyle: 'long', speed: 4, power: 2, skill: 4, starSkill: 'phantom' },
    ],
    keeper: keeper('fuse', 'FUSE', '#a86a43', '#2a1a14', 'bun'),
  },
  {
    id: 'llamas', name: 'LAVA LLAMAS', shortName: 'LAV',
    kit: { shirt: '#ff8a1f', trim: '#4a1230', shorts: '#4a1230' },
    keeperKit: { shirt: '#49c6b1', trim: '#0f3d3a', shorts: '#0f3d3a' },
    squad: [
      { id: 'magma', name: 'MAGMA', skin: '#8c5535', hair: '#e8372c', hairStyle: 'long', speed: 3, power: 4, skill: 3, starSkill: 'comet' },
      { id: 'spitz', name: 'SPITZ', skin: '#ffd2ad', hair: '#fff3e0', hairStyle: 'afro', speed: 4, power: 2, skill: 4, starSkill: 'zigzag' },
      { id: 'cinder', name: 'CINDER', skin: '#5b3524', hair: '#ff8a1f', hairStyle: 'bun', speed: 4, power: 3, skill: 3, starSkill: 'quake' },
    ],
    keeper: keeper('crater', 'CRATER', '#c98a5b', '#4a1230', 'mohawk'),
  },
  {
    id: 'mob', name: 'MIDNIGHT MOB', shortName: 'MOB',
    kit: { shirt: '#6f3fd1', trim: '#7dffb0', shorts: '#1c1236' },
    keeperKit: { shirt: '#dfe4f2', trim: '#1c1236', shorts: '#59607a' },
    squad: [
      { id: 'hex', name: 'HEX', skin: '#e6a97c', hair: '#7dffb0', hairStyle: 'spikes', speed: 3, power: 2, skill: 5, starSkill: 'phantom' },
      { id: 'grim', name: 'GRIM', skin: '#ffd2ad', hair: '#1a1220', hairStyle: 'headband', speed: 2, power: 5, skill: 3, starSkill: 'quake', height: 1.12, girth: 1.3 },
      { id: 'moth', name: 'MOTH', skin: '#7a4a2e', hair: '#dfe4f2', hairStyle: 'bun', speed: 5, power: 2, skill: 3, starSkill: 'splitter', height: 0.86, girth: 0.88 },
    ],
    keeper: keeper('crypt', 'CRYPT', '#d99b6c', '#1a1220', 'cap'),
  },
  {
    id: 'hoppers', name: 'HEDGE HOPPERS', shortName: 'HOP',
    kit: { shirt: '#c93a72', trim: '#f7ecd8', shorts: '#5c1838', pattern: 'hoops' },
    keeperKit: { shirt: '#f2c230', trim: '#5c1838', shorts: '#3a2a10' },
    squad: [
      { id: 'scruff', name: 'SCRUFF', skin: '#eebb98', hair: '#6b4226', hairStyle: 'tousled', speed: 3, power: 3, skill: 4, starSkill: 'splitter', beard: 'full', accessories: ['crown'] },
      { id: 'gravy', name: 'GRAVY', skin: '#f0bd9c', hair: '#3d2617', hairStyle: 'swept', speed: 2, power: 5, skill: 3, starSkill: 'quake', girth: 1.38, beard: 'stubble' },
      { id: 'dash', name: 'DASH', skin: '#f8cdb0', hair: '#ecd58c', hairStyle: 'crop', speed: 5, power: 2, skill: 3, starSkill: 'zigzag', height: 0.74, girth: 0.82, boots: '#ffd21f' },
    ],
    keeper: { ...keeper('mower', 'MOWER', '#e6a97c', '#8a5a2e', 'cap'), girth: 1.15 },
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
    keeper: { ...keeper('latch', 'LATCH', '#c98a5b', '#2a1a14', 'spikes'), height: 1.1 },
  },
];

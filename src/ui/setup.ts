import { TEAMS, type Team } from '../data/teams.ts';
import type { Difficulty, MatchRules, MatchSetup, TeamSide } from '../sim/types.ts';

interface ModeOption { name: string; controllerSides: readonly TeamSide[] }
interface RuleOption { name: string; rules: MatchRules }

export const MODES: readonly ModeOption[] = [
  { name: '1 PLAYER', controllerSides: ['home'] },
  { name: '2P VERSUS', controllerSides: ['home', 'away'] },
  { name: '2P CO-OP', controllerSides: ['home', 'home'] },
  { name: 'WATCH CPU', controllerSides: [] },
];
export const RULES: readonly RuleOption[] = [
  { name: 'FIRST TO 5', rules: { goalsToWin: 5, duration: Infinity } },
  { name: 'FIRST TO 3', rules: { goalsToWin: 3, duration: Infinity } },
  { name: '3 MINUTES', rules: { goalsToWin: Infinity, duration: 180 } },
];
export const DIFFICULTIES: readonly Difficulty[] = ['rookie', 'pro', 'legend'];

/** Each choice is an index into its option list, which makes it easy to save. */
export interface Choices { mode: number; home: number; away: number; rules: number; difficulty: number }
export type ChoiceKey = keyof Choices;

const OPTION_COUNTS: Record<ChoiceKey, number> = {
  mode: MODES.length, home: TEAMS.length, away: TEAMS.length, rules: RULES.length, difficulty: DIFFICULTIES.length,
};
const DEFAULTS: Choices = { mode: 0, home: 0, away: 1, rules: 0, difficulty: 0 };
const STORAGE_KEY = 'battle-ball-choices-3d';

export function changeChoice(choices: Choices, key: ChoiceKey, step: number): void {
  const count = OPTION_COUNTS[key];
  const previous = choices[key];
  choices[key] = (previous + step + count) % count;
  if (choices.home !== choices.away) return;
  // Picking the other side's team swaps the two over.
  if (key === 'home') choices.away = previous;
  else choices.home = previous;
}

export const needsTwoPeople = ({ mode }: Choices): boolean => MODES[mode]!.controllerSides.length > 1;
export const homeTeam = (choices: Choices): Team => TEAMS[choices.home]!;
export const awayTeam = (choices: Choices): Team => TEAMS[choices.away]!;

export const toMatchSetup = (choices: Choices, seed: number): MatchSetup => ({
  home: homeTeam(choices), away: awayTeam(choices),
  controllerSides: MODES[choices.mode]!.controllerSides, rules: RULES[choices.rules]!.rules,
  difficulty: DIFFICULTIES[choices.difficulty]!, seed,
});

export function loadChoices(): Choices {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Choices>;
    const isValid = (key: ChoiceKey): boolean => Number.isInteger(saved[key]) && saved[key]! >= 0 && saved[key]! < OPTION_COUNTS[key];
    const keys = Object.keys(DEFAULTS) as ChoiceKey[];
    return keys.every(isValid) && saved.home !== saved.away ? (saved as Choices) : { ...DEFAULTS };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveChoices(choices: Choices): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(choices));
  } catch (error) {
    console.info('Choices will not be remembered', error);
  }
}

import type { Vec } from '../core/vec.ts';
import type { Random } from '../core/random.ts';
import type { Character, StarSkill, Team } from '../data/teams.ts';

export type TeamSide = 'home' | 'away';
export type ItemKind = 'fireball' | 'titan' | 'shrink' | 'freeze' | 'slick' | 'magnet' | 'brick';
export type Difficulty = 'rookie' | 'pro' | 'legend';
export type Phase = 'kickoff' | 'play' | 'goal' | 'over';
export type Stance = 'active' | 'lunge' | 'slide' | 'recover' | 'down' | 'dive' | 'frozen';
export type ShotEffect = 'none' | 'fire' | StarSkill;

export interface PadState {
  move: Vec;
  pass: boolean;
  shoot: boolean;
  turbo: boolean;
  item: boolean;
}
export type Control = keyof PadState;

export type Command =
  | { kind: 'none' }
  | { kind: 'pass'; aim: Vec }
  | { kind: 'shoot'; charge: number; aimY: number }
  | { kind: 'hit' }
  | { kind: 'slide' }
  | { kind: 'item' };

export interface Intent { move: Vec; turbo: boolean; command: Command }

export interface Brain { thinkIn: number; windup: number; plannedCharge: number; plannedAimY: number }

export interface Player {
  id: number;
  side: TeamSide;
  squadIndex: number;
  /** True while this player is minding the goal; see goalkeeping.ts. */
  isKeeper: boolean;
  character: Character;
  position: Vec;
  velocity: Vec;
  facing: Vec;
  stance: Stance;
  stanceTime: number;
  protection: number;
  energy: number;
  isSprinting: boolean;
  charge: number;
  touchCooldown: number;
  possessionTime: number;
  titanTime: number;
  shrinkTime: number;
  magnetTime: number;
  brain: Brain;
  /** Number of the last shot this keeper has already saved or been beaten by. */
  judgedShot: number;
  /** Which of the three balls the keeper follows in a Triple Take: -1, 0 or 1. */
  splitGuess: number;
}

export interface Ball {
  position: Vec;
  height: number;
  velocity: Vec;
  climb: number;
  curl: number;
  ownerId: number | undefined;
  passTargetId: number | undefined;
  lastTouchSide: TeamSide | undefined;
  lastKickerId: number | undefined;
  isShot: boolean;
  shotNumber: number;
  saveDifficulty: number;
  effect: ShotEffect;
  flightTime: number;
  aftertouchTime: number;
  aftertouchPad: number | undefined;
}

export interface TeamStats { goals: number; shots: number; hits: number; saves: number }

export interface TeamState {
  side: TeamSide;
  team: Team;
  starMeter: number;
  item: ItemKind | undefined;
  hasFireball: boolean;
  brickTime: number;
  stats: TeamStats;
}

export interface Controller {
  side: TeamSide;
  playerId: number;
  previousPad: PadState;
  isCharging: boolean;
  charge: number;
}

export interface Crate { position: Vec; item: ItemKind; life: number }
export interface Slick { position: Vec; side: TeamSide; life: number }

export type EventKind =
  | 'whistle' | 'pass' | 'shot' | 'starShot' | 'bounce' | 'post' | 'hit' | 'whiff' | 'slide' | 'steal' | 'save' | 'gloves'
  | 'goal' | 'crate' | 'pickup' | 'itemUsed' | 'slip' | 'starReady' | 'goldenGoal' | 'matchOver';

export interface MatchEvent {
  kind: EventKind;
  at: Vec;
  side?: TeamSide;
  playerId?: number;
  item?: ItemKind;
  strength?: number;
}

export interface MatchRules { goalsToWin: number; duration: number }

export interface MatchSetup {
  home: Team;
  away: Team;
  controllerSides: readonly TeamSide[];
  rules: MatchRules;
  difficulty: Difficulty;
  seed: number;
}

export interface Match {
  players: Player[];
  ball: Ball;
  teams: Record<TeamSide, TeamState>;
  controllers: Controller[];
  crates: Crate[];
  slicks: Slick[];
  nextCrateIn: number;
  phase: Phase;
  phaseTime: number;
  timeLeft: number;
  isGoldenGoal: boolean;
  elapsed: number;
  lastScorerId: number | undefined;
  lastScoringSide: TeamSide | undefined;
  rules: MatchRules;
  difficulty: Difficulty;
  random: Random;
  /** What happened during the latest step; audio and visual effects feed on it. */
  events: MatchEvent[];
}

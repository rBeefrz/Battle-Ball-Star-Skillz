import { Random } from '../core/random.ts';
import { vec } from '../core/vec.ts';
import type { Character } from '../data/teams.ts';
import { decideIntent } from './ai.ts';
import { settleInNet, stepBall } from './ball.ts';
import { resolveContacts, startBarge, startSlide } from './contact.ts';
import { controllerOf, createControllers, followBall, IDLE_PAD, readController } from './controllers.ts';
import { stepItems, useItem } from './items.ts';
import { assignKeepers, mustGuardGoal } from './goalkeeping.ts';
import { assistKeeper, diveAcross, stepKeeper } from './keeper.ts';
import { choosePassTarget, passTo, shoot } from './kicking.ts';
import { advance, steer, tickTimers } from './movement.ts';
import { addStarPower, attackDirection, emit, hasBall, isOnFeet, opposite } from './queries.ts';
import type { Ball, Command, Intent, Match, MatchSetup, PadState, Phase, Player, TeamSide, TeamState } from './types.ts';
import { ITEM, PITCH, STEP, TIMING } from './tuning.ts';

const SIDES: readonly TeamSide[] = ['home', 'away'];

/** Kick-off spots for the attacking-right team, as fractions of half the pitch. */
const FORMATION = [vec(-0.16, 0), vec(-0.4, -0.55), vec(-0.4, 0.55)];
const DROP_HEIGHT = 120;
const DROP_DRIFT = 26;

export function createMatch(setup: MatchSetup): Match {
  const match: Match = {
    players: SIDES.flatMap((side) => createSquad(side, setup)),
    ball: createBall(),
    teams: { home: createTeamState('home', setup), away: createTeamState('away', setup) },
    controllers: [],
    crates: [], slicks: [], nextCrateIn: ITEM.firstSpawn,
    phase: 'kickoff', phaseTime: TIMING.kickoff,
    timeLeft: setup.rules.duration, isGoldenGoal: false, elapsed: 0,
    lastScorerId: undefined, lastScoringSide: undefined,
    rules: setup.rules, difficulty: setup.difficulty,
    random: new Random(setup.seed), events: [],
  };
  match.players.forEach((player, index) => { player.id = index; });
  match.controllers = createControllers(setup.controllerSides, match);
  lineUp(match);
  return match;
}

function createSquad(side: TeamSide, setup: MatchSetup): Player[] {
  const team = setup[side];
  return team.squad.map((character, squadIndex) => createPlayer(character, side, squadIndex));
}

function createPlayer(character: Character, side: TeamSide, squadIndex: number): Player {
  return {
    id: 0, side, squadIndex, isKeeper: false, character,
    position: vec(0, 0), velocity: vec(0, 0), facing: vec(attackDirection(side), 0),
    stance: 'active', stanceTime: 0, protection: 0, energy: 1, isSprinting: false, charge: 0,
    touchCooldown: 0, possessionTime: 0, titanTime: 0, shrinkTime: 0, magnetTime: 0,
    brain: { thinkIn: 0, windup: 0, plannedCharge: 0, plannedAimY: 0 }, judgedShot: 0, splitGuess: 0,
  };
}

const createBall = (): Ball => ({
  position: vec(0, 0), height: DROP_HEIGHT, velocity: vec(0, 0), climb: 0, curl: 0,
  ownerId: undefined, passTargetId: undefined, lastTouchSide: undefined, lastKickerId: undefined,
  isShot: false, shotNumber: 0, saveDifficulty: 0, effect: 'none', flightTime: 0,
  aftertouchTime: 0, aftertouchPad: undefined,
});

const createTeamState = (side: TeamSide, setup: MatchSetup): TeamState => ({
  side, team: setup[side], starMeter: 0, item: undefined, hasFireball: false, brickTime: 0,
  stats: { goals: 0, shots: 0, hits: 0, saves: 0 },
});

function lineUp(match: Match): void {
  for (const player of match.players) {
    const forward = attackDirection(player.side);
    const spot = FORMATION[player.squadIndex]!;
    player.position = vec(spot.x * forward * PITCH.halfLength, spot.y * PITCH.halfWidth);
    player.isKeeper = false;
    player.velocity = vec(0, 0);
    player.facing = vec(forward, 0);
    player.stance = 'active';
    player.stanceTime = 0;
    player.charge = 0;
    player.brain.windup = 0;
    player.energy = 1;
  }
  match.ball = { ...createBall(), shotNumber: match.ball.shotNumber };
}

function enterPhase(match: Match, phase: Phase, duration: number): void {
  match.phase = phase;
  match.phaseTime = duration;
}

const STEP_PHASE: Record<Phase, (match: Match, pads: readonly PadState[]) => void> = {
  kickoff: stepKickoff,
  play: stepPlay,
  goal: stepGoalCelebration,
  over: () => {},
};

/** Advances the match by one fixed 1/60 s step. `pads` lines up with `match.controllers`. */
export function stepMatch(match: Match, pads: readonly PadState[]): void {
  match.events = [];
  match.phaseTime -= STEP;
  STEP_PHASE[match.phase](match, pads);
}

function stepKickoff(match: Match): void {
  if (match.phaseTime > 0) return;
  if (match.lastScoringSide) match.ball.velocity.x = attackDirection(match.lastScoringSide) * DROP_DRIFT;
  enterPhase(match, 'play', 0);
  emit(match, { kind: 'whistle', at: match.ball.position });
}

function stepPlay(match: Match, pads: readonly PadState[]): void {
  match.elapsed += STEP;
  match.players.forEach(tickTimers);
  assignKeepers(match);
  followBall(match);
  for (const player of match.players) {
    stepPlayer(match, player, pads);
    advance(player);
  }
  resolveContacts(match);
  const scoringSide = stepBall(match, pads);
  stepItems(match);
  SIDES.forEach((side) => addStarPower(match, side, 'perSecond', STEP));
  if (scoringSide) scoreGoal(match, scoringSide);
  else runClock(match);
}

function stepPlayer(match: Match, player: Player, pads: readonly PadState[]): void {
  const isSteered = controllerOf(match, player.id) !== undefined;
  if (player.isKeeper && !isSteered && mustGuardGoal(match, player.side)) return stepKeeper(match, player);
  followIntent(match, player, pads);
  if (player.isKeeper) assistKeeper(match, player);
}

function followIntent(match: Match, player: Player, pads: readonly PadState[]): void {
  const intent = intentFor(match, player, pads);
  steer(match, player, intent);
  if (isOnFeet(player)) obey(match, player, intent.command);
}

function intentFor(match: Match, player: Player, pads: readonly PadState[]): Intent {
  const controller = controllerOf(match, player.id);
  if (!controller) return decideIntent(match, player);
  return readController(match, controller, pads[match.controllers.indexOf(controller)] ?? IDLE_PAD);
}

function obey(match: Match, player: Player, command: Command): void {
  switch (command.kind) {
    case 'none': return;
    case 'hit': return player.isKeeper ? diveAcross(match, player) : startBarge(match, player);
    case 'slide': return player.isKeeper ? diveAcross(match, player) : startSlide(match, player);
    case 'item': return useItem(match, player);
    case 'shoot': return shoot(match, player, command.charge, command.aimY);
    case 'pass':
      if (hasBall(match, player)) passTo(match, player, choosePassTarget(match, player, command.aim));
  }
}

function scoreGoal(match: Match, side: TeamSide): void {
  const { ball } = match;
  const scorerId = ball.ownerId ?? ball.lastKickerId;
  match.teams[side].stats.goals += 1;
  match.lastScoringSide = side;
  match.lastScorerId = scorerId;
  ball.ownerId = undefined;
  addStarPower(match, opposite(side), 'conceded');
  for (const player of match.players) player.velocity = vec(0, 0);
  enterPhase(match, 'goal', TIMING.goal);
  emit(match, { kind: 'goal', at: ball.position, side, ...(scorerId === undefined ? {} : { playerId: scorerId }) });
}

function stepGoalCelebration(match: Match): void {
  settleInNet(match);
  if (match.phaseTime > 0) return;
  if (hasWinner(match)) return finish(match);
  lineUp(match);
  enterPhase(match, 'kickoff', TIMING.kickoff);
}

function hasWinner(match: Match): boolean {
  const { home, away } = match.teams;
  if (match.isGoldenGoal) return true;
  return Math.max(home.stats.goals, away.stats.goals) >= match.rules.goalsToWin;
}

function runClock(match: Match): void {
  if (match.isGoldenGoal) return;
  match.timeLeft = Math.max(0, match.timeLeft - STEP);
  if (match.timeLeft > 0) return;
  if (match.teams.home.stats.goals !== match.teams.away.stats.goals) return finish(match);
  match.isGoldenGoal = true;
  emit(match, { kind: 'goldenGoal', at: match.ball.position });
}

function finish(match: Match): void {
  enterPhase(match, 'over', TIMING.over);
  emit(match, { kind: 'matchOver', at: match.ball.position });
}

import { type Vec } from '../core/vec.ts';
import { BALL } from './tuning.ts';
import type { Match, Player } from './types.ts';
import { addStarPower, emit } from './queries.ts';

export function clearFlight(match: Match): void {
  const { ball } = match;
  ball.isShot = false;
  ball.effect = 'none';
  ball.curl = 0;
  ball.passTargetId = undefined;
  ball.aftertouchTime = 0;
  ball.aftertouchPad = undefined;
}

export function takeBall(match: Match, player: Player): void {
  const { ball } = match;
  const isOwnPass = ball.passTargetId === player.id && ball.lastTouchSide === player.side;
  const isTurnover = ball.lastTouchSide !== undefined && ball.lastTouchSide !== player.side;
  if (isOwnPass) addStarPower(match, player.side, 'completedPass');
  if (isTurnover && !player.isKeeper) {
    addStarPower(match, player.side, 'steal');
    emit(match, { kind: 'steal', at: player.position, side: player.side });
  }
  clearFlight(match);
  ball.ownerId = player.id;
  ball.lastTouchSide = player.side;
  ball.height = 0;
  ball.climb = 0;
  player.possessionTime = 0;
  player.brain.windup = 0;
  player.brain.thinkIn = 0.15;
}

export interface Release { velocity: Vec; climb: number }

export function releaseBall(match: Match, kicker: Player, { velocity, climb }: Release): void {
  const { ball } = match;
  clearFlight(match);
  ball.ownerId = undefined;
  ball.lastTouchSide = kicker.side;
  ball.lastKickerId = kicker.id;
  ball.velocity = { ...velocity };
  ball.climb = climb;
  ball.flightTime = 0;
  kicker.touchCooldown = BALL.kickerCooldown;
  kicker.charge = 0;
}

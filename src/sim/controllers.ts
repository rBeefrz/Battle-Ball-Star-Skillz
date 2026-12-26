import { magnitude, vec } from '../core/vec.ts';
import { aimYFromFacing } from './kicking.ts';
import { ballOwner, hasBall, isOnFeet, playerById, sortByDistance, squadOf } from './queries.ts';
import type { Command, Controller, Intent, Match, PadState, TeamSide } from './types.ts';
import { SHOT, STEP } from './tuning.ts';

export const IDLE_PAD: PadState = { move: vec(0, 0), pass: false, shoot: false, turbo: false, item: false };

export function createControllers(sides: readonly TeamSide[], match: Match): Controller[] {
  const controllers: Controller[] = [];
  for (const side of sides) {
    const taken = controllers.map((controller) => controller.playerId);
    const free = squadOf(match, side).find((player) => !taken.includes(player.id));
    if (!free) throw new Error(`No free ${side} player for controller ${controllers.length + 1}`);
    controllers.push({ side, playerId: free.id, previousPad: IDLE_PAD, isCharging: false, charge: 0 });
  }
  return controllers;
}

export const controllerOf = (match: Match, playerId: number): Controller | undefined =>
  match.controllers.find((controller) => controller.playerId === playerId);

/** Control follows the ball: whoever has it, or is about to receive it, is the one you steer. */
export function followBall(match: Match): void {
  const wantedId = match.ball.ownerId ?? match.ball.passTargetId;
  if (wantedId === undefined) return;
  const wanted = playerById(match, wantedId);
  if (controllerOf(match, wantedId)) return;
  const candidates = match.controllers.filter((controller) => controller.side === wanted.side);
  const passerFirst = candidates.find((controller) => controller.playerId === match.ball.lastKickerId);
  const controller = passerFirst ?? candidates[0];
  if (controller) controller.playerId = wantedId;
}

export function readController(match: Match, controller: Controller, pad: PadState): Intent {
  const command = readCommand(match, controller, pad);
  playerById(match, controller.playerId).charge = controller.charge;
  controller.previousPad = { ...pad, move: { ...pad.move } };
  return { move: pad.move, turbo: pad.turbo, command };
}

function readCommand(match: Match, controller: Controller, pad: PadState): Command {
  const { previousPad } = controller;
  const player = playerById(match, controller.playerId);
  if (pad.item && !previousPad.item) return { kind: 'item' };
  if (pad.pass && !previousPad.pass) {
    if (hasBall(match, player)) {
      stopCharging(controller);
      return { kind: 'pass', aim: pad.move };
    }
    if (ballOwner(match)?.side !== controller.side) switchPlayer(match, controller);
    return { kind: 'none' };
  }
  return readShootButton(match, controller, pad);
}

function readShootButton(match: Match, controller: Controller, pad: PadState): Command {
  const isPressed = pad.shoot && !controller.previousPad.shoot;
  const canCharge = sideControlsBall(match, controller.side);
  if (isPressed && !canCharge) return { kind: playerById(match, controller.playerId).isSprinting ? 'slide' : 'hit' };
  if (isPressed) controller.isCharging = true;
  if (!canCharge) stopCharging(controller);
  if (!controller.isCharging) return { kind: 'none' };
  if (pad.shoot) {
    controller.charge = Math.min(1, controller.charge + STEP / SHOT.chargeTime);
    return { kind: 'none' };
  }
  return releaseShot(match, controller, pad);
}

function releaseShot(match: Match, controller: Controller, pad: PadState): Command {
  const player = playerById(match, controller.playerId);
  const charge = Math.max(SHOT.quickestCharge, controller.charge);
  stopCharging(controller);
  if (!hasBall(match, player)) return { kind: 'none' };
  const aimY = magnitude(pad.move) > 0.2 ? pad.move.y : aimYFromFacing(player);
  return { kind: 'shoot', charge, aimY };
}

function stopCharging(controller: Controller): void {
  controller.isCharging = false;
  controller.charge = 0;
}

/** True when shooting makes sense: the side has the ball, or a pass on its way. */
export function sideControlsBall(match: Match, side: TeamSide): boolean {
  const owner = ballOwner(match);
  if (owner) return owner.side === side;
  return match.ball.passTargetId !== undefined && match.ball.lastTouchSide === side;
}

function switchPlayer(match: Match, controller: Controller): void {
  const candidates = squadOf(match, controller.side)
    .filter((player) => player.id !== controller.playerId && isOnFeet(player) && !controllerOf(match, player.id));
  const [nearest] = sortByDistance(candidates, match.ball.position);
  if (!nearest) return;
  playerById(match, controller.playerId).charge = 0;
  controller.playerId = nearest.id;
}

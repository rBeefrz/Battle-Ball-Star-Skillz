import { add, clamp, distance, magnitude, normalize, scale, subtract, type Vec } from '../core/vec.ts';
import { clearFlight, takeBall } from './possession.ts';
import { attackDirection, ballOwner, bodyScale, emit, opposite } from './queries.ts';
import type { Match, PadState, Player, TeamSide } from './types.ts';
import { BALL, GOAL, ITEM, PITCH, SHOT, STAR_SHOT, STEP } from './tuning.ts';

const POST_TOLERANCE = 7;

/** Moves the ball one step and reports which side scored, if any. */
export function stepBall(match: Match, pads: readonly PadState[]): TeamSide | undefined {
  const owner = ballOwner(match);
  if (owner) return carry(match, owner);
  bendInFlight(match, pads);
  attractToMagnets(match);
  fall(match);
  match.ball.position = add(match.ball.position, scale(match.ball.velocity, STEP));
  match.ball.flightTime += STEP;
  bounceOffSideBoards(match);
  const scoringSide = crossGoalLine(match);
  if (!scoringSide) controlLooseBall(match);
  return scoringSide;
}

function carry(match: Match, owner: Player): TeamSide | undefined {
  const { ball } = match;
  const reach = BALL.dribbleDistance * bodyScale(owner);
  const target = add(owner.position, scale(owner.facing, reach));
  const follow = Math.min(1, BALL.dribbleFollow * STEP);
  ball.position = add(ball.position, scale(subtract(target, ball.position), follow));
  ball.position.y = clamp(ball.position.y, 4 - PITCH.halfWidth, PITCH.halfWidth - 4);
  ball.velocity = { ...owner.velocity };
  ball.height = owner.isKeeper ? 12 : 0;
  if (owner.isKeeper) {
    ball.position.x = clamp(ball.position.x, 4 - PITCH.halfLength, PITCH.halfLength - 4);
    return undefined;
  }
  return crossGoalLine(match);
}

function bendInFlight(match: Match, pads: readonly PadState[]): void {
  const { ball } = match;
  ball.velocity.y += ball.curl * STEP;
  if (ball.effect === 'zigzag') {
    ball.position.y += Math.cos(ball.flightTime * STAR_SHOT.zigzagRate) * STAR_SHOT.zigzagSwing * STEP;
  }
  const pad = ball.aftertouchPad === undefined ? undefined : pads[ball.aftertouchPad];
  if (!pad || ball.aftertouchTime <= 0) return;
  ball.aftertouchTime -= STEP;
  ball.velocity.y += pad.move.y * SHOT.aftertouchCurl * STEP;
  ball.climb -= pad.move.x * Math.sign(ball.velocity.x) * SHOT.aftertouchLift * STEP;
}

function attractToMagnets(match: Match): void {
  const { ball } = match;
  for (const player of match.players) {
    if (player.magnetTime <= 0 || player.touchCooldown > 0) continue;
    if (distance(player.position, ball.position) > ITEM.magnetRadius) continue;
    const pull = scale(normalize(subtract(player.position, ball.position)), ITEM.magnetPull * STEP);
    ball.velocity = add(scale(ball.velocity, 0.97), pull);
  }
}

const fliesFlat = (match: Match): boolean => match.ball.isShot && match.ball.effect !== 'none';

function fall(match: Match): void {
  const { ball } = match;
  if (fliesFlat(match)) return;
  const drag = ball.height > 1 ? BALL.airDrag : BALL.groundDrag;
  ball.velocity = scale(ball.velocity, Math.exp(-drag * STEP));
  ball.climb -= BALL.gravity * STEP;
  ball.height += ball.climb * STEP;
  if (ball.height > 0) return;
  ball.height = 0;
  ball.climb = -ball.climb > BALL.restClimb ? -ball.climb * BALL.bounce : 0;
}

function bounceOffSideBoards(match: Match): void {
  const { ball } = match;
  if (Math.abs(ball.position.y) <= PITCH.halfWidth) return;
  ball.position.y = Math.sign(ball.position.y) * PITCH.halfWidth;
  ball.velocity.y *= -BALL.wallBounce;
  ball.curl = 0;
  emit(match, { kind: 'bounce', at: ball.position, strength: Math.abs(ball.velocity.y) / 400 });
}

function crossGoalLine(match: Match): TeamSide | undefined {
  const { ball } = match;
  if (Math.abs(ball.position.x) <= PITCH.halfLength) return undefined;
  const attackers: TeamSide = ball.position.x > 0 ? 'home' : 'away';
  const isBricked = match.teams[opposite(attackers)].brickTime > 0;
  const isInMouth = Math.abs(ball.position.y) < GOAL.halfMouth && ball.height < GOAL.height;
  if (isInMouth && !isBricked) return attackers;
  bounceOffEndBoards(match, attackers);
  return undefined;
}

function bounceOffEndBoards(match: Match, attackers: TeamSide): void {
  const { ball } = match;
  const hitPost = Math.abs(Math.abs(ball.position.y) - GOAL.halfMouth) < POST_TOLERANCE && ball.height < GOAL.height;
  ball.position.x = attackDirection(attackers) * PITCH.halfLength;
  ball.velocity.x *= -BALL.wallBounce;
  if (ball.ownerId !== undefined) return;
  clearFlight(match);
  emit(match, { kind: hitPost ? 'post' : 'bounce', at: ball.position, strength: Math.abs(ball.velocity.x) / 400 });
}

function controlLooseBall(match: Match): void {
  const { ball } = match;
  if (ball.height > BALL.controlHeight) return;
  const contender = match.players
    .filter((player) => canTouch(match, player))
    .sort((a, b) => distance(a.position, ball.position) - distance(b.position, ball.position))[0];
  if (!contender) return;
  if (isFastShot(match)) blockShot(match, contender);
  else takeBall(match, contender);
}

function canTouch(match: Match, player: Player): boolean {
  const { ball } = match;
  if (player.touchCooldown > 0) return false;
  if (player.stance !== 'active' && player.stance !== 'lunge') return false;
  const radius = player.isKeeper ? BALL.keeperControlRadius : BALL.controlRadius * bodyScale(player);
  if (distance(player.position, ball.position) > radius) return false;
  if (!isFastShot(match)) return true;
  // Keepers judge shots in keeper.ts; team-mates let them fly by and nobody blocks a star shot.
  return !player.isKeeper && player.side !== ball.lastTouchSide && ball.effect === 'none';
}

const isFastShot = (match: Match): boolean =>
  match.ball.isShot && magnitude(match.ball.velocity) > BALL.looseShotSpeed;

function blockShot(match: Match, blocker: Player): void {
  deflect(match, blocker, BALL.blockDamping);
  emit(match, { kind: 'bounce', at: match.ball.position, strength: 0.6 });
}

export function deflect(match: Match, body: Player, damping: number): void {
  const { ball } = match;
  const speed = magnitude(ball.velocity) * damping;
  const outward: Vec = normalize({ x: attackDirection(body.side), y: match.random.between(-1.4, 1.4) });
  clearFlight(match);
  ball.velocity = scale(outward, speed);
  ball.climb = match.random.between(40, 130);
  ball.lastTouchSide = body.side;
  body.touchCooldown = BALL.kickerCooldown;
}

/** After a goal the ball rattles around inside the net. */
export function settleInNet(match: Match): void {
  const { ball } = match;
  ball.velocity = scale(ball.velocity, 0.9);
  ball.climb -= BALL.gravity * STEP;
  ball.height = Math.max(0, ball.height + ball.climb * STEP);
  ball.position = add(ball.position, scale(ball.velocity, STEP));
  const deepest = PITCH.halfLength + GOAL.depth - 6;
  ball.position.x = Math.sign(ball.position.x) * clamp(Math.abs(ball.position.x), PITCH.halfLength + 5, deepest);
  ball.position.y = clamp(ball.position.y, 6 - GOAL.halfMouth, GOAL.halfMouth - 6);
}

import { clamp, distance, type Vec } from '../core/vec.ts';
import { playerById } from '../sim/queries.ts';
import type { Match } from '../sim/types.ts';

/** `room` is how much further back the camera goes for every step the players spread out. */
const SOLO = { nearest: 390, furthest: 540, room: 1.15, scrapSize: 60 };
/** With two people playing, the camera goes back further, and sooner, to keep them both in the picture. */
const SHARED = { furthest: 780, room: 2.2, towardsCamera: 0.85 };
/** The camera keeps this many of the players closest to the ball in the picture. */
const PLAYERS_IN_SHOT = 4;
const ZOOM_SPEED = { solo: 1.6, shared: 2.6 };

const isShared = ({ controllers }: Match): boolean => controllers.length > 1;

export const zoomSpeed = (match: Match): number => (isShared(match) ? ZOOM_SPEED.shared : ZOOM_SPEED.solo);

/** How far back the camera should be while it looks at `focus`. */
export function distanceToFit(match: Match, focus: Vec): number {
  const forAction = distanceForAction(match);
  if (!isShared(match)) return forAction;
  const forPeople = match.controllers.map(({ playerId }) => distanceForPerson(playerById(match, playerId).position, focus));
  return Math.min(SHARED.furthest, Math.max(forAction, ...forPeople));
}

/** Moves in on a scrap and backs off when play is spread out. */
function distanceForAction({ players, ball }: Match): number {
  const gaps = players.map(({ position }) => distance(position, ball.position)).sort((a, b) => a - b);
  return clamp(SOLO.nearest + (gaps[PLAYERS_IN_SHOT - 1]! - SOLO.scrapSize) * SOLO.room, SOLO.nearest, SOLO.furthest);
}

/** Somebody on the camera's side of the ball needs it further back than somebody on the far side. */
function distanceForPerson(position: Vec, focus: Vec): number {
  const [across, towards] = [position.x - focus.x, position.y - focus.y];
  return Math.max(Math.abs(across), Math.abs(towards)) * SHARED.room + towards * SHARED.towardsCamera;
}

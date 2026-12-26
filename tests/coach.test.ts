import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import type { Match } from '../src/sim/types.ts';
import { Coach } from '../src/ui/coach.ts';
import { stagedMatch } from './helpers.ts';

const labelOf = (pad: number, control: string): string => `${control}${pad + 1}`;
const ALREADY_MOVING = ['0-move', '1-move'];

function coachFor(match: Match, read: Set<string>): Coach {
  const coach = new Coach(read, labelOf);
  coach.update(match, 0);
  return coach;
}

/** Long enough for a tip to be read, and for the rest that follows it. */
function letTipPass(coach: Coach, match: Match): void {
  for (let second = 0; second < 8; second += 1) coach.update(match, 1);
}

describe('coach', () => {
  test('starts with how to move, using the names of the reader\'s own keys', () => {
    const tip = coachFor(stagedMatch({ controllerSides: ['home'] }), new Set()).tip;
    assert.match(tip!, /^move1 TO MOVE/);
  });

  test('never repeats a tip that has been read', () => {
    const match = stagedMatch({ controllerSides: ['home'] });
    const read = new Set<string>();
    const coach = coachFor(match, read);
    letTipPass(coach, match);
    assert.ok(read.has('0-move'));
    assert.equal(coach.tip, undefined);
  });

  test('a tip cut short by a goal comes back later', () => {
    const match = stagedMatch({ controllerSides: ['home'] });
    const coach = coachFor(match, new Set());
    match.phase = 'goal';
    coach.update(match, 1);
    assert.equal(coach.tip, undefined);
    match.phase = 'play';
    coach.update(match, 0);
    assert.match(coach.tip!, /TO MOVE/);
  });

  test('explains an item once the team has one', () => {
    const match = stagedMatch({ controllerSides: ['home'] });
    match.teams.home.item = 'magnet';
    assert.match(coachFor(match, new Set(ALREADY_MOVING)).tip!, /MAGNET! PRESS item1/);
  });

  test('explains tackling only when the other side has the ball', () => {
    const match = stagedMatch({ controllerSides: ['home'] });
    match.ball.ownerId = match.players.find(({ side }) => side === 'away')!.id;
    assert.match(coachFor(match, new Set(ALREADY_MOVING)).tip!, /TO BARGE/);
  });

  test('says who a tip is for when two people play', () => {
    const match = stagedMatch({ controllerSides: ['home', 'away'] });
    assert.match(coachFor(match, new Set(['0-move'])).tip!, /^P2: move2/);
  });

  test('stays quiet when nobody is playing', () => {
    assert.equal(coachFor(stagedMatch(), new Set()).tip, undefined);
  });
});

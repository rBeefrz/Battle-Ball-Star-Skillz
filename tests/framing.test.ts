import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { distanceToFit } from '../src/scene/framing.ts';
import type { TeamSide } from '../src/sim/types.ts';
import { stagedMatch } from './helpers.ts';

const AT_BALL = { x: 0, y: 0 };

/** The camera distance with everybody around the ball except the second home player, who is `away` from it. */
function distanceWithStraggler(controllerSides: TeamSide[], away: number): number {
  const match = stagedMatch({ controllerSides });
  match.players.forEach((player, index) => { player.position = { x: index * 8, y: 0 }; });
  match.players[1]!.position = { x: away, y: 0 };
  return distanceToFit(match, AT_BALL);
}

describe('camera', () => {
  test('one player far from the ball does not pull the camera back in a one-player game', () => {
    assert.equal(distanceWithStraggler(['home'], 300), distanceWithStraggler(['home'], 40));
  });

  test('two people sharing the screen are both kept in the picture', () => {
    assert.ok(distanceWithStraggler(['home', 'home'], 300) > distanceWithStraggler(['home', 'home'], 40));
  });

  test('the camera never backs off so far that everybody becomes tiny', () => {
    assert.equal(distanceWithStraggler(['home', 'home'], 850), distanceWithStraggler(['home', 'home'], 600));
  });
});

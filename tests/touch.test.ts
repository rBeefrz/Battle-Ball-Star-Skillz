import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { STICK, TOUCH_BUTTONS, TouchControls } from '../src/input/touch.ts';

const THUMB = 1;
const OTHER_THUMB = 2;
const START = { x: 120, y: 250 };

function pushStick(reach: number): TouchControls {
  const touch = new TouchControls(false);
  touch.press(THUMB, START);
  touch.drag(THUMB, { x: START.x + reach, y: START.y });
  return touch;
}

describe('touch controls', () => {
  test('the stick starts wherever the left thumb lands', () => {
    assert.deepEqual(pushStick(0).read().move, { x: 0, y: 0 });
    assert.equal(pushStick(STICK.radius).read().move.x, 1);
  });

  test('pushing the stick right out sprints', () => {
    assert.equal(pushStick(STICK.radius).read().turbo, false);
    assert.equal(pushStick(STICK.longest).read().turbo, true);
  });

  test('turning round is instant after pushing too far, because the stick follows the thumb', () => {
    const touch = pushStick(200);
    touch.drag(THUMB, { x: START.x + 200 - STICK.longest * 2, y: START.y });
    assert.equal(touch.read().move.x, -1);
  });

  test('both thumbs work at once', () => {
    const touch = pushStick(STICK.longest);
    touch.press(OTHER_THUMB, TOUCH_BUTTONS.shoot);
    assert.deepEqual({ ...touch.read(), move: 0 }, { move: 0, turbo: true, shoot: true, pass: false, item: false });
    touch.release(OTHER_THUMB);
    assert.equal(touch.read().shoot, false);
    assert.equal(touch.read().move.x, 1);
  });

  test('a near miss still presses the nearest button', () => {
    const touch = new TouchControls(false);
    touch.press(THUMB, { x: TOUCH_BUTTONS.pass.x - TOUCH_BUTTONS.pass.radius - 8, y: TOUCH_BUTTONS.pass.y });
    assert.equal(touch.read().pass, true);
  });
});

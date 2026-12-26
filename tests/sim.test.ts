import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { passTo, shoot } from '../src/sim/kicking.ts';
import { knockDown, startBarge, startSlide } from '../src/sim/contact.ts';
import { ITEM_KINDS, useItem } from '../src/sim/items.ts';
import { stepMatch } from '../src/sim/match.ts';
import { takeBall } from '../src/sim/possession.ts';
import { BODY, GOAL, PITCH } from '../src/sim/tuning.ts';
import type { Match, Player } from '../src/sim/types.ts';
import { distance } from '../src/core/vec.ts';
import { newMatch, pad, run, runUntil, stagedMatch } from './helpers.ts';

const HOME_STRIKER = 0;
const HOME_WINGER = 1;
const AWAY_STRIKER = 3;

function place(match: Match, id: number, x: number, y: number): Player {
  const player = match.players[id]!;
  player.position = { x, y };
  player.stance = 'active';
  player.stanceTime = 0;
  return player;
}

describe('match flow', () => {
  test('the same seed replays the same match', () => {
    const [first, second] = [newMatch({ seed: 7 }), newMatch({ seed: 7 })];
    run(first, 40);
    run(second, 40);
    assert.deepEqual(first.players, second.players);
    assert.deepEqual(first.ball, second.ball);
  });

  test('reaching the goal target ends the match', () => {
    const match = newMatch({ rules: { goalsToWin: 1, duration: Infinity } });
    runUntil(match, 'matchOver', 600);
    assert.equal(Math.max(match.teams.home.stats.goals, match.teams.away.stats.goals), 1);
  });

  test('a draw at full time goes to golden goal', () => {
    const match = newMatch({ rules: { goalsToWin: Infinity, duration: 0.5 } });
    runUntil(match, 'goldenGoal');
    runUntil(match, 'matchOver', 600);
    assert.notEqual(match.teams.home.stats.goals, match.teams.away.stats.goals);
  });

  test('nothing ever leaves the cage or becomes NaN', () => {
    for (let seed = 0; seed < 8; seed += 1) {
      const match = newMatch({ seed, difficulty: 'legend' });
      for (let step = 0; step < 60 * 90; step += 1) {
        stepMatch(match, []);
        const { position, height } = match.ball;
        assert.ok(Math.abs(position.x) <= PITCH.halfLength + GOAL.depth + 8, `ball x ${position.x}, seed ${seed}`);
        assert.ok(Math.abs(position.y) <= PITCH.halfWidth + 1, `ball y ${position.y}, seed ${seed}`);
        assert.ok(height >= 0 && height < 400, `ball height ${height}, seed ${seed}`);
        for (const player of match.players) assert.ok(Number.isFinite(player.position.x + player.position.y));
      }
    }
  });
});

describe('ball play', () => {
  test('a shot at an open goal scores for the shooter', () => {
    const match = stagedMatch();
    const shooter = place(match, HOME_STRIKER, 300, 0);
    takeBall(match, shooter);
    match.ball.position = { x: 312, y: 0 };
    shoot(match, shooter, 0.6, 0);
    const goal = runUntil(match, 'goal', 3);
    assert.equal(goal.side, 'home');
    assert.equal(goal.playerId, HOME_STRIKER);
  });

  test('a pass reaches its receiver', () => {
    const match = stagedMatch();
    const passer = place(match, HOME_STRIKER, -100, 0);
    const receiver = place(match, HOME_WINGER, 60, 80);
    takeBall(match, passer);
    match.ball.position = { x: -88, y: 0 };
    passTo(match, passer, receiver);
    const owners = new Set<number | undefined>();
    for (let step = 0; step < 60; step += 1) {
      run(match, 1 / 60);
      owners.add(match.ball.ownerId);
    }
    assert.ok(owners.has(HOME_WINGER));
  });

  test('a keeper throws the ball out over an opponent standing in the way', () => {
    const match = stagedMatch();
    const keeper = place(match, HOME_STRIKER, -430, 0);
    run(match, 0.05);
    const receiver = place(match, HOME_WINGER, keeper.position.x + 260, 0);
    const camper = place(match, AWAY_STRIKER, keeper.position.x + 32, 0);
    camper.velocity = { x: 0, y: 0 };
    takeBall(match, keeper);
    passTo(match, keeper, receiver);
    for (let step = 0; step < 90 && match.ball.ownerId === undefined; step += 1) {
      camper.position = { x: keeper.position.x + 32, y: 0 };
      stepMatch(match, []);
    }
    assert.equal(match.ball.ownerId, HOME_WINGER);
  });

  test('steering after the shot bends the ball', () => {
    const landingY = (steer: number): number => {
      const match = stagedMatch({ controllerSides: ['home'] });
      const shooter = place(match, HOME_STRIKER, 0, 0);
      takeBall(match, shooter);
      shoot(match, shooter, 0.6, 0);
      run(match, 0.5, [pad({ move: { x: 0, y: steer } })]);
      return match.ball.position.y;
    };
    assert.ok(landingY(1) - landingY(-1) > 40);
  });

  test('a bricked-up goal cannot be scored in', () => {
    const match = stagedMatch();
    match.teams.away.brickTime = 5;
    match.ball.position = { x: 400, y: 0 };
    match.ball.velocity = { x: 500, y: 0 };
    const events = run(match, 1);
    assert.ok(!events.some((event) => event.kind === 'goal'));
    assert.ok(match.ball.position.x < PITCH.halfLength);
  });
});

describe('going in goal', () => {
  test('nobody starts a match in goal', () => {
    assert.ok(newMatch().players.every((player) => !player.isKeeper));
  });

  test('only the first player into their own box becomes the keeper', () => {
    const match = stagedMatch({ controllerSides: ['home', 'home'] });
    const first = place(match, HOME_STRIKER, -430, 0);
    run(match, 0.05);
    const second = place(match, HOME_WINGER, -430, 30);
    run(match, 0.05);
    assert.equal(first.isKeeper, true);
    assert.equal(second.isKeeper, false);
  });

  test('the gloves pass on when the keeper leaves the box', () => {
    const match = stagedMatch({ controllerSides: ['home', 'home'] });
    const first = place(match, HOME_STRIKER, -430, 0);
    const second = place(match, HOME_WINGER, -430, 40);
    run(match, 0.05);
    first.position = { x: 0, y: 0 };
    run(match, 0.05);
    assert.equal(first.isKeeper, false);
    assert.equal(second.isKeeper, true);
  });

  test('the opposition box does not make anyone a keeper', () => {
    const match = stagedMatch({ controllerSides: ['home'] });
    const striker = place(match, HOME_STRIKER, 430, 0);
    run(match, 0.05);
    assert.equal(striker.isKeeper, false);
  });

  test('a player steering the keeper can dive with the hit button', () => {
    const match = stagedMatch({ controllerSides: ['home'] });
    const keeper = place(match, HOME_STRIKER, -435, 0);
    run(match, 0.05, [pad()]);
    run(match, 0.05, [pad({ shoot: true })]);
    assert.equal(keeper.stance, 'dive');
  });

  test('a keeper cannot hold on to the ball for ever', () => {
    const match = stagedMatch({ controllerSides: ['home'] });
    const keeper = place(match, HOME_STRIKER, -435, 0);
    place(match, HOME_WINGER, -200, 100);
    run(match, 0.05, [pad()]);
    takeBall(match, keeper);
    const events = run(match, 5, [pad()]);
    assert.ok(events.some((event) => event.kind === 'pass'));
  });

  test('CPU teams send somebody back to guard the goal', () => {
    const match = newMatch();
    let guardedSteps = 0;
    for (let step = 0; step < 60 * 60; step += 1) {
      stepMatch(match, []);
      if (match.players.some((player) => player.isKeeper)) guardedSteps += 1;
    }
    assert.ok(guardedSteps > 60 * 20, `guarded for ${guardedSteps} steps`);
  });
});

describe('controls', () => {
  test('holding and releasing shoot takes a charged shot', () => {
    const match = stagedMatch({ controllerSides: ['home'] });
    takeBall(match, place(match, HOME_STRIKER, 0, 0));
    run(match, 0.5, [pad({ shoot: true })]);
    assert.ok(match.players[HOME_STRIKER]!.charge > 0.5);
    const events = run(match, 0.05, [pad()]);
    assert.ok(events.some((event) => event.kind === 'shot'));
  });

  test('control moves to whoever receives the pass', () => {
    const match = stagedMatch({ controllerSides: ['home'] });
    takeBall(match, place(match, HOME_STRIKER, 0, 0));
    place(match, HOME_WINGER, 120, 60);
    run(match, 0.1, [pad({ pass: true, move: { x: 1, y: 0.4 } })]);
    assert.equal(match.controllers[0]!.playerId, HOME_WINGER);
  });

  test('two co-op players never steer the same character', () => {
    const match = newMatch({ controllerSides: ['home', 'home'] });
    for (let step = 0; step < 60 * 60; step += 1) {
      stepMatch(match, [pad({ pass: step % 7 === 0 }), pad({ pass: step % 11 === 0 })]);
      assert.notEqual(match.controllers[0]!.playerId, match.controllers[1]!.playerId);
    }
  });
});

describe('mayhem', () => {
  test('a hit floors the carrier and frees the ball', () => {
    const match = stagedMatch();
    const carrier = place(match, HOME_STRIKER, 0, 0);
    takeBall(match, carrier);
    const hitter = place(match, AWAY_STRIKER, 28, 0);
    hitter.facing = { x: -1, y: 0 };
    startBarge(match, hitter);
    const events = run(match, 0.15);
    assert.ok(events.some((event) => event.kind === 'hit'));
    assert.equal(carrier.stance, 'down');
    assert.notEqual(match.ball.ownerId, HOME_STRIKER);
  });

  test('a slide reaches further than a barge', () => {
    const reachOf = (start: typeof startBarge): number => {
      const match = stagedMatch();
      const tackler = place(match, HOME_STRIKER, 0, 100);
      tackler.facing = { x: 1, y: 0 };
      start(match, tackler);
      while (tackler.stance !== 'recover') run(match, 1 / 60);
      return tackler.position.x;
    };
    assert.ok(reachOf(startSlide) > reachOf(startBarge) * 1.8);
  });

  test('missing with a slide takes longer to recover from than missing with a barge', () => {
    const timeOut = (start: typeof startBarge): number => {
      const match = stagedMatch();
      const tackler = place(match, HOME_STRIKER, 0, 100);
      start(match, tackler);
      let steps = 0;
      for (; tackler.stance !== 'active'; steps += 1) run(match, 1 / 60);
      return steps;
    };
    assert.ok(timeOut(startSlide) > timeOut(startBarge) * 1.8);
  });

  test('a slide knocks a loose ball on ahead', () => {
    const match = stagedMatch();
    const slider = place(match, HOME_STRIKER, 0, 100);
    slider.facing = { x: 1, y: 0 };
    match.ball.position = { x: 40, y: 100 };
    startSlide(match, slider);
    run(match, 0.3);
    assert.equal(match.ball.ownerId, undefined);
    assert.ok(match.ball.velocity.x > 100);
  });

  test('the hit button slides with turbo held and barges without', () => {
    const stanceAfterHit = (turbo: boolean): string => {
      const match = stagedMatch({ controllerSides: ['home'] });
      const player = place(match, match.controllers[0]!.playerId, 0, 100);
      match.ball.position = { x: 300, y: -150 };
      run(match, 0.2, [pad({ move: { x: 1, y: 0 }, turbo })]);
      run(match, 0.05, [pad({ move: { x: 1, y: 0 }, turbo, shoot: true })]);
      return player.stance;
    };
    assert.equal(stanceAfterHit(true), 'slide');
    assert.equal(stanceAfterHit(false), 'lunge');
  });

  test('titans cannot be knocked down', () => {
    const match = stagedMatch();
    const titan = place(match, HOME_STRIKER, 0, 0);
    titan.titanTime = 5;
    knockDown(match, titan, { push: { x: 1, y: 0 }, stun: 1 });
    assert.equal(titan.stance, 'active');
  });

  test('a fully charged shot with a full meter spends it on a star shot', () => {
    const match = stagedMatch();
    const shooter = place(match, HOME_STRIKER, 100, 0);
    takeBall(match, shooter);
    match.teams.home.starMeter = 1;
    shoot(match, shooter, 1, 0);
    assert.equal(match.ball.effect, shooter.character.starSkill);
    assert.equal(match.teams.home.starMeter, 0);
  });

  test('every item can be used once and then is gone', () => {
    for (const item of ITEM_KINDS) {
      const match = stagedMatch();
      const user = place(match, HOME_STRIKER, 0, 0);
      match.teams.home.item = item;
      useItem(match, user);
      useItem(match, user);
      assert.equal(match.events.filter((event) => event.kind === 'itemUsed').length, 1, item);
      assert.equal(match.teams.home.item, undefined, item);
    }
  });
});

describe('bodies', () => {
  const gapBetween = (first: Player, second: Player): number => distance(first.position, second.position);

  test('players never stand inside each other', () => {
    const match = newMatch({ seed: 5 });
    let closest = Infinity;
    for (let step = 0; step < 60 * 60; step += 1) {
      stepMatch(match, []);
      const upright = match.players.filter(({ stance, shrinkTime }) => stance !== 'down' && shrinkTime === 0);
      upright.forEach((first, index) => upright.slice(index + 1).forEach((second) => {
        closest = Math.min(closest, gapBetween(first, second));
      }));
    }
    assert.ok(closest > BODY.radius, `two players came within ${closest}`);
  });

  test('running into somebody stops the runner instead of passing through', () => {
    const match = stagedMatch({ controllerSides: ['home'] });
    const runner = place(match, HOME_STRIKER, -60, 0);
    const wall = place(match, AWAY_STRIKER, 0, 0);
    wall.stance = 'frozen';
    wall.stanceTime = Infinity;
    match.ball.position = { x: 300, y: 150 };
    run(match, 0.6, [pad({ move: { x: 1, y: 0 } })]);
    assert.ok(runner.position.x < wall.position.x);
    assert.ok(gapBetween(runner, wall) > BODY.radius * 1.8);
  });

  test('somebody lying down is not shoved along by a player walking into them', () => {
    const match = stagedMatch();
    const fallen = place(match, AWAY_STRIKER, 0, 0);
    fallen.stance = 'down';
    fallen.stanceTime = 1;
    const walker = place(match, HOME_STRIKER, -10, 0);
    stepMatch(match, []);
    assert.deepEqual(fallen.position, { x: 0, y: 0 });
    assert.ok(gapBetween(walker, fallen) >= BODY.radius);
  });
});

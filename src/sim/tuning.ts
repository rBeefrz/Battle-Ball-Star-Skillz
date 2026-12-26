/** Every feel-and-balance number lives here. Distances are pixels, times are seconds. */
export const STEP = 1 / 60;

export const PITCH = { halfLength: 450, halfWidth: 205 };
export const GOAL = { halfMouth: 38, height: 40, depth: 30 };
/** The painted box. Whoever steps into their own one first goes in goal. */
export const GOAL_ZONE = { depth: 85, halfWidth: 72, leeway: 12 };

export const RUN = {
  baseSpeed: 118, speedPerStat: 8, sprintFactor: 1.38, carryFactor: 0.94, chargeFactor: 0.72,
  acceleration: 950, slideFriction: 260, energyDrain: 0.42, energyRecovery: 0.24,
};

/** How much room players take up. Somebody on the floor is easier to step around. */
export const BODY = { radius: 14, fallenRadius: 5 };

export const HIT = {
  reach: 30,
  baseStun: 0.75, stunPerPower: 0.09, knockback: 210, getUpProtection: 0.8, ballPopSpeed: 170, ballPopClimb: 120,
};

export interface Tackle {
  duration: number; speed: number; friction: number; extraStun: number;
  /** Seconds before the tackler can play on. */
  recoveryAfterMiss: number; recoveryAfterHit: number;
  /** Share of their speed the tackler keeps after landing it. */
  carryOn: number;
}

/** Quick and safe. */
export const BARGE: Tackle = {
  duration: 0.18, speed: 290, friction: 0, extraStun: 0, recoveryAfterMiss: 0.4, recoveryAfterHit: 0.22, carryOn: 0.3,
};

/** Long and heavy, but a miss leaves the tackler on the grass. */
export const SLIDE: Tackle = {
  duration: 0.42, speed: 345, friction: 420, extraStun: 0.3, recoveryAfterMiss: 0.9, recoveryAfterHit: 0.55, carryOn: 0.5,
};
/** How a slide sends a loose ball on its way. */
export const SWEEP = { speed: 250, climb: 40, reachHeight: 16 };

export const BALL = {
  gravity: 430, groundDrag: 0.85, airDrag: 0.12, bounce: 0.55, wallBounce: 0.72, restClimb: 28,
  dribbleDistance: 13, dribbleFollow: 22, controlRadius: 17, keeperControlRadius: 21, controlHeight: 34,
  kickerCooldown: 0.28, looseShotSpeed: 290, blockDamping: 0.3, pokeChancePerSecond: 1.5, pokeRadius: 20,
};

export const PASS = {
  baseSpeed: 235, speedPerPixel: 0.85, maxSpeed: 470, leadTime: 0.3, distancePenalty: 0.0022, climb: 30,
  throwHeight: 38, throwLandingHeight: 12,
};

export const SHOT = {
  baseSpeed: 330, speedPerCharge: 200, speedPerPower: 13, chargeTime: 0.65, quickestCharge: 0.12,
  cornerAim: 0.8, baseError: 27, errorPerSkill: 4, liftAtFullCharge: 26, maxClimb: 190,
  baseDifficulty: 0.03, difficultyPerCharge: 0.22, difficultyPerPower: 0.02, oneTimerWindow: 0.4, oneTimerBonus: 0.24,
  aftertouchTime: 0.5, aftertouchCurl: 520, aftertouchLift: 170,
};

export const STAR_SHOT = {
  speed: 520, cometSwing: 240, zigzagSwing: 330, zigzagRate: 17, splitSpread: 135, quakeRadius: 135, quakeStun: 1.3,
};

export const KEEPER = {
  lineOffset: 15, angleCover: 0.68, longestHold: 4, speed: 135, diveSpeed: 285, diveTime: 0.42, diveTrigger: 0.4, recovery: 0.35,
  reach: 16, diveReach: 25, reachHeight: 44, reactionTime: 0.1, phantomReactionTime: 0.5,
  catchDifficulty: 0.32, holdTime: 0.75, rushDistance: 75, smotherChancePerSecond: 7, floorTime: 0.9,
};

export const ITEM = {
  firstSpawn: 5, minGap: 6, maxGap: 10, maxCrates: 2, pickupRadius: 20, crateLife: 14,
  titanTime: 7, shrinkTime: 7, freezeTime: 2.4, magnetTime: 6, brickTime: 6, slickTime: 9,
  slickRadius: 20, slickCount: 3, slickSpacing: 44, slipTime: 0.9,
  magnetRadius: 150, magnetPull: 900, titanScale: 1.55, shrinkScale: 0.62, titanTrampleReach: 37,
};

export const STAR_METER = {
  hit: 0.045, completedPass: 0.03, shot: 0.08, save: 0.1, steal: 0.012, conceded: 0.15, perSecond: 0.004,
};

export const TIMING = { kickoff: 2.4, goal: 3.2, over: 1.5 };

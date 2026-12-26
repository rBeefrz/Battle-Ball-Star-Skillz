import { ITEM_INFO } from '../sim/items.ts';
import { ballOwner, hasBall, playerById } from '../sim/queries.ts';
import type { Control, Controller, Match } from '../sim/types.ts';

const SHOWN_FOR = 4;
const REST_BETWEEN_TIPS = 2.5;

type KeyNames = (control: Control) => string;
export type LabelOf = (pad: number, control: Control) => string;
/** Remembers which tips somebody has already read. */
export interface TipMemory { has(tip: string): boolean; add(tip: string): void }

interface Tip {
  id: string;
  isUseful(match: Match, controller: Controller): boolean;
  text(key: KeyNames, match: Match, controller: Controller): string;
}

const opponentsHaveBall = (match: Match, { side }: Controller): boolean => {
  const owner = ballOwner(match);
  return owner !== undefined && owner.side !== side;
};

/** Most pressing first, after the basics of moving. */
const TIPS: readonly Tip[] = [
  {
    id: 'move', isUseful: () => true,
    text: (key) => `${key('move')} TO MOVE. HOLD ${key('turbo')} FOR TURBO`,
  },
  {
    id: 'star', isUseful: (match, { side }) => match.teams[side].starMeter >= 1,
    text: (key) => `STAR METER FULL! HOLD ${key('shoot')} UNTIL THE BAR TURNS RED`,
  },
  {
    id: 'item', isUseful: (match, { side }) => match.teams[side].item !== undefined,
    text: (key, match, { side }) => `YOU HAVE ${ITEM_INFO[match.teams[side].item!].name}! PRESS ${key('item')} TO USE IT`,
  },
  {
    id: 'dive', isUseful: (match, controller) => playerById(match, controller.playerId).isKeeper && opponentsHaveBall(match, controller),
    text: (key) => `YOU ARE IN GOAL! PRESS ${key('shoot')} TO DIVE`,
  },
  {
    id: 'bend', isUseful: ({ ball, controllers }, controller) => ball.isShot && ball.aftertouchPad === controllers.indexOf(controller),
    text: () => 'KEEP STEERING JUST AFTER YOU SHOOT TO BEND THE BALL',
  },
  {
    id: 'shoot', isUseful: (match, { playerId }) => hasBall(match, playerById(match, playerId)),
    text: (key) => `HOLD ${key('shoot')} TO SHOOT, LET GO TO KICK. ${key('pass')} TO PASS`,
  },
  {
    id: 'tackle', isUseful: opponentsHaveBall,
    text: (key) => `${key('shoot')} TO BARGE. SPRINT WITH ${key('turbo')} FIRST TO SLIDE`,
  },
];

interface ShownTip { key: string; text: string; timeLeft: number }

/** Gives each person one short tip at a time, when it is useful, and never repeats one they have read. */
export class Coach {
  private readonly memory: TipMemory;
  private readonly labelOf: LabelOf;
  private shown: ShownTip | undefined;
  private rest = 0;

  constructor(memory: TipMemory, labelOf: LabelOf) {
    this.memory = memory;
    this.labelOf = labelOf;
  }

  get tip(): string | undefined {
    return this.shown?.text;
  }

  update(match: Match, seconds: number): void {
    if (match.phase !== 'play') this.shown = undefined;
    else if (this.shown) this.keepShowing(this.shown, seconds);
    else if (this.rest > 0) this.rest -= seconds;
    else this.shown = this.nextTip(match);
  }

  /** A tip cut short by a goal does not count as read, so it can come back. */
  private keepShowing(shown: ShownTip, seconds: number): void {
    shown.timeLeft -= seconds;
    if (shown.timeLeft > 0) return;
    this.memory.add(shown.key);
    this.shown = undefined;
    this.rest = REST_BETWEEN_TIPS;
  }

  private nextTip(match: Match): ShownTip | undefined {
    for (const [pad, controller] of match.controllers.entries()) {
      const keyOf = ({ id }: Tip): string => `${pad}-${id}`;
      const tip = TIPS.find((candidate) => !this.memory.has(keyOf(candidate)) && candidate.isUseful(match, controller));
      if (!tip) continue;
      const text = tip.text((control) => this.labelOf(pad, control), match, controller);
      const reader = match.controllers.length > 1 ? `P${pad + 1}: ` : '';
      return { key: keyOf(tip), text: reader + text, timeLeft: SHOWN_FOR };
    }
    return undefined;
  }
}

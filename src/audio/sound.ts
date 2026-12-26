import { Random } from '../core/random.ts';
import type { EventKind, Match, MatchEvent } from '../sim/types.ts';
import { renderShout, type ShoutName, SHOUTS } from './crowd.ts';
import { Synth } from './synth.ts';

const VOLUME = 1;
/** Voices have nothing to say above this, and half the usual rate is twice as quick to prepare. */
const SHOUT_SAMPLE_RATE = 22050;
/** The neighbours do not comment on every single tackle. */
const REST_BETWEEN_SHOUTS = 3;
const BIRDSONG = { shortestGap: 2.5, longestGap: 7, volume: 0.045 };

const BEAT = 60 / 138 / 2;
const BASS = [40, 0, 40, 47, 0, 40, 43, 45, 36, 0, 36, 43, 0, 36, 47, 43];
const LEAD = [64, 0, 67, 71, 0, 69, 67, 0, 64, 67, 0, 60, 62, 0, 59, 62];

const toFrequency = (note: number): number => 440 * 2 ** ((note - 69) / 12);
const between = (low: number, high: number): number => low + Math.random() * (high - low);

/**
 * Every sound is synthesised, so the game ships without audio files.
 * Phone speakers cannot play anything much below 300 Hz, so each thump also has a slap or a knock higher up.
 */
export class Sound {
  private synth: Synth | undefined;
  /** Prepared while the game loads, so that the first tap does not freeze the picture. */
  private readonly recordings = renderAllShouts();
  private readonly shouts = new Map<ShoutName, AudioBuffer>();
  private isMusicOn = false;
  private isMuted = false;
  private nextNoteAt = 0;
  private noteIndex = 0;
  private nextBirdAt = 0;
  private quietUntil = 0;

  /** Browsers only allow audio after a key press or click. */
  unlock(): void {
    if (this.synth) return this.synth.resume();
    const synth = new Synth();
    synth.setVolume(this.isMuted ? 0 : VOLUME);
    for (const [name, samples] of this.recordings) this.shouts.set(name, synth.createBuffer(samples, SHOUT_SAMPLE_RATE));
    this.synth = synth;
  }

  toggleMute(): void {
    this.isMuted = !this.isMuted;
    this.synth?.setVolume(this.isMuted ? 0 : VOLUME);
  }

  playMusic(): void { this.isMusicOn = true; }
  stopMusic(): void { this.isMusicOn = false; }

  /** Call every frame: schedules the menu tune slightly ahead of time, or the birds in the garden. */
  update(): void {
    if (!this.synth) return;
    if (this.isMusicOn) this.keepMusicGoing(this.synth);
    else this.letBirdsSing(this.synth);
  }

  private keepMusicGoing(synth: Synth): void {
    this.nextNoteAt = Math.max(this.nextNoteAt, synth.now);
    while (this.nextNoteAt < synth.now + 0.15) {
      this.playMusicStep(synth, this.nextNoteAt - synth.now);
      this.nextNoteAt += BEAT;
    }
  }

  private playMusicStep(synth: Synth, delay: number): void {
    const step = this.noteIndex % 16;
    const transpose = Math.floor(this.noteIndex / 32) % 2 ? 5 : 0;
    this.noteIndex += 1;
    const playNote = (note: number, wave: OscillatorType, volume: number): void => {
      if (note) synth.tone({ from: toFrequency(note + transpose), to: toFrequency(note + transpose), length: BEAT * 0.9, volume, wave, delay });
    };
    playNote(BASS[step]!, 'triangle', 0.3);
    playNote(BASS[step]! && BASS[step]! + 12, 'square', 0.04);
    playNote(LEAD[step]!, 'square', 0.07);
    if (step % 4 === 0) synth.tone({ from: 160, to: 50, length: 0.12, volume: 0.4, wave: 'sine', delay });
    synth.hiss({ frequency: 7000, length: step % 4 === 2 ? 0.09 : 0.03, volume: 0.09, delay });
  }

  private letBirdsSing(synth: Synth): void {
    if (synth.now < this.nextBirdAt) return;
    this.nextBirdAt = synth.now + between(BIRDSONG.shortestGap, BIRDSONG.longestGap);
    const pitch = between(2600, 3900);
    const volume = BIRDSONG.volume * between(0.5, 1);
    const chirps = Math.round(between(2, 5));
    for (let chirp = 0; chirp < chirps; chirp += 1) {
      synth.tone({ from: pitch * between(0.9, 1.05), to: pitch * between(1.1, 1.35), length: 0.09, volume, delay: chirp * 0.13 });
    }
  }

  react(match: Match): void {
    if (!this.synth) return;
    for (const event of match.events) this.reactions[event.kind]?.(this.synth, event);
  }

  private readonly reactions: Partial<Record<EventKind, (synth: Synth, event: MatchEvent) => void>> = {
    whistle: (synth) => whistle(synth, 0.25),
    pass: (synth) => kick(synth, 0.45),
    shot: (synth, { strength = 0.5 }) => kick(synth, 0.7 + strength * 0.3),
    starShot: (synth) => {
      synth.tone({ from: 300, to: 1800, length: 0.35, volume: 0.25, wave: 'sawtooth' });
      synth.tone({ from: 420, to: 60, length: 0.5, volume: 0.9, wave: 'triangle', delay: 0.25 });
      synth.hiss({ frequency: 1400, length: 0.4, volume: 0.8, delay: 0.25 });
      this.shout('ooh', 0.6);
    },
    bounce: (synth, { strength = 0.5 }) => bounce(synth, Math.min(1, strength)),
    post: (synth) => {
      synth.tone({ from: 1240, to: 1220, length: 0.5, volume: 0.4, wave: 'triangle' });
      synth.tone({ from: 2090, to: 2070, length: 0.25, volume: 0.2 });
      this.shout('ooh', 0.7);
    },
    hit: (synth) => {
      synth.tone({ from: 380, to: 70, length: 0.18, volume: 0.9, wave: 'triangle' });
      synth.hiss({ frequency: 1100, length: 0.13, volume: 1.2 });
      synth.hiss({ frequency: 2800, length: 0.03, volume: 0.8 });
      this.shout('ouch', 0.4);
    },
    slide: (synth) => synth.hiss({ frequency: 1700, length: 0.4, volume: 0.8 }),
    whiff: (synth) => synth.hiss({ frequency: 2600, length: 0.12, volume: 0.3 }),
    save: (synth) => {
      synth.tone({ from: 420, to: 160, length: 0.1, volume: 0.7, wave: 'triangle' });
      synth.hiss({ frequency: 1300, length: 0.07, volume: 0.9 });
      this.shout('ooh', 0.6);
    },
    gloves: (synth) => synth.hiss({ frequency: 1500, length: 0.12, volume: 0.35 }),
    goal: (synth) => {
      this.cheer();
      [60, 64, 67, 72].forEach((note, index) => synth.tone({
        from: toFrequency(note), to: toFrequency(note), length: 0.28, volume: 0.16, wave: 'square', delay: 0.15 + index * 0.13,
      }));
    },
    crate: (synth) => arpeggio(synth, [76, 83], 0.1),
    pickup: (synth) => arpeggio(synth, [72, 76, 79], 0.16),
    itemUsed: (synth) => synth.tone({ from: 300, to: 1200, length: 0.25, volume: 0.22, wave: 'sawtooth' }),
    slip: (synth) => synth.tone({ from: 1200, to: 300, length: 0.35, volume: 0.35, wave: 'triangle' }),
    starReady: (synth) => arpeggio(synth, [72, 79, 84, 88], 0.14),
    goldenGoal: (synth) => whistle(synth, 0.6),
    matchOver: (synth) => {
      whistle(synth, 0.2);
      whistle(synth, 0.7, 0.3);
      this.cheer();
    },
  };

  menuMove(): void { this.synth?.tone({ from: 440, to: 520, length: 0.05, volume: 0.12, wave: 'square' }); }
  menuConfirm(): void { if (this.synth) arpeggio(this.synth, [67, 74], 0.14); }

  /** A goal is always cheered. */
  private cheer(): void {
    this.quietUntil = 0;
    this.shout('cheer', 0.9);
  }

  private shout(name: ShoutName, volume: number): void {
    if (!this.synth || this.synth.now < this.quietUntil) return;
    this.quietUntil = this.synth.now + REST_BETWEEN_SHOUTS;
    this.synth.play(this.shouts.get(name)!, volume);
  }
}

function renderAllShouts(): [ShoutName, Float32Array<ArrayBuffer>][] {
  const random = new Random(Date.now());
  return (Object.keys(SHOUTS) as ShoutName[]).map((name) => [name, renderShout(SHOUTS[name], SHOUT_SAMPLE_RATE, random)]);
}

/** Boot on ball: a thump, the slap of the leather and a click. `power` runs from 0 to 1. */
function kick(synth: Synth, power: number): void {
  synth.tone({ from: 460, to: 90, length: 0.14, volume: power * 1.5, wave: 'triangle' });
  synth.hiss({ frequency: 1500, length: 0.07, volume: power * 2.4 });
  synth.hiss({ frequency: 3200, length: 0.02, volume: power * 1.3 });
}

function bounce(synth: Synth, strength: number): void {
  synth.tone({ from: 330, to: 170, length: 0.08, volume: 0.9 * strength, wave: 'triangle' });
  synth.hiss({ frequency: 1000, length: 0.04, volume: 1.2 * strength });
}

function whistle(synth: Synth, length: number, delay = 0): void {
  synth.tone({ from: 2350, to: 2300, length, volume: 0.2, wave: 'square', delay });
  synth.tone({ from: 2480, to: 2420, length, volume: 0.15, wave: 'square', delay });
}

function arpeggio(synth: Synth, notes: readonly number[], volume: number): void {
  notes.forEach((note, index) => synth.tone({
    from: toFrequency(note), to: toFrequency(note), length: 0.09, volume, wave: 'square', delay: index * 0.06,
  }));
}

import type { Random } from '../core/random.ts';

/** The three resonances of the mouth, in Hz, that make a vowel recognisable. */
type Vowel = readonly [number, number, number];
const EE: Vowel = [320, 2100, 2900];
const AH: Vowel = [760, 1250, 2600];
const OH: Vowel = [500, 900, 2500];
const OO: Vowel = [360, 780, 2300];

export interface Shout {
  people: number;
  clappers: number;
  seconds: number;
  vowels: readonly [Vowel, Vowel];
  /** How everybody's voice moves: at the start, a third of the way in, and at the end. */
  pitch: readonly [number, number, number];
}

export const SHOUTS = {
  cheer: { people: 14, clappers: 12, seconds: 2.4, vowels: [EE, AH], pitch: [0.9, 1.3, 0.85] },
  ooh: { people: 9, clappers: 0, seconds: 1.3, vowels: [OO, OO], pitch: [0.95, 1.2, 0.75] },
  ouch: { people: 7, clappers: 0, seconds: 0.7, vowels: [AH, OH], pitch: [1.2, 1.1, 0.75] },
} satisfies Record<string, Shout>;
export type ShoutName = keyof typeof SHOUTS;

const RESONANCE_WIDTH = [90, 120, 180] as const;
const RESONANCE_LEVEL = [1, 0.7, 0.35] as const;
const LATEST_START = 0.22;
const ATTACK = 0.07;
const VOWEL_CHANGE = 0.22;
const CLAPS_PER_SECOND = 5;
const PEAK = 0.9;
/** Pitch and mouth move slowly enough to be worked out only this often. */
const SAMPLES_PER_MOVE = 48;

/** Shouts a handful of separate voices, because filtered noise sounds like the sea. */
export function renderShout(shout: Shout, sampleRate: number, random: Random): Float32Array<ArrayBuffer> {
  const samples = new Float32Array(Math.ceil(shout.seconds * sampleRate));
  for (let person = 0; person < shout.people; person += 1) addVoice(samples, shout, { sampleRate, random });
  for (let clapper = 0; clapper < shout.clappers; clapper += 1) addClapping(samples, { sampleRate, random });
  return normalise(samples);
}

interface Recording { sampleRate: number; random: Random }

function addVoice(samples: Float32Array, { vowels, pitch }: Shout, { sampleRate, random }: Recording): void {
  const naturalPitch = 130 + random.next() * 150;
  const mouthSize = 0.9 + random.next() * 0.25;
  const wobble = { speed: 4 + random.next() * 3, phase: random.next() * Math.PI * 2 };
  const start = Math.floor(random.next() * LATEST_START * sampleRate);
  const mouth = RESONANCE_WIDTH.map((width) => new Resonator(width, sampleRate));
  let phase = random.next();
  let step = 0;
  let loudness = 0;
  for (let index = start; index < samples.length; index += 1) {
    if ((index - start) % SAMPLES_PER_MOVE === 0) {
      const time = (index - start) / sampleRate;
      const progress = (index - start) / (samples.length - start);
      const wobbling = 1 + 0.025 * Math.sin(wobble.phase + time * wobble.speed * Math.PI * 2);
      step = (naturalPitch * pitchAt(pitch, progress) * wobbling) / sampleRate;
      loudness = Math.min(1, time / ATTACK) * (1 - progress) ** 0.8;
      const opening = Math.min(1, time / VOWEL_CHANGE);
      mouth.forEach((resonator, band) => resonator.tune(mix(vowels[0][band]!, vowels[1][band]!, opening) * mouthSize));
    }
    phase = (phase + step) % 1;
    const throat = phase * 2 - 1 + (random.next() - 0.5) * 0.25;
    let voice = 0;
    for (let band = 0; band < mouth.length; band += 1) voice += mouth[band]!.next(throat) * RESONANCE_LEVEL[band]!;
    samples[index]! += voice * loudness;
  }
}

/** Rings at one frequency, like the air in a bottle. */
class Resonator {
  private readonly decay: number;
  private readonly sampleRate: number;
  private ring = 0;
  private previous = 0;
  private beforeThat = 0;

  constructor(width: number, sampleRate: number) {
    this.decay = Math.exp((-Math.PI * width) / sampleRate);
    this.sampleRate = sampleRate;
  }

  tune(frequency: number): void {
    this.ring = 2 * this.decay * Math.cos((2 * Math.PI * frequency) / this.sampleRate);
  }

  next(input: number): number {
    const output = input * (1 - this.decay) + this.ring * this.previous - this.decay * this.decay * this.beforeThat;
    this.beforeThat = this.previous;
    this.previous = output;
    return output;
  }
}

function addClapping(samples: Float32Array, { sampleRate, random }: Recording): void {
  const hands = new Resonator(900, sampleRate);
  hands.tune(1000 + random.next() * 900);
  const beat = sampleRate / (CLAPS_PER_SECOND * (0.85 + random.next() * 0.3));
  const start = Math.floor((0.25 + random.next() * 0.4) * sampleRate);
  for (let index = start; index < samples.length; index += 1) {
    const sinceClap = ((index - start) % beat) / sampleRate;
    const slap = Math.exp(-sinceClap * 160) * (random.next() * 2 - 1);
    samples[index]! += hands.next(slap) * 1.6 * (1 - index / samples.length);
  }
}

function pitchAt([start, peak, end]: Shout['pitch'], progress: number): number {
  const peakAt = 1 / 3;
  return progress < peakAt ? mix(start, peak, progress / peakAt) : mix(peak, end, (progress - peakAt) / (1 - peakAt));
}

const mix = (from: number, to: number, share: number): number => from + (to - from) * share;

function normalise(samples: Float32Array<ArrayBuffer>): Float32Array<ArrayBuffer> {
  const loudest = samples.reduce((peak, sample) => Math.max(peak, Math.abs(sample)), 0);
  return samples.map((sample) => (sample / loudest) * PEAK);
}

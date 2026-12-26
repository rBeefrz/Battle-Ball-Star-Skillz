export interface Tone { from: number; to: number; length: number; volume: number; wave?: OscillatorType; delay?: number }
export interface Hiss { frequency: number; length: number; volume: number; delay?: number }

const SILENCE = 0.0001;
const NOISE_SECONDS = 2;
/** Evens out quiet and loud sounds, so everything can be turned up without crackling. */
const LEVELLER = { threshold: -20, knee: 12, ratio: 5, attack: 0.003, release: 0.18 };

/** Makes tones, bursts of noise and prepared samples audible. */
export class Synth {
  private readonly context = new AudioContext();
  private readonly volume = this.context.createGain();
  private readonly input: AudioNode;
  private readonly noise: AudioBuffer;

  constructor() {
    const { threshold, knee, ratio, attack, release } = LEVELLER;
    const leveller = new DynamicsCompressorNode(this.context, { threshold, knee, ratio, attack, release });
    leveller.connect(this.volume).connect(this.context.destination);
    this.input = leveller;
    const samples = new Float32Array(this.context.sampleRate * NOISE_SECONDS).map(() => Math.random() * 2 - 1);
    this.noise = this.createBuffer(samples, this.context.sampleRate);
  }

  get now(): number { return this.context.currentTime; }

  /** Phones also stop the sound for calls and when the game is put away. */
  resume(): void {
    if (this.context.state !== 'running') void this.context.resume();
  }

  setVolume(volume: number): void { this.volume.gain.value = volume; }

  createBuffer(samples: Float32Array<ArrayBuffer>, sampleRate: number): AudioBuffer {
    const buffer = this.context.createBuffer(1, samples.length, sampleRate);
    buffer.copyToChannel(samples, 0);
    return buffer;
  }

  play(buffer: AudioBuffer, volume: number): void {
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    // A slightly different speed each time stops repeats from sounding like a recording.
    source.playbackRate.value = 0.94 + Math.random() * 0.12;
    const gain = this.context.createGain();
    gain.gain.value = volume;
    source.connect(gain).connect(this.input);
    source.start();
  }

  tone({ from, to, length, volume, wave = 'sine', delay = 0 }: Tone): void {
    const start = this.now + delay;
    const oscillator = this.context.createOscillator();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
    oscillator.connect(this.envelope(start, length, volume));
    oscillator.start(start);
    oscillator.stop(start + length);
  }

  hiss({ frequency, length, volume, delay = 0 }: Hiss): void {
    const start = this.now + delay;
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    const filter = this.context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    source.connect(filter).connect(this.envelope(start, length, volume));
    source.start(start, Math.random());
    source.stop(start + length);
  }

  private envelope(start: number, length: number, volume: number): GainNode {
    const gain = this.context.createGain();
    gain.gain.setValueAtTime(Math.max(SILENCE, volume), start);
    gain.gain.exponentialRampToValueAtTime(SILENCE, start + length);
    gain.connect(this.input);
    return gain;
  }
}

import type { EventKind, Match, MatchEvent } from '../sim/types.ts';

interface Tone { from: number; to: number; length: number; volume: number; wave?: OscillatorType; delay?: number }
interface Hiss { frequency: number; length: number; volume: number; delay?: number }

const CROWD_IDLE = 0.035;
const CROWD_ROAR = 0.3;
const BEAT = 60 / 138 / 2;
const BASS = [40, 0, 40, 47, 0, 40, 43, 45, 36, 0, 36, 43, 0, 36, 47, 43];
const LEAD = [64, 0, 67, 71, 0, 69, 67, 0, 64, 67, 0, 60, 62, 0, 59, 62];

const toFrequency = (note: number): number => 440 * 2 ** ((note - 69) / 12);

/** Every sound is synthesised, so the game ships without audio files. */
export class Sound {
  private context: AudioContext | undefined;
  private master!: GainNode;
  private crowd!: GainNode;
  private noise!: AudioBuffer;
  private isMusicOn = false;
  private nextNoteAt = 0;
  private noteIndex = 0;
  isMuted = false;

  /** Browsers only allow audio after a key press or click. */
  unlock(): void {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return;
    }
    this.context = new AudioContext();
    this.master = this.context.createGain();
    this.master.gain.value = this.isMuted ? 0 : 0.6;
    this.master.connect(this.context.destination);
    this.noise = this.createNoise(this.context);
    this.crowd = this.startCrowd(this.context);
  }

  toggleMute(): void {
    this.isMuted = !this.isMuted;
    if (this.context) this.master.gain.value = this.isMuted ? 0 : 0.6;
  }

  private createNoise(context: AudioContext): AudioBuffer {
    const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
    const samples = buffer.getChannelData(0);
    for (let index = 0; index < samples.length; index += 1) samples[index] = Math.random() * 2 - 1;
    return buffer;
  }

  private startCrowd(context: AudioContext): GainNode {
    const source = context.createBufferSource();
    source.buffer = this.noise;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 620;
    filter.Q.value = 0.6;
    const gain = context.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(this.master);
    source.start();
    return gain;
  }

  playMusic(): void { this.isMusicOn = true; this.setCrowd(0); }
  stopMusic(): void { this.isMusicOn = false; this.setCrowd(CROWD_IDLE); }

  private setCrowd(level: number): void {
    if (this.context) this.crowd.gain.setTargetAtTime(level, this.context.currentTime, 0.4);
  }

  /** Call every frame: schedules the menu tune slightly ahead of time. */
  update(): void {
    if (!this.context || !this.isMusicOn) return;
    this.nextNoteAt = Math.max(this.nextNoteAt, this.context.currentTime);
    while (this.nextNoteAt < this.context.currentTime + 0.15) {
      this.playMusicStep(this.nextNoteAt - this.context.currentTime);
      this.nextNoteAt += BEAT;
    }
  }

  private playMusicStep(delay: number): void {
    const step = this.noteIndex % 16;
    const transpose = Math.floor(this.noteIndex / 32) % 2 ? 5 : 0;
    this.noteIndex += 1;
    const playNote = (note: number, wave: OscillatorType, volume: number): void => {
      if (note) this.tone({ from: toFrequency(note + transpose), to: toFrequency(note + transpose), length: BEAT * 0.9, volume, wave, delay });
    };
    playNote(BASS[step]!, 'triangle', 0.35);
    playNote(LEAD[step]!, 'square', 0.07);
    if (step % 4 === 0) this.tone({ from: 130, to: 45, length: 0.12, volume: 0.5, wave: 'sine', delay });
    this.hiss({ frequency: 7000, length: step % 4 === 2 ? 0.09 : 0.03, volume: 0.09, delay });
  }

  react(match: Match): void {
    for (const event of match.events) this.reactions[event.kind]?.(event);
  }

  private readonly reactions: Partial<Record<EventKind, (event: MatchEvent) => void>> = {
    whistle: () => this.whistle(0.25),
    pass: () => this.tone({ from: 210, to: 110, length: 0.07, volume: 0.35 }),
    shot: () => { this.tone({ from: 260, to: 60, length: 0.13, volume: 0.6 }); this.hiss({ frequency: 1500, length: 0.06, volume: 0.25 }); },
    starShot: () => {
      this.tone({ from: 200, to: 1500, length: 0.35, volume: 0.2, wave: 'sawtooth' });
      this.tone({ from: 160, to: 35, length: 0.5, volume: 0.8, delay: 0.25 });
      this.swell(0.2);
    },
    bounce: (event) => this.tone({ from: 150, to: 80, length: 0.07, volume: 0.35 * Math.min(1, event.strength ?? 0.5) }),
    post: () => { this.tone({ from: 880, to: 860, length: 0.35, volume: 0.25, wave: 'triangle' }); this.swell(0.16); },
    hit: () => {
      this.tone({ from: 120, to: 35, length: 0.2, volume: 0.8 });
      this.hiss({ frequency: 700, length: 0.15, volume: 0.5 });
      this.swell(0.11);
    },
    slide: () => this.hiss({ frequency: 1100, length: 0.4, volume: 0.22 }),
    whiff: () => this.hiss({ frequency: 2600, length: 0.1, volume: 0.1 }),
    save: () => { this.tone({ from: 190, to: 90, length: 0.1, volume: 0.5 }); this.swell(0.17); },
    gloves: () => this.hiss({ frequency: 900, length: 0.12, volume: 0.12 }),
    goal: () => {
      this.swell(CROWD_ROAR);
      [60, 64, 67, 72].forEach((note, index) => this.tone({
        from: toFrequency(note), to: toFrequency(note), length: 0.28, volume: 0.16, wave: 'square', delay: 0.15 + index * 0.13,
      }));
    },
    crate: () => this.arpeggio([76, 83], 0.07),
    pickup: () => this.arpeggio([72, 76, 79], 0.1),
    itemUsed: () => this.tone({ from: 220, to: 900, length: 0.25, volume: 0.16, wave: 'sawtooth' }),
    slip: () => this.tone({ from: 900, to: 180, length: 0.35, volume: 0.2, wave: 'triangle' }),
    starReady: () => this.arpeggio([72, 79, 84, 88], 0.08),
    goldenGoal: () => this.whistle(0.6),
    matchOver: () => { this.whistle(0.2); this.whistle(0.7, 0.3); this.swell(CROWD_ROAR); },
  };

  menuMove(): void { this.tone({ from: 440, to: 520, length: 0.05, volume: 0.1, wave: 'square' }); }
  menuConfirm(): void { this.arpeggio([67, 74], 0.12); }

  private arpeggio(notes: readonly number[], volume: number): void {
    notes.forEach((note, index) => this.tone({
      from: toFrequency(note), to: toFrequency(note), length: 0.09, volume, wave: 'square', delay: index * 0.06,
    }));
  }

  private whistle(length: number, delay = 0): void {
    this.tone({ from: 2350, to: 2300, length, volume: 0.12, wave: 'square', delay });
    this.tone({ from: 2480, to: 2420, length, volume: 0.09, wave: 'square', delay });
  }

  private swell(level: number): void {
    if (!this.context) return;
    const now = this.context.currentTime;
    this.crowd.gain.cancelScheduledValues(now);
    this.crowd.gain.setTargetAtTime(level, now, 0.06);
    this.crowd.gain.setTargetAtTime(CROWD_IDLE, now + 0.5 + level * 6, 0.7);
  }

  private tone({ from, to, length, volume, wave = 'sine', delay = 0 }: Tone): void {
    if (!this.context) return;
    const start = this.context.currentTime + delay;
    const oscillator = this.context.createOscillator();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + length);
    oscillator.connect(this.envelope(start, length, volume));
    oscillator.start(start);
    oscillator.stop(start + length);
  }

  private hiss({ frequency, length, volume, delay = 0 }: Hiss): void {
    if (!this.context) return;
    const start = this.context.currentTime + delay;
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
    const gain = this.context!.createGain();
    gain.gain.setValueAtTime(Math.max(0.0001, volume), start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    gain.connect(this.master);
    return gain;
  }
}

import { midiToFreq } from '../theory/notes';
import { getAudioContext } from './context';

export type DroneTimbre = 'tanpura' | 'pad' | 'organ' | 'cello';

export class DroneEngine {
  private oscs: OscillatorNode[] = [];
  private masterGain: GainNode | null = null;
  private running = false;
  private rootPc = 0;
  private volume = 0.5;
  private timbre: DroneTimbre = 'pad';
  private includeThird: 'none' | 'major' | 'minor' = 'none';

  start(
    rootPc: number,
    volume = 0.5,
    timbre: DroneTimbre = 'pad',
    includeThird: 'none' | 'major' | 'minor' = 'none'
  ): void {
    this.stop();
    this.rootPc = rootPc;
    this.volume = volume;
    this.timbre = timbre;
    this.includeThird = includeThird;

    const ctx = getAudioContext();
    const t0 = ctx.currentTime;
    const rootMidi = 36 + ((rootPc % 12) + 12) % 12;

    const intervals = [0, 7, 12];
    if (includeThird === 'major') intervals.push(16);
    if (includeThird === 'minor') intervals.push(15);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(
      timbre === 'tanpura' ? 1400 : timbre === 'cello' ? 920 : timbre === 'organ' ? 1800 : 720,
      t0
    );

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, t0);
    master.gain.exponentialRampToValueAtTime(Math.max(0.01, volume * 0.34), t0 + 0.55);
    filter.connect(master).connect(ctx.destination);

    const oscs: OscillatorNode[] = [];
    intervals.forEach((iv, idx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type =
        timbre === 'tanpura'
          ? 'sawtooth'
          : timbre === 'cello'
            ? 'sawtooth'
            : timbre === 'organ'
              ? 'triangle'
              : idx === 0
                ? 'sawtooth'
                : 'triangle';
      const detuneCents = timbre === 'pad' ? (idx % 2 === 0 ? -4 : 4) : 0;
      o.frequency.setValueAtTime(midiToFreq(rootMidi + iv), t0);
      o.detune.setValueAtTime(detuneCents, t0);
      g.gain.value = idx === 0 ? 0.5 : idx === 1 ? 0.28 : 0.18;
      o.connect(g).connect(filter);
      o.start(t0);
      oscs.push(o);
    });

    this.oscs = oscs;
    this.masterGain = master;
    this.running = true;
  }

  setRoot(rootPc: number): void {
    this.rootPc = rootPc;
    if (this.running) {
      this.start(rootPc, this.volume, this.timbre, this.includeThird);
    }
  }

  setVolume(volume: number): void {
    this.volume = volume;
    if (!this.running || !this.masterGain) return;
    const ctx = getAudioContext();
    this.masterGain.gain.setTargetAtTime(Math.max(0.0001, volume * 0.34), ctx.currentTime, 0.06);
  }

  stop(): void {
    if (!this.running) return;
    const ctx = getAudioContext();
    const t = ctx.currentTime;
    try {
      if (this.masterGain) {
        this.masterGain.gain.cancelScheduledValues(t);
        this.masterGain.gain.setTargetAtTime(0.0001, t, 0.08);
      }
      const stopAt = t + 0.32;
      this.oscs.forEach(o => o.stop(stopAt));
    } catch {
      // ignore
    }
    this.oscs = [];
    this.masterGain = null;
    this.running = false;
  }
}

export const sharedDrone = new DroneEngine();

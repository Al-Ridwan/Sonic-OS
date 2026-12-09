import { midiToFreq } from '../theory/notes';
import { getAudioContext } from './context';

export class DroneEngine {
  private oscRoot: OscillatorNode | null = null;
  private oscFifth: OscillatorNode | null = null;
  private oscOct: OscillatorNode | null = null;
  private masterGain: GainNode | null = null;
  private running = false;

  start(rootPc: number, volume = 0.2): void {
    this.stop();
    const ctx = getAudioContext();
    const t0 = ctx.currentTime;

    const rootMidi = 36 + ((rootPc % 12) + 12) % 12; // C2..B2
    const fRoot = midiToFreq(rootMidi);
    const fFifth = midiToFreq(rootMidi + 7);
    const fOct = midiToFreq(rootMidi + 12);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(750, t0);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, t0);
    master.gain.exponentialRampToValueAtTime(Math.max(0.01, volume * 0.35), t0 + 0.6);

    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    const g3 = ctx.createGain();
    g1.gain.value = 0.55;
    g2.gain.value = 0.3;
    g3.gain.value = 0.22;

    const o1 = ctx.createOscillator();
    const o2 = ctx.createOscillator();
    const o3 = ctx.createOscillator();
    o1.type = 'sawtooth';
    o2.type = 'triangle';
    o3.type = 'sine';
    o1.frequency.setValueAtTime(fRoot, t0);
    o2.frequency.setValueAtTime(fFifth, t0);
    o3.frequency.setValueAtTime(fOct, t0);

    o1.connect(g1).connect(filter);
    o2.connect(g2).connect(filter);
    o3.connect(g3).connect(filter);
    filter.connect(master).connect(ctx.destination);

    o1.start(t0);
    o2.start(t0);
    o3.start(t0);

    this.oscRoot = o1;
    this.oscFifth = o2;
    this.oscOct = o3;
    this.masterGain = master;
    this.running = true;
  }

  setRoot(rootPc: number): void {
    if (!this.running || !this.oscRoot || !this.oscFifth || !this.oscOct) return;
    const ctx = getAudioContext();
    const t = ctx.currentTime;
    const rootMidi = 36 + ((rootPc % 12) + 12) % 12;
    this.oscRoot.frequency.setTargetAtTime(midiToFreq(rootMidi), t, 0.08);
    this.oscFifth.frequency.setTargetAtTime(midiToFreq(rootMidi + 7), t, 0.08);
    this.oscOct.frequency.setTargetAtTime(midiToFreq(rootMidi + 12), t, 0.08);
  }

  setVolume(volume: number): void {
    if (!this.running || !this.masterGain) return;
    const ctx = getAudioContext();
    this.masterGain.gain.setTargetAtTime(Math.max(0.0001, volume * 0.35), ctx.currentTime, 0.06);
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
      const stopAt = t + 0.35;
      this.oscRoot?.stop(stopAt);
      this.oscFifth?.stop(stopAt);
      this.oscOct?.stop(stopAt);
    } catch {
      // ignore already stopped
    }
    this.oscRoot = null;
    this.oscFifth = null;
    this.oscOct = null;
    this.masterGain = null;
    this.running = false;
  }
}

export const sharedDrone = new DroneEngine();

import { midiToFreq } from '../theory/notes';
import { getAudioContext } from './context';
import { getChannelInput } from './studioBus';

export type DroneTimbre =
  | 'pad'
  | 'tanpura'
  | 'organ'
  | 'cello'
  | 'guitar'
  | 'piano'
  | 'rhodes'
  | 'strings'
  | 'flute'
  | 'bass';

export const DRONE_TIMBRE_OPTIONS: { id: DroneTimbre; label: string }[] = [
  { id: 'pad', label: 'Warm Pad' },
  { id: 'guitar', label: 'Guitar' },
  { id: 'piano', label: 'Piano' },
  { id: 'rhodes', label: 'E-Piano' },
  { id: 'strings', label: 'Strings' },
  { id: 'organ', label: 'Organ' },
  { id: 'cello', label: 'Cello' },
  { id: 'tanpura', label: 'Tanpura' },
  { id: 'flute', label: 'Flute' },
  { id: 'bass', label: 'Synth Bass' },
];

export class DroneEngine {
  private oscs: OscillatorNode[] = [];
  private lfo: OscillatorNode | null = null;
  private masterGain: GainNode | null = null;
  private running = false;
  private rootPc = 0;
  private volume = 0.5;
  private timbre: DroneTimbre = 'pad';
  private includeThird: 'none' | 'major' | 'minor' = 'none';
  private a4Hz = 440;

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
    const baseOct = timbre === 'flute' ? 60 : timbre === 'bass' ? 24 : timbre === 'piano' || timbre === 'rhodes' || timbre === 'guitar' ? 48 : 36;
    const rootMidi = baseOct + ((rootPc % 12) + 12) % 12;

    const intervals = [0, 7, 12];
    if (includeThird === 'major') intervals.push(16);
    if (includeThird === 'minor') intervals.push(15);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const cutoffMap: Record<DroneTimbre, number> = {
      pad: 720,
      tanpura: 1550,
      organ: 1900,
      cello: 920,
      guitar: 1350,
      piano: 1650,
      rhodes: 1200,
      strings: 1450,
      flute: 2100,
      bass: 420,
    };
    filter.frequency.setValueAtTime(cutoffMap[timbre], t0);

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, t0);
    master.gain.exponentialRampToValueAtTime(Math.max(0.01, volume * 0.34), t0 + 0.5);
    filter.connect(master).connect(getChannelInput('drone', ctx));

    // Subtle LFO tremolo/shimmer for Rhodes, Guitar, Piano, and Strings
    let lfo: OscillatorNode | null = null;
    if (timbre === 'rhodes' || timbre === 'guitar' || timbre === 'piano' || timbre === 'strings') {
      lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(
        timbre === 'rhodes' ? 4.2 : timbre === 'guitar' ? 0.65 : timbre === 'piano' ? 0.5 : 0.85,
        t0
      );
      lfoGain.gain.setValueAtTime(timbre === 'rhodes' ? 180 : 120, t0);
      lfo.connect(lfoGain).connect(filter.frequency);
      lfo.start(t0);
    }

    const oscs: OscillatorNode[] = [];
    intervals.forEach((iv, idx) => {
      const freq = midiToFreq(rootMidi + iv, this.a4Hz);
      const waveMap: Record<DroneTimbre, OscillatorType> = {
        pad: idx === 0 ? 'sawtooth' : 'triangle',
        tanpura: 'sawtooth',
        organ: 'triangle',
        cello: 'sawtooth',
        guitar: idx === 0 ? 'sawtooth' : 'triangle',
        piano: idx === 0 ? 'triangle' : 'sine',
        rhodes: 'sine',
        strings: 'sawtooth',
        flute: 'sine',
        bass: idx === 0 ? 'sawtooth' : 'sine',
      };

      const detuneList =
        timbre === 'strings' || timbre === 'pad'
          ? [-6, 6]
          : timbre === 'guitar' || timbre === 'piano'
            ? [-2.5, 2.5]
            : [0];

      detuneList.forEach(detune => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = waveMap[timbre];
        o.frequency.setValueAtTime(freq, t0);
        o.detune.setValueAtTime(detune, t0);
        const baseGain = idx === 0 ? 0.45 : idx === 1 ? 0.24 : 0.16;
        g.gain.value = baseGain / detuneList.length;
        o.connect(g).connect(filter);
        o.start(t0);
        oscs.push(o);
      });
    });

    this.oscs = oscs;
    this.lfo = lfo;
    this.masterGain = master;
    this.running = true;
  }

  setRoot(rootPc: number): void {
    this.rootPc = rootPc;
    if (this.running) {
      this.start(rootPc, this.volume, this.timbre, this.includeThird);
    }
  }

  setA4Hz(hz: number): void {
    const clamped = Math.max(430, Math.min(450, Math.round(hz)));
    if (this.a4Hz === clamped) return;
    this.a4Hz = clamped;
    if (this.running) {
      this.start(this.rootPc, this.volume, this.timbre, this.includeThird);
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
    const gainNode = this.masterGain;
    try {
      if (gainNode) {
        gainNode.gain.cancelScheduledValues(t);
        gainNode.gain.setValueAtTime(Math.max(0.0001, gainNode.gain.value), t);
        gainNode.gain.linearRampToValueAtTime(0.0001, t + 0.14);
        window.setTimeout(() => {
          try {
            gainNode.disconnect();
          } catch {
            // ignore
          }
        }, 220);
      }
      const stopAt = t + 0.18;
      this.oscs.forEach(o => o.stop(stopAt));
      this.lfo?.stop(stopAt);
    } catch {
      // ignore
    }
    this.oscs = [];
    this.lfo = null;
    this.masterGain = null;
    this.running = false;
  }
}

export const sharedDrone = new DroneEngine();

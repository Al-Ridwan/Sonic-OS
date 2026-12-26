import { getAudioContext } from './context';
import { getChannelInput } from './studioBus';

export type StemId = 'vocals' | 'bass' | 'instruments' | 'drums';

export interface StemLevels {
  vocals: number; // 0..1.5 (Center Mid 220Hz–4.2kHz: vocals & lead)
  bass: number; // 0..1.5 (Low <220Hz: bass & kick fundamental)
  instruments: number; // 0..1.5 (Stereo Sides 220Hz–4.2kHz: guitars, keys, pads)
  drums: number; // 0..1.5 (Highs >4.2kHz: cymbals, snare snap, transient air)
}

export const DEFAULT_STEM_LEVELS: StemLevels = {
  vocals: 1,
  bass: 1,
  instruments: 1,
  drums: 1,
};

export const STEM_PRESETS: { id: string; label: string; levels: StemLevels }[] = [
  { id: 'full', label: 'Full Mix', levels: { vocals: 1, bass: 1, instruments: 1, drums: 1 } },
  {
    id: 'no-vocals',
    label: 'Mute Vocals (Karaoke)',
    levels: { vocals: 0, bass: 1.1, instruments: 1.25, drums: 1.05 },
  },
  {
    id: 'no-guitar',
    label: 'Guitar Practice (Cut Sides)',
    levels: { vocals: 1, bass: 1.15, instruments: 0.1, drums: 1.1 },
  },
  {
    id: 'solo-bass',
    label: 'Isolate Bass',
    levels: { vocals: 0, bass: 1.35, instruments: 0, drums: 0.25 },
  },
  {
    id: 'solo-vocals',
    label: 'Isolate Vocals / Lead',
    levels: { vocals: 1.35, bass: 0.15, instruments: 0, drums: 0.2 },
  },
];

export interface StemMixerHandle {
  setLevels: (levels: StemLevels) => void;
  destroy: () => void;
}

const mediaElementSourceCache = new WeakMap<HTMLAudioElement, MediaElementAudioSourceNode>();

/**
 * Real-Time Offline 4-Stem Isolator using Mid/Side + 3-Band Crossover Matrix.
 * Reconstructs L = M + S, R = M - S with zero external model downloads (0 MB bloat).
 */
export function attachStemMixerToAudioElement(
  audioEl: HTMLAudioElement,
  initial: StemLevels = DEFAULT_STEM_LEVELS
): StemMixerHandle {
  const ctx = getAudioContext();
  let source = mediaElementSourceCache.get(audioEl);
  if (!source) {
    source = ctx.createMediaElementSource(audioEl);
    mediaElementSourceCache.set(audioEl, source);
  }

  const splitter = ctx.createChannelSplitter(2);
  const merger = ctx.createChannelMerger(2);
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -6;
  limiter.knee.value = 10;
  limiter.ratio.value = 8;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.12;

  source.connect(splitter);

  const createdNodes: AudioNode[] = [splitter, merger, limiter];
  const makeBiquad = (type: BiquadFilterType, freq: number): BiquadFilterNode => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = Math.SQRT1_2; // Butterworth Q = 0.7071 -> cascaded pair forms true LR4 (0 dB flat sum!)
    createdNodes.push(f);
    return f;
  };
  const makeGain = (val = 1): GainNode => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(val, ctx.currentTime);
    createdNodes.push(g);
    return g;
  };

  // True 4th-order Linkwitz-Riley (LR4) 3-band crossover eliminates -inf dB phase cancellation notches!
  // 1. BASS STEM (< 220 Hz): 2x LP@220Hz + Allpass@4200Hz for exact phase alignment with Mid/High
  const bassLp1L = makeBiquad('lowpass', 220);
  const bassLp2L = makeBiquad('lowpass', 220);
  const bassApL = makeBiquad('allpass', 4200);
  const bassLp1R = makeBiquad('lowpass', 220);
  const bassLp2R = makeBiquad('lowpass', 220);
  const bassApR = makeBiquad('allpass', 4200);
  const bassGainL = makeGain(initial.bass);
  const bassGainR = makeGain(initial.bass);
  splitter.connect(bassLp1L, 0);
  bassLp1L.connect(bassLp2L).connect(bassApL).connect(bassGainL).connect(merger, 0, 0);
  splitter.connect(bassLp1R, 1);
  bassLp1R.connect(bassLp2R).connect(bassApR).connect(bassGainR).connect(merger, 0, 1);

  // Mid-High split (>= 220 Hz): 2x HP@220Hz
  const mhHp1L = makeBiquad('highpass', 220);
  const mhHp2L = makeBiquad('highpass', 220);
  const mhHp1R = makeBiquad('highpass', 220);
  const mhHp2R = makeBiquad('highpass', 220);
  splitter.connect(mhHp1L, 0);
  mhHp1L.connect(mhHp2L);
  splitter.connect(mhHp1R, 1);
  mhHp1R.connect(mhHp2R);

  // Mid-band (220 Hz – 4.2 kHz): 2x LP@4200Hz from Mid-High
  const midLp1L = makeBiquad('lowpass', 4200);
  const midLp2L = makeBiquad('lowpass', 4200);
  const midLp1R = makeBiquad('lowpass', 4200);
  const midLp2R = makeBiquad('lowpass', 4200);
  mhHp2L.connect(midLp1L).connect(midLp2L);
  mhHp2R.connect(midLp1R).connect(midLp2R);

  // 2. VOCALS / CENTER STEM (M = 0.5*L + 0.5*R)
  const midSum = makeGain(1);
  const halfL = makeGain(0.5);
  const halfR = makeGain(0.5);
  midLp2L.connect(halfL).connect(midSum);
  midLp2R.connect(halfR).connect(midSum);

  const vocalsGain = makeGain(initial.vocals);
  midSum.connect(vocalsGain);
  vocalsGain.connect(merger, 0, 0);
  vocalsGain.connect(merger, 0, 1);

  // 3. INSTRUMENTS / STEREO SIDES STEM (S = 0.5*L - 0.5*R -> +S to L, -S to R)
  const sideSum = makeGain(1);
  const sidePosL = makeGain(0.5);
  const sideNegR = makeGain(-0.5);
  midLp2L.connect(sidePosL).connect(sideSum);
  midLp2R.connect(sideNegR).connect(sideSum);

  const instGainL = makeGain(initial.instruments);
  const instGainR = makeGain(initial.instruments);
  const invertSideR = makeGain(-1);
  sideSum.connect(instGainL).connect(merger, 0, 0);
  sideSum.connect(invertSideR).connect(instGainR).connect(merger, 0, 1);

  // 4. DRUMS / TRANSIENT AIR STEM (> 4.2 kHz): 2x HP@4200Hz from Mid-High
  const highHp1L = makeBiquad('highpass', 4200);
  const highHp2L = makeBiquad('highpass', 4200);
  const highHp1R = makeBiquad('highpass', 4200);
  const highHp2R = makeBiquad('highpass', 4200);
  const drumsGainL = makeGain(initial.drums);
  const drumsGainR = makeGain(initial.drums);
  mhHp2L.connect(highHp1L).connect(highHp2L).connect(drumsGainL).connect(merger, 0, 0);
  mhHp2R.connect(highHp1R).connect(highHp2R).connect(drumsGainR).connect(merger, 0, 1);

  merger.connect(limiter).connect(getChannelInput('other', ctx));

  const setLevels = (levels: StemLevels) => {
    const t = ctx.currentTime;
    const clamp = (v: number) => Math.max(0, Math.min(1.5, v));
    const v = clamp(levels.vocals);
    const b = clamp(levels.bass);
    const i = clamp(levels.instruments);
    const d = clamp(levels.drums);

    vocalsGain.gain.setTargetAtTime(v, t, 0.025);
    bassGainL.gain.setTargetAtTime(b, t, 0.025);
    bassGainR.gain.setTargetAtTime(b, t, 0.025);
    instGainL.gain.setTargetAtTime(i, t, 0.025);
    instGainR.gain.setTargetAtTime(i, t, 0.025);
    drumsGainL.gain.setTargetAtTime(d, t, 0.025);
    drumsGainR.gain.setTargetAtTime(d, t, 0.025);
  };

  return {
    setLevels,
    destroy: () => {
      try {
        source.disconnect();
      } catch {
        // ignore
      }
      for (const n of createdNodes) {
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      }
    },
  };
}

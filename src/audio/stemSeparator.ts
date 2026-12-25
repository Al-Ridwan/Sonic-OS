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

  // 1. BASS STEM (< 220 Hz)
  const bassLpL = ctx.createBiquadFilter();
  const bassLpR = ctx.createBiquadFilter();
  bassLpL.type = 'lowpass';
  bassLpR.type = 'lowpass';
  bassLpL.frequency.value = 220;
  bassLpR.frequency.value = 220;
  const bassGainL = ctx.createGain();
  const bassGainR = ctx.createGain();
  splitter.connect(bassLpL, 0);
  splitter.connect(bassLpR, 1);
  bassLpL.connect(bassGainL).connect(merger, 0, 0);
  bassLpR.connect(bassGainR).connect(merger, 0, 1);

  // Mid-band (220 Hz – 4.2 kHz) split into Mid (Vocals/Center) & Side (Guitars/Keys)
  const midHpL = ctx.createBiquadFilter();
  const midHpR = ctx.createBiquadFilter();
  midHpL.type = 'highpass';
  midHpR.type = 'highpass';
  midHpL.frequency.value = 220;
  midHpR.frequency.value = 220;

  const midLpL = ctx.createBiquadFilter();
  const midLpR = ctx.createBiquadFilter();
  midLpL.type = 'lowpass';
  midLpR.type = 'lowpass';
  midLpL.frequency.value = 4200;
  midLpR.frequency.value = 4200;

  splitter.connect(midHpL, 0);
  splitter.connect(midHpR, 1);
  midHpL.connect(midLpL);
  midHpR.connect(midLpR);

  // 2. VOCALS / CENTER STEM (M = 0.5*L + 0.5*R)
  const midSum = ctx.createGain();
  const halfL = ctx.createGain();
  const halfR = ctx.createGain();
  halfL.gain.value = 0.5;
  halfR.gain.value = 0.5;
  midLpL.connect(halfL).connect(midSum);
  midLpR.connect(halfR).connect(midSum);

  const vocalsGain = ctx.createGain();
  midSum.connect(vocalsGain);
  vocalsGain.connect(merger, 0, 0);
  vocalsGain.connect(merger, 0, 1);

  // 3. INSTRUMENTS / STEREO SIDES STEM (S = 0.5*L - 0.5*R -> +S to L, -S to R)
  const sideSum = ctx.createGain();
  const sidePosL = ctx.createGain();
  const sideNegR = ctx.createGain();
  sidePosL.gain.value = 0.5;
  sideNegR.gain.value = -0.5;
  midLpL.connect(sidePosL).connect(sideSum);
  midLpR.connect(sideNegR).connect(sideSum);

  const instGainL = ctx.createGain();
  const instGainR = ctx.createGain();
  const invertSideR = ctx.createGain();
  invertSideR.gain.value = -1;
  sideSum.connect(instGainL).connect(merger, 0, 0);
  sideSum.connect(invertSideR).connect(instGainR).connect(merger, 0, 1);

  // 4. DRUMS / TRANSIENT AIR STEM (> 4.2 kHz)
  const highHpL = ctx.createBiquadFilter();
  const highHpR = ctx.createBiquadFilter();
  highHpL.type = 'highpass';
  highHpR.type = 'highpass';
  highHpL.frequency.value = 4200;
  highHpR.frequency.value = 4200;
  const drumsGainL = ctx.createGain();
  const drumsGainR = ctx.createGain();
  splitter.connect(highHpL, 0);
  splitter.connect(highHpR, 1);
  highHpL.connect(drumsGainL).connect(merger, 0, 0);
  highHpR.connect(drumsGainR).connect(merger, 0, 1);

  merger.connect(limiter).connect(getChannelInput('other', ctx));

  const setLevels = (levels: StemLevels) => {
    const t = ctx.currentTime;
    const clamp = (v: number) => Math.max(0, Math.min(1.5, v));
    const v = clamp(levels.vocals);
    const b = clamp(levels.bass);
    const i = clamp(levels.instruments);
    const d = clamp(levels.drums);

    vocalsGain.gain.setTargetAtTime(v, t, 0.03);
    bassGainL.gain.setTargetAtTime(b, t, 0.03);
    bassGainR.gain.setTargetAtTime(b, t, 0.03);
    instGainL.gain.setTargetAtTime(i, t, 0.03);
    instGainR.gain.setTargetAtTime(i, t, 0.03);
    drumsGainL.gain.setTargetAtTime(d, t, 0.03);
    drumsGainR.gain.setTargetAtTime(d, t, 0.03);
  };

  setLevels(initial);

  return {
    setLevels,
    destroy: () => {
      try {
        source.disconnect();
        limiter.disconnect();
      } catch {
        // ignore disconnect errors
      }
    },
  };
}

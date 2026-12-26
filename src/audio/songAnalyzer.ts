import { mod12, pitchClassToName } from '../theory/notes';

export interface AnalyzedChordSegment {
  startSec: number;
  endSec: number;
  symbol: string;
  rootPc: number;
  qualityId: string;
  confidence: number;
}

export interface AnalyzedFrameFeature {
  startSec: number;
  endSec: number;
  chroma: number[];
  rms: number;
  leadRatio: number;
}

export interface SongAnalysisResult {
  durationSec: number;
  detectedKey: string;
  segments: AnalyzedChordSegment[];
  uniqueChords: string[];
  progressionLine: string;
  frames: AnalyzedFrameFeature[];
}

// Krumhansl-Schmuckler key profiles (gold-standard MIR key correlation weights)
const KS_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const KS_MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

// Clean musical chord vocabulary: Major & Minor triads first, with 7ths requiring strong sustained evidence
const CHORD_TEMPLATES: { qualityId: string; suffix: string; intervals: number[]; penalty: number }[] = [
  { qualityId: 'Major', suffix: '', intervals: [0, 4, 7], penalty: 0 },
  { qualityId: 'Minor', suffix: 'm', intervals: [0, 3, 7], penalty: 0 },
  { qualityId: '7', suffix: '7', intervals: [0, 4, 7, 10], penalty: 0.11 },
  { qualityId: 'maj7', suffix: 'maj7', intervals: [0, 4, 7, 11], penalty: 0.125 },
  { qualityId: 'm7', suffix: 'm7', intervals: [0, 3, 7, 10], penalty: 0.11 },
];

// Keys that musicians naturally write with flats (F, Bb, Eb, Ab, Db, Gb Major; Dm, Gm, Cm, Fm, Bbm, Ebm Minor)
const FLAT_MAJOR_ROOTS = new Set([1, 3, 5, 6, 8, 10]);
const FLAT_MINOR_ROOTS = new Set([0, 2, 3, 5, 7, 10]);

/**
 * In-place Radix-2 Cooley-Tukey FFT (length must be a power of 2).
 */
function fftRadix2(re: Float32Array, im: Float32Array): void {
  const n = re.length;
  let j = 0;
  for (let i = 1; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tr = re[i];
      re[i] = re[j];
      re[j] = tr;
      const ti = im[i];
      im[i] = im[j];
      im[j] = ti;
    }
  }

  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const ang = (-2 * Math.PI) / len;
    const wReStep = Math.cos(ang);
    const wImStep = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      for (let k = 0; k < half; k++) {
        const uRe = re[i + k];
        const uIm = im[i + k];
        const vRe = re[i + k + half] * wRe - im[i + k + half] * wIm;
        const vIm = re[i + k + half] * wIm + im[i + k + half] * wRe;
        re[i + k] = uRe + vRe;
        im[i + k] = uIm + vIm;
        re[i + k + half] = uRe - vRe;
        im[i + k + half] = uIm - vIm;
        const nextWRe = wRe * wReStep - wIm * wImStep;
        wIm = wRe * wImStep + wIm * wReStep;
        wRe = nextWRe;
      }
    }
  }
}

function pearsonCorr12(x: number[], y: number[]): number {
  let mx = 0;
  let my = 0;
  for (let i = 0; i < 12; i++) {
    mx += x[i];
    my += y[i];
  }
  mx /= 12;
  my /= 12;
  let num = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < 12; i++) {
    const vx = x[i] - mx;
    const vy = y[i] - my;
    num += vx * vy;
    dx += vx * vx;
    dy += vy * vy;
  }
  const denom = Math.sqrt(dx * dy);
  return denom > 1e-9 ? num / denom : 0;
}

function detectGlobalKeyKS(
  meanChroma: number[],
  meanBass: number[],
  firstBassPc: number | null,
  preferFlats: boolean
): { rootPc: number; isMinor: boolean; label: string; useFlats: boolean } {
  // Blend harmonic mids with bass-root energy so high vocal melodies can't hijack the key from the harmony
  const blended = new Array<number>(12);
  for (let i = 0; i < 12; i++) {
    blended[i] = 0.65 * (meanChroma[i] ?? 0) + 0.35 * (meanBass[i] ?? 0);
  }

  let bestScore = -999;
  let bestRoot = 0;
  let bestMinor = false;

  for (let root = 0; root < 12; root++) {
    const rot = new Array<number>(12);
    for (let i = 0; i < 12; i++) rot[i] = blended[mod12(root + i)];
    const bassBoost = (meanBass[root] ?? 0) * 0.22 + (firstBassPc === root ? 0.12 : 0);
    const majScore = pearsonCorr12(rot, KS_MAJOR) + bassBoost;
    const minScore = pearsonCorr12(rot, KS_MINOR) + bassBoost;

    if (majScore > bestScore) {
      bestScore = majScore;
      bestRoot = root;
      bestMinor = false;
    }
    if (minScore > bestScore) {
      bestScore = minScore;
      bestRoot = root;
      bestMinor = true;
    }
  }

  const useFlats =
    preferFlats || (bestMinor ? FLAT_MINOR_ROOTS.has(bestRoot) : FLAT_MAJOR_ROOTS.has(bestRoot));

  return {
    rootPc: bestRoot,
    isMinor: bestMinor,
    useFlats,
    label: `${pitchClassToName(bestRoot, useFlats)} ${bestMinor ? 'Minor' : 'Major'}`,
  };
}

function isChordDiatonicToKey(
  chordRoot: number,
  qualityId: string,
  keyRoot: number,
  isMinorKey: boolean
): boolean {
  const iv = mod12(chordRoot - keyRoot);
  const isMin = qualityId === 'Minor' || qualityId === 'm7';
  const isMaj = qualityId === 'Major' || qualityId === 'maj7' || qualityId === '7';
  if (!isMinorKey) {
    if (isMaj && (iv === 0 || iv === 5 || iv === 7)) return true; // I, IV, V
    if (isMin && (iv === 2 || iv === 4 || iv === 9)) return true; // ii, iii, vi
    return false;
  }
  if (isMin && (iv === 0 || iv === 5 || iv === 7)) return true; // i, iv, v
  if (isMaj && (iv === 3 || iv === 7 || iv === 8 || iv === 10)) return true; // bIII, V, bVI, bVII
  return false;
}

/**
 * Estimates slight global tuning deviation (tape varispeed / non-440Hz rock guitars)
 * from spectral peaks and returns calibrated A4 frequency in Hz.
 */
function estimateTuningA4(mags: Float32Array, sampleRate: number, fftSize: number): number {
  const binHz = sampleRate / fftSize;
  const minBin = Math.max(2, Math.floor(110 / binHz));
  const maxBin = Math.min(fftSize / 2 - 2, Math.ceil(1200 / binHz));
  let sinSum = 0;
  let cosSum = 0;

  for (let i = minBin; i <= maxBin; i++) {
    const m = mags[i];
    if (m > mags[i - 1] && m > mags[i + 1] && m > 0.08) {
      const alpha = mags[i - 1];
      const beta = m;
      const gamma = mags[i + 1];
      // Peak curvature denominator is strictly positive: 2*beta - alpha - gamma > 0
      const denom = 2 * beta - alpha - gamma;
      const p = denom > 1e-6 ? (0.5 * (gamma - alpha)) / denom : 0;
      const exactHz = (i + Math.max(-0.5, Math.min(0.5, p))) * binHz;
      const exactMidi = 69 + 12 * Math.log2(exactHz / 440);
      const dev = exactMidi - Math.round(exactMidi); // -0.5 .. +0.5 semitones
      const angle = dev * 2 * Math.PI;
      sinSum += Math.sin(angle) * m;
      cosSum += Math.cos(angle) * m;
    }
  }

  if (Math.hypot(sinSum, cosSum) < 0.05) return 440;
  const meanDevSemitones = Math.atan2(sinSum, cosSum) / (2 * Math.PI);
  if (Math.abs(meanDevSemitones) < 0.08) return 440;
  const clamped = Math.max(-0.35, Math.min(0.35, meanDevSemitones));
  return 440 * Math.pow(2, clamped / 12);
}

function median3(a: number, b: number, c: number): number {
  if (a > b) {
    if (b > c) return b;
    return a > c ? c : a;
  }
  if (a > c) return a;
  return b > c ? c : b;
}

interface ChordState {
  rootPc: number;
  qualityId: string;
  symbol: string;
  vec: number[];
  vecMag: number;
  penalty: number;
  isDiatonic: boolean;
  requiredExtraPc: number | null;
}

function runViterbi(
  emitScores: Float32Array,
  T: number,
  S: number,
  switchPenalty: number,
  allowedMask?: Uint8Array
): Int16Array {
  const dp = new Float32Array(T * S);
  const back = new Int16Array(T * S);

  for (let t = 0; t < T; t++) {
    for (let s = 0; s < S; s++) {
      if (allowedMask && allowedMask[s] === 0) {
        dp[t * S + s] = -1e8;
        back[t * S + s] = -1;
        continue;
      }
      const emit = emitScores[t * S + s];
      if (t === 0) {
        dp[s] = emit;
        back[s] = -1;
      } else {
        let bestPrevScore = -1e9;
        let bestPrev = 0;
        const prevRow = (t - 1) * S;
        for (let ps = 0; ps < S; ps++) {
          if (allowedMask && allowedMask[ps] === 0) continue;
          const score = dp[prevRow + ps] - (ps === s ? 0 : switchPenalty);
          if (score > bestPrevScore) {
            bestPrevScore = score;
            bestPrev = ps;
          }
        }
        dp[t * S + s] = bestPrevScore + emit;
        back[t * S + s] = bestPrev;
      }
    }
  }

  const path = new Int16Array(T);
  let bestLast = 0;
  let bestLastScore = -1e9;
  const lastRow = (T - 1) * S;
  for (let s = 0; s < S; s++) {
    if (allowedMask && allowedMask[s] === 0) continue;
    if (dp[lastRow + s] > bestLastScore) {
      bestLastScore = dp[lastRow + s];
      bestLast = s;
    }
  }
  path[T - 1] = bestLast;
  for (let t = T - 2; t >= 0; t--) {
    const prev = back[(t + 1) * S + path[t + 1]];
    path[t] = prev >= 0 ? prev : bestLast;
  }
  return path;
}

/**
 * Analyzes raw mono PCM samples offline using a 2-pass MIR pipeline:
 * 1. Multi-frame averaged FFT + silence gating + parabolic auto-tuning calibration
 * 2. Dual-band power-weighted chromagram (mids + bass root) + 3-frame median denoising
 * 3. Krumhansl-Schmuckler global key detection (with natural flat/sharp spelling)
 * 4. 2-Pass Core-Vocabulary Viterbi HMM decoding — eliminates single-frame vocal/drum
 *    hallucinations so a 4–8 chord song stays a clean 4–10 chords instead of 30+ noisy guesses.
 */
export function analyzePcmChords(
  samples: Float32Array,
  sampleRate: number,
  windowSec = 1.5,
  preferFlats = false
): SongAnalysisResult {
  const durationSec = samples.length / sampleRate;
  const fftSize = 4096;
  const hopSamples = Math.max(fftSize, Math.floor(sampleRate * windowSec));

  const hann = new Float32Array(fftSize);
  for (let i = 0; i < fftSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (fftSize - 1)));
  }

  const re = new Float32Array(fftSize);
  const im = new Float32Array(fftSize);
  const avgMags = new Float32Array(fftSize / 2);
  const globalSpec = new Float32Array(fftSize / 2);

  const binHz = sampleRate / fftSize;
  const leadBinStart = Math.max(1, Math.floor(850 / binHz));
  const leadBinEnd = Math.min(fftSize / 2 - 1, Math.ceil(3600 / binHz));

  const windowSpectra: Array<{
    startSec: number;
    endSec: number;
    mags: Float32Array;
    rms: number;
    leadRatio: number;
  }> = [];

  for (let start = 0; start + fftSize <= samples.length; start += hopSamples) {
    const winEnd = Math.min(samples.length, start + hopSamples);
    const winSpan = Math.max(fftSize, winEnd - start);

    let sumSq = 0;
    const stepStride = Math.max(1, Math.floor((winEnd - start) / 2048));
    let rmsCount = 0;
    for (let i = start; i < winEnd; i += stepStride) {
      const v = samples[i];
      sumSq += v * v;
      rmsCount++;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, rmsCount));

    avgMags.fill(0);
    const subOffsets = [
      start,
      start + Math.max(0, Math.floor((winSpan - fftSize) * 0.5)),
      Math.max(start, winEnd - fftSize),
    ];
    for (const off of subOffsets) {
      const safeOff = Math.max(0, Math.min(samples.length - fftSize, off));
      for (let i = 0; i < fftSize; i++) {
        re[i] = samples[safeOff + i] * hann[i];
        im[i] = 0;
      }
      fftRadix2(re, im);
      for (let i = 0; i < fftSize / 2; i++) {
        avgMags[i] += Math.sqrt(re[i] * re[i] + im[i] * im[i]) / subOffsets.length;
      }
    }

    let maxMag = 1e-6;
    let totalSpec = 1e-6;
    let leadSpec = 0;
    for (let i = 1; i < fftSize / 2; i++) {
      const m = avgMags[i];
      if (m > maxMag) maxMag = m;
      const e = m * m;
      totalSpec += e;
      if (i >= leadBinStart && i <= leadBinEnd) leadSpec += e;
    }

    const normMags = new Float32Array(fftSize / 2);
    for (let i = 1; i < fftSize / 2; i++) {
      normMags[i] = avgMags[i] / maxMag;
    }

    windowSpectra.push({
      startSec: start / sampleRate,
      endSec: Math.min(durationSec, (start + hopSamples) / sampleRate),
      mags: normMags,
      rms,
      leadRatio: leadSpec / totalSpec,
    });
  }

  if (windowSpectra.length === 0) {
    return {
      durationSec,
      detectedKey: 'Unknown',
      segments: [],
      uniqueChords: [],
      progressionLine: '',
      frames: [],
    };
  }

  const maxWindowRms = Math.max(...windowSpectra.map(w => w.rms), 1e-6);
  const activeSilenceFloor = maxWindowRms * 0.06;

  // Accumulate global spectrum only from audible musical frames
  globalSpec.fill(0);
  let activeSpecCount = 0;
  for (const ws of windowSpectra) {
    if (ws.rms < activeSilenceFloor) continue;
    activeSpecCount++;
    for (let i = 1; i < ws.mags.length; i++) globalSpec[i] += ws.mags[i];
  }
  const specDiv = Math.max(1, activeSpecCount);
  for (let i = 0; i < globalSpec.length; i++) globalSpec[i] /= specDiv;
  const calibratedA4 = estimateTuningA4(globalSpec, sampleRate, fftSize);

  const rawChromas: number[][] = [];
  const rawBass: number[][] = [];
  const silentFlags: boolean[] = [];

  for (const ws of windowSpectra) {
    const isSilent = ws.rms < activeSilenceFloor;
    silentFlags.push(isSilent);
    const chroma = new Array<number>(12).fill(0);
    const bass = new Array<number>(12).fill(0);
    const mags = ws.mags;

    if (!isSilent) {
      // Compute spectral noise floor across musical bins so we only keep real tonal peaks
      let binSum = 0;
      let binCount = 0;
      for (let i = 1; i < mags.length; i++) {
        const hz = i * binHz;
        if (hz >= 45 && hz <= 2000) {
          binSum += mags[i];
          binCount++;
        }
      }
      const specFloor = (binSum / Math.max(1, binCount)) * 1.15;

      for (let i = 1; i < mags.length; i++) {
        const rawM = mags[i];
        const m = rawM - specFloor;
        if (m <= 0.025) continue;
        const hz = i * binHz;
        if (hz < 45 || hz > 2000) continue;

        const exactMidi = 69 + 12 * Math.log2(hz / calibratedA4);
        const nearestMidi = Math.round(exactMidi);
        const dist = Math.abs(exactMidi - nearestMidi);
        const pitchWeight = Math.max(0, Math.cos(dist * Math.PI));
        // Soft-compressed peak energy (sqrt) stops a single loud lead vocal from crushing 3 backing chord notes
        const tonalMag = Math.sqrt(m) * pitchWeight;
        const pc = mod12(nearestMidi);

        if (hz <= 165) bass[pc] += tonalMag;
        else if (hz <= 215) bass[pc] += tonalMag * 0.35;

        // Emphasize harmonic backing body (75–580 Hz) over upper lead-vocal solo presence (>650 Hz)
        if (hz >= 75 && hz <= 2000) {
          const bandWeight = hz <= 580 ? 1.0 : 0.48;
          chroma[pc] += tonalMag * bandWeight;
        }
      }
    }

    // Soft-clip each pitch class via tanh so one dominant note can never outweigh a full triad
    const maxRawC = Math.max(...chroma, 1e-6);
    const compressedC = chroma.map(v => Math.tanh((v / maxRawC) * 1.6));
    const maxC = Math.max(...compressedC, 1e-6);
    const maxB = Math.max(...bass, 1e-6);
    rawChromas.push(isSilent ? new Array<number>(12).fill(0) : compressedC.map(v => v / maxC));
    rawBass.push(isSilent ? new Array<number>(12).fill(0) : bass.map(v => v / maxB));
  }

  // Apply gentle 3-frame median smoothing on long songs (>= 16 frames) to suppress 1-frame vocal/snare bleed
  const useMedian = windowSpectra.length >= 16 && windowSec <= 1.25;
  const frames: AnalyzedFrameFeature[] = [];
  const bassChromas: number[][] = [];
  const meanChroma = new Array<number>(12).fill(0);
  const meanBass = new Array<number>(12).fill(0);
  let audibleFrameCount = 0;

  for (let t = 0; t < windowSpectra.length; t++) {
    let ch = rawChromas[t];
    let bs = rawBass[t];
    if (useMedian && t > 0 && t < windowSpectra.length - 1 && !silentFlags[t]) {
      ch = new Array<number>(12);
      bs = new Array<number>(12);
      for (let p = 0; p < 12; p++) {
        ch[p] = median3(rawChromas[t - 1][p], rawChromas[t][p], rawChromas[t + 1][p]);
        bs[p] = median3(rawBass[t - 1][p], rawBass[t][p], rawBass[t + 1][p]);
      }
    }

    if (!silentFlags[t]) {
      audibleFrameCount++;
      for (let p = 0; p < 12; p++) {
        meanChroma[p] += ch[p];
        meanBass[p] += bs[p];
      }
    }

    frames.push({
      startSec: windowSpectra[t].startSec,
      endSec: windowSpectra[t].endSec,
      chroma: ch,
      rms: windowSpectra[t].rms,
      leadRatio: windowSpectra[t].leadRatio,
    });
    bassChromas.push(bs);
  }

  const audibleDiv = Math.max(1, audibleFrameCount);
  for (let p = 0; p < 12; p++) {
    meanChroma[p] /= audibleDiv;
    meanBass[p] /= audibleDiv;
  }

  // Find opening audible bass root as a gentle tonic tie-breaker
  let firstBassPc: number | null = null;
  for (let t = 0; t < frames.length; t++) {
    if (silentFlags[t]) continue;
    const bs = bassChromas[t];
    let maxVal = 0;
    let maxPc = -1;
    for (let p = 0; p < 12; p++) {
      if (bs[p] > maxVal) {
        maxVal = bs[p];
        maxPc = p;
      }
    }
    if (maxPc >= 0 && maxVal > 0.25) {
      firstBassPc = maxPc;
      break;
    }
  }

  const key = detectGlobalKeyKS(meanChroma, meanBass, firstBassPc, preferFlats);

  const states: ChordState[] = [];
  for (let root = 0; root < 12; root++) {
    for (const tpl of CHORD_TEMPLATES) {
      const vec = new Array<number>(12).fill(0);
      tpl.intervals.forEach((iv, idx) => {
        vec[mod12(root + iv)] = idx === 0 ? 1.25 : 1.0;
      });
      const vecMag = Math.sqrt(vec.reduce((s, v) => s + v * v, 0));
      const isDiatonic = isChordDiatonicToKey(root, tpl.qualityId, key.rootPc, key.isMinor);
      states.push({
        rootPc: root,
        qualityId: tpl.qualityId,
        symbol: pitchClassToName(root, key.useFlats) + tpl.suffix,
        vec,
        vecMag,
        penalty: tpl.penalty,
        isDiatonic,
        requiredExtraPc: tpl.intervals.length >= 4 ? mod12(root + tpl.intervals[3]) : null,
      });
    }
  }

  const T = frames.length;
  const S = states.length;
  const emitScores = new Float32Array(T * S);

  for (let t = 0; t < T; t++) {
    const ch = frames[t].chroma;
    const bs = bassChromas[t];
    const chMag = Math.sqrt(ch.reduce((s, v) => s + v * v, 0)) + 1e-6;
    const isSilent = silentFlags[t];

    for (let s = 0; s < S; s++) {
      const st = states[s];
      if (isSilent) {
        emitScores[t * S + s] = st.isDiatonic && st.qualityId === (key.isMinor ? 'Minor' : 'Major') && st.rootPc === key.rootPc ? 0.1 : 0;
        continue;
      }
      let dot = 0;
      for (let p = 0; p < 12; p++) dot += ch[p] * st.vec[p];
      const cosSim = dot / (chMag * st.vecMag);
      const bassRootBonus = (bs[st.rootPc] ?? 0) * 0.28;
      const diatonicBonus = st.isDiatonic ? 0.085 : 0;
      const missingSeventhPenalty =
        st.requiredExtraPc !== null && (ch[st.requiredExtraPc] ?? 0) < 0.56 ? 0.28 : 0;
      emitScores[t * S + s] =
        cosSim + bassRootBonus + diatonicBonus - st.penalty - missingSeventhPenalty;
    }
  }

  // Pass 1: Initial Viterbi chord path
  const switchPenaltyPass1 = T >= 8 ? 0.045 : 0.015;
  let path = runViterbi(emitScores, T, S, switchPenaltyPass1);

  // Pass 2 (Core-Vocabulary Pruning on full songs >= 18 frames / ~25s+):
  // Real pop/rock songs revolve around 4–10 core chords (diatonic key chords + any recurring borrowed chords).
  // Pruning 1-frame outlier vocal/transition hallucinations eliminates 30+ bogus chord clutter!
  if (T >= 18) {
    const stateCounts = new Int32Array(S);
    for (let t = 0; t < T; t++) {
      if (!silentFlags[t]) stateCounts[path[t]]++;
    }

    const allowed = new Uint8Array(S);
    // Always allow the 6 core diatonic Major/Minor triads of the detected key
    for (let s = 0; s < S; s++) {
      if (states[s].isDiatonic && (states[s].qualityId === 'Major' || states[s].qualityId === 'Minor')) {
        allowed[s] = 1;
      }
    }

    // Plus allow up to 4 strongest recurring non-diatonic / 7th chords that appear >= 3 frames (or >= 3% of song)
    const minRecurringFrames = Math.max(3, Math.ceil(audibleFrameCount * 0.03));
    const extras: Array<{ s: number; count: number }> = [];
    for (let s = 0; s < S; s++) {
      if (allowed[s] === 0 && stateCounts[s] >= minRecurringFrames) {
        extras.push({ s, count: stateCounts[s] });
      }
    }
    extras.sort((a, b) => b.count - a.count);
    for (const ex of extras.slice(0, 4)) {
      allowed[ex.s] = 1;
    }

    path = runViterbi(emitScores, T, S, 0.06, allowed);
  }

  const rawSegments: AnalyzedChordSegment[] = [];
  for (let t = 0; t < T; t++) {
    if (silentFlags[t] && rawSegments.length === 0) continue; // skip dead-silent pre-roll
    const st = states[path[t]];
    const conf = Math.max(0, Math.min(1, Number(emitScores[t * S + path[t]].toFixed(2))));
    const prev = rawSegments[rawSegments.length - 1];
    if (prev && prev.symbol === st.symbol) {
      prev.endSec = frames[t].endSec;
      prev.confidence = Math.max(prev.confidence, conf);
    } else {
      rawSegments.push({
        startSec: frames[t].startSec,
        endSec: frames[t].endSec,
        symbol: st.symbol,
        rootPc: st.rootPc,
        qualityId: st.qualityId,
        confidence: conf,
      });
    }
  }

  const progressionLine = rawSegments.map(s => s.symbol).join(' ');
  const uniqueChords = Array.from(new Set(rawSegments.map(s => s.symbol)));

  return {
    durationSec,
    detectedKey: key.label,
    segments: rawSegments,
    uniqueChords,
    progressionLine,
    frames,
  };
}

export function analyzeAudioBufferChords(
  buffer: AudioBuffer,
  windowSec = 1.5,
  preferFlats = false
): SongAnalysisResult {
  const ch0 = buffer.getChannelData(0);
  if (buffer.numberOfChannels === 1) {
    return analyzePcmChords(ch0, buffer.sampleRate, windowSec, preferFlats);
  }
  const ch1 = buffer.getChannelData(1);
  const mono = new Float32Array(ch0.length);
  for (let i = 0; i < ch0.length; i++) {
    mono[i] = 0.5 * (ch0[i] + ch1[i]);
  }
  return analyzePcmChords(mono, buffer.sampleRate, windowSec, preferFlats);
}

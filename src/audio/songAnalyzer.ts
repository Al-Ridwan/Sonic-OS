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
  subRatio?: number;
  airRatio?: number;
}

export interface SongAnalysisResult {
  durationSec: number;
  detectedKey: string;
  segments: AnalyzedChordSegment[];
  uniqueChords: string[];
  progressionLine: string;
  frames: AnalyzedFrameFeature[];
}

export interface AnalyzeChordsOptions {
  bpm?: number;
  beatOffsetSec?: number;
  keyOverride?: { rootPc: number; isMinor: boolean };
}

// Krumhansl-Schmuckler & Temperley blended key profiles for pop/rock/jazz audio
const KS_MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const KS_MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

interface ChordTemplateDef {
  qualityId: string;
  suffix: string;
  intervals: number[];
  weights: number[];
  penalty: number;
  definingThirdOffset: number;
  conflictingOffsets: number[];
  requiredSeventhOffset: number | null;
}

// Musical chord vocabulary: Major & Minor triads primary, plus sus4 and 7ths when explicitly supported
const CHORD_TEMPLATES: ChordTemplateDef[] = [
  {
    qualityId: 'Major',
    suffix: '',
    intervals: [0, 4, 7],
    weights: [1.15, 1.1, 0.75],
    penalty: 0,
    definingThirdOffset: 4,
    conflictingOffsets: [3],
    requiredSeventhOffset: null,
  },
  {
    qualityId: 'Minor',
    suffix: 'm',
    intervals: [0, 3, 7],
    weights: [1.15, 1.1, 0.75],
    penalty: 0,
    definingThirdOffset: 3,
    conflictingOffsets: [4],
    requiredSeventhOffset: null,
  },
  {
    qualityId: '5',
    suffix: '5',
    intervals: [0, 7],
    weights: [1.25, 1.0],
    penalty: 0.075,
    definingThirdOffset: 7, // checks root + 5th completeness instead of a 3rd
    conflictingOffsets: [3, 4], // yields to Major/Minor if a real 3rd is present
    requiredSeventhOffset: null,
  },
  {
    qualityId: 'sus4',
    suffix: 'sus4',
    intervals: [0, 5, 7],
    weights: [1.1, 1.15, 0.75],
    penalty: 0.17,
    definingThirdOffset: 5,
    conflictingOffsets: [3, 4],
    requiredSeventhOffset: null,
  },
  {
    qualityId: '7',
    suffix: '7',
    intervals: [0, 4, 7, 10],
    weights: [1.05, 1.0, 0.65, 0.9],
    penalty: 0.16,
    definingThirdOffset: 4,
    conflictingOffsets: [3, 11],
    requiredSeventhOffset: 10,
  },
  {
    qualityId: 'maj7',
    suffix: 'maj7',
    intervals: [0, 4, 7, 11],
    weights: [1.05, 1.0, 0.65, 0.9],
    penalty: 0.18,
    definingThirdOffset: 4,
    conflictingOffsets: [3, 10],
    requiredSeventhOffset: 11,
  },
  {
    qualityId: 'm7',
    suffix: 'm7',
    intervals: [0, 3, 7, 10],
    weights: [1.05, 1.0, 0.65, 0.9],
    penalty: 0.16,
    definingThirdOffset: 3,
    conflictingOffsets: [4, 11],
    requiredSeventhOffset: 10,
  },
];

// Keys naturally written with flats (F, Bb, Eb, Ab, Db, Gb Major; Dm, Gm, Cm, Fm, Bbm, Ebm Minor)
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

/**
 * 4-pole cascaded Butterworth anti-aliasing lowpass + integer decimation to ~11,025–12,000 Hz.
 * Gives 4x finer FFT bin resolution (~2.7 Hz/bin on 4096-pt FFT) so low bass roots (E1..C3)
 * resolve cleanly to exact semitones instead of smearing across 3–4 semitones.
 */
function downsampleForHarmonicAnalysis(
  samples: Float32Array,
  sampleRate: number
): { pcm: Float32Array; effRate: number } {
  const decim = Math.max(1, Math.floor(sampleRate / 11025));
  if (decim <= 1) {
    return { pcm: samples, effRate: sampleRate };
  }

  const effRate = sampleRate / decim;
  const fc = Math.min(2200, effRate * 0.43);

  // Design 2nd-order Butterworth lowpass biquad & cascade twice (4-pole -24 dB/oct)
  const ita = 1.0 / Math.tan((Math.PI * fc) / sampleRate);
  const q = Math.SQRT1_2;
  const b0 = 1.0 / (1.0 + (ita / q) + ita * ita);
  const b1 = 2 * b0;
  const b2 = b0;
  const a1 = 2.0 * (ita * ita - 1.0) * b0;
  const a2 = -(1.0 - (ita / q) + ita * ita) * b0;

  const outLen = Math.max(1, Math.floor(samples.length / decim));
  const out = new Float32Array(outLen);

  let x1a = 0, x2a = 0, y1a = 0, y2a = 0;
  let x1b = 0, x2b = 0, y1b = 0, y2b = 0;
  let outIdx = 0;

  for (let i = 0; i < samples.length; i++) {
    const x = samples[i];
    const ya = b0 * x + b1 * x1a + b2 * x2a + a1 * y1a + a2 * y2a;
    x2a = x1a;
    x1a = x;
    y2a = y1a;
    y1a = ya;

    const yb = b0 * ya + b1 * x1b + b2 * x2b + a1 * y1b + a2 * y2b;
    x2b = x1b;
    x1b = ya;
    y2b = y1b;
    y1b = yb;

    if (i % decim === 0 && outIdx < outLen) {
      out[outIdx++] = yb;
    }
  }

  return { pcm: out, effRate };
}

function median5(a: number, b: number, c: number, d: number, e: number): number {
  const lo1 = Math.min(a, b);
  const hi1 = Math.max(a, b);
  const lo2 = Math.min(d, e);
  const hi2 = Math.max(d, e);
  const x1 = Math.min(hi1, hi2);
  const x3 = Math.max(lo1, lo2);
  const m1 = Math.max(x1, c);
  const m2 = Math.min(m1, x3);
  return Math.max(Math.min(x1, c), m2);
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

function isChordDiatonicToKey(
  chordRoot: number,
  qualityId: string,
  keyRoot: number,
  isMinorKey: boolean
): boolean {
  const iv = mod12(chordRoot - keyRoot);
  const isMin = qualityId === 'Minor' || qualityId === 'm7';
  const isMaj = qualityId === 'Major' || qualityId === 'maj7' || qualityId === '7';
  if (qualityId === '5') {
    return !isMinorKey
      ? iv === 0 || iv === 2 || iv === 4 || iv === 5 || iv === 7 || iv === 9
      : iv === 0 || iv === 3 || iv === 5 || iv === 7 || iv === 8 || iv === 10;
  }
  if (qualityId === 'sus4') {
    return !isMinorKey
      ? iv === 0 || iv === 2 || iv === 5 || iv === 7 || iv === 9
      : iv === 0 || iv === 3 || iv === 5 || iv === 7 || iv === 10;
  }
  if (!isMinorKey) {
    if (isMaj && (iv === 0 || iv === 5 || iv === 7)) return true; // I, IV, V
    if (isMin && (iv === 2 || iv === 4 || iv === 9)) return true; // ii, iii, vi
    return false;
  }
  if (isMin && (iv === 0 || iv === 5 || iv === 7)) return true; // i, iv, v
  if (isMaj && (iv === 3 || iv === 7 || iv === 8 || iv === 10)) return true; // bIII, V, bVI, bVII
  return false;
}

function detectGlobalKeyKS(
  meanChroma: number[],
  meanBass: number[],
  triadRootHist: number[],
  minorRootHist: number[],
  firstBassPc: number | null,
  lastBassPc: number | null,
  preferFlats: boolean,
  override?: { rootPc: number; isMinor: boolean }
): { rootPc: number; isMinor: boolean; label: string; useFlats: boolean } {
  if (override) {
    const useFlats =
      preferFlats ||
      (override.isMinor ? FLAT_MINOR_ROOTS.has(override.rootPc) : FLAT_MAJOR_ROOTS.has(override.rootPc));
    return {
      rootPc: mod12(override.rootPc),
      isMinor: override.isMinor,
      useFlats,
      label: `${pitchClassToName(override.rootPc, useFlats)} ${override.isMinor ? 'Minor' : 'Major'}`,
    };
  }

  const blended = new Array<number>(12);
  for (let i = 0; i < 12; i++) {
    blended[i] = 0.62 * (meanChroma[i] ?? 0) + 0.38 * (meanBass[i] ?? 0);
  }

  let bestScore = -999;
  let bestRoot = 0;
  let bestMinor = false;

  for (let root = 0; root < 12; root++) {
    const rot = new Array<number>(12);
    for (let i = 0; i < 12; i++) rot[i] = blended[mod12(root + i)];

    const bassAnchor =
      (meanBass[root] ?? 0) * 0.20 +
      (firstBassPc === root ? 0.11 : 0) +
      (lastBassPc === root ? 0.06 : 0);

    // Diatonic triad progression coverage helps break Relative Major vs Relative Minor ties accurately!
    const majDiatonicCoverage =
      (triadRootHist[root] ?? 0) * 1.15 +
      (triadRootHist[mod12(root + 5)] ?? 0) * 0.9 +
      (triadRootHist[mod12(root + 7)] ?? 0) * 0.95 +
      (minorRootHist[mod12(root + 9)] ?? 0) * 0.85 +
      (minorRootHist[mod12(root + 2)] ?? 0) * 0.7 +
      (minorRootHist[mod12(root + 4)] ?? 0) * 0.65;

    const minDiatonicCoverage =
      (minorRootHist[root] ?? 0) * 1.2 +
      (minorRootHist[mod12(root + 5)] ?? 0) * 0.9 +
      ((minorRootHist[mod12(root + 7)] ?? 0) + (triadRootHist[mod12(root + 7)] ?? 0)) * 0.9 +
      (triadRootHist[mod12(root + 8)] ?? 0) * 0.85 +
      (triadRootHist[mod12(root + 10)] ?? 0) * 0.85 +
      (triadRootHist[mod12(root + 3)] ?? 0) * 0.75;

    const majScore = pearsonCorr12(rot, KS_MAJOR) + bassAnchor + majDiatonicCoverage * 0.22;
    const minScore = pearsonCorr12(rot, KS_MINOR) + bassAnchor + minDiatonicCoverage * 0.22;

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

/**
 * Estimates global tuning deviation (tape varispeed / non-440Hz instruments)
 * from high-resolution downsampled spectral peaks and returns calibrated A4 in Hz.
 */
function estimateTuningA4(mags: Float32Array, effRate: number, fftSize: number): number {
  const binHz = effRate / fftSize;
  const minBin = Math.max(2, Math.floor(100 / binHz));
  const maxBin = Math.min(mags.length - 2, Math.ceil(1300 / binHz));
  let sinSum = 0;
  let cosSum = 0;

  let maxMag = 1e-6;
  for (let i = minBin; i <= maxBin; i++) {
    if (mags[i] > maxMag) maxMag = mags[i];
  }
  const thresh = maxMag * 0.08;

  for (let i = minBin; i <= maxBin; i++) {
    const m = mags[i];
    if (m > mags[i - 1] && m > mags[i + 1] && m > thresh) {
      const alpha = mags[i - 1];
      const beta = m;
      const gamma = mags[i + 1];
      const denom = 2 * beta - alpha - gamma;
      const p = denom > 1e-6 ? (0.5 * (gamma - alpha)) / denom : 0;
      const exactHz = (i + Math.max(-0.5, Math.min(0.5, p))) * binHz;
      const exactMidi = 69 + 12 * Math.log2(exactHz / 440);
      const dev = exactMidi - Math.round(exactMidi);
      const angle = dev * 2 * Math.PI;
      sinSum += Math.sin(angle) * m;
      cosSum += Math.cos(angle) * m;
    }
  }

  if (Math.hypot(sinSum, cosSum) < maxMag * 0.05) return 440;
  const meanDevSemitones = Math.atan2(sinSum, cosSum) / (2 * Math.PI);
  if (Math.abs(meanDevSemitones) < 0.07) return 440;
  const clamped = Math.max(-0.35, Math.min(0.35, meanDevSemitones));
  return 440 * Math.pow(2, clamped / 12);
}

interface SpectralPeak {
  hz: number;
  amp: number;
}

/**
 * Extracts parabolically-interpolated tonal peaks from an HPSS harmonic spectrum,
 * removes local broadband noise floor, and performs sub-harmonic overtone suppression
 * (removing 2f, 3f [5th], 4f, 5f [M3], and 6f ghosts radiated by bass & low-mid notes).
 */
function extractOvertoneCleanedPeaks(
  spec: Float32Array,
  binHz: number,
  minHz: number,
  maxHz: number
): SpectralPeak[] {
  const minBin = Math.max(2, Math.floor(minHz / binHz));
  const maxBin = Math.min(spec.length - 2, Math.ceil(maxHz / binHz));
  if (maxBin <= minBin) return [];

  // 1. Register-adaptive local spectral noise-floor subtraction:
  // Use a narrow ±3 bin window in the bass (<180 Hz) so low roots (Ab1/F1/A1) aren't wiped out,
  // and ±14 bins (~±38 Hz) above 180 Hz to flatten 1/f tilt and suppress residual drum/reverb wash.
  const clean = new Float32Array(maxBin + 2);
  let peakMax = 1e-6;
  for (let k = minBin; k <= maxBin; k++) {
    const hz = k * binHz;
    const r = hz < 180 ? 3 : 14;
    let sum = 0;
    let cnt = 0;
    for (let j = Math.max(1, k - r); j <= Math.min(spec.length - 1, k + r); j++) {
      sum += spec[j];
      cnt++;
    }
    const localMean = sum / Math.max(1, cnt);
    const val = Math.max(0, spec[k] - localMean * (hz < 180 ? 0.75 : 1.05));
    clean[k] = val;
    if (val > peakMax) peakMax = val;
  }

  // 2. Parabolic peak picking (sorted naturally from lowest frequency to highest)
  const peaks: SpectralPeak[] = [];
  const ampFloor = peakMax * 0.025;
  for (let k = minBin; k <= maxBin; k++) {
    const beta = clean[k];
    if (beta <= ampFloor) continue;
    const alpha = clean[k - 1];
    const gamma = clean[k + 1];
    if (beta > alpha && beta >= gamma) {
      const denom = 2 * beta - alpha - gamma;
      const p = denom > 1e-6 ? Math.max(-0.5, Math.min(0.5, (0.5 * (gamma - alpha)) / denom)) : 0;
      const exactHz = (k + p) * binHz;
      const exactAmp = beta - 0.25 * (alpha - gamma) * p;
      peaks.push({ hz: exactHz, amp: exactAmp });
    }
  }

  // 3. Gentle sub-harmonic overtone deconvolution:
  // Tame bass overtones (2f..6f) without erasing real guitar/piano 3rds & 5ths.
  const harmonicFactors: Array<[number, number]> = [
    [2, 0.25],
    [3, 0.22], // gently tame 5th overtone without erasing real P5
    [4, 0.15],
    [5, 0.14], // gently tame M3 overtone without flipping Major -> Minor
    [6, 0.10],
  ];

  for (let i = 0; i < peaks.length; i++) {
    const fund = peaks[i];
    if (fund.amp <= ampFloor * 0.5 || fund.hz > 700) continue;
    for (const [mult, weight] of harmonicFactors) {
      const targetHz = fund.hz * mult;
      if (targetHz > maxHz) break;
      const tolHz = targetHz * 0.019; // ~32 cents harmonic match window
      for (let j = i + 1; j < peaks.length; j++) {
        const cand = peaks[j];
        if (cand.hz > targetHz + tolHz) break;
        if (cand.hz >= targetHz - tolHz) {
          // Preserve a small floor if an actual loud chord note coincides with 2f or 3f
          const sub = fund.amp * weight;
          cand.amp = Math.max(cand.amp * 0.16, cand.amp - sub);
        }
      }
    }
  }

  return peaks.filter(pk => pk.amp > ampFloor * 0.35);
}

interface ChordState {
  rootPc: number;
  qualityId: string;
  symbol: string;
  inPcs: number[];
  inWeights: number[];
  weightSum: number;
  outPcs: number[];
  definingThirdPc: number;
  conflictingPcs: number[];
  requiredSeventhPc: number | null;
  penalty: number;
  isDiatonic: boolean;
}

function scoreChordEmission(
  ch: number[],
  bs: number[],
  maxBass: number,
  st: ChordState,
  includeDiatonicBonus: boolean
): number {
  let inSum = 0;
  for (let i = 0; i < st.inPcs.length; i++) {
    inSum += (ch[st.inPcs[i]] ?? 0) * st.inWeights[i];
  }
  const inScore = inSum / st.weightSum;

  let outSum = 0;
  for (let i = 0; i < st.outPcs.length; i++) {
    outSum += ch[st.outPcs[i]] ?? 0;
  }
  const meanOut = outSum / Math.max(1, st.outPcs.length);

  let conflictMax = 0;
  for (let i = 0; i < st.conflictingPcs.length; i++) {
    const v = ch[st.conflictingPcs[i]] ?? 0;
    if (v > conflictMax) conflictMax = v;
  }

  const rootVal = ch[st.rootPc] ?? 0;
  const thirdVal = ch[st.definingThirdPc] ?? 0;
  const triadCompleteness = 0.20 * Math.min(rootVal, thirdVal);

  let bassScore = 0;
  if (maxBass > 0.18) {
    const bRoot = bs[st.rootPc] ?? 0;
    const bThird = bs[st.definingThirdPc] ?? 0;
    const bFifth = bs[mod12(st.rootPc + 7)] ?? 0;
    const bestChordBass = Math.max(bRoot, bThird * 0.45, bFifth * 0.3);
    bassScore = 0.48 * bRoot + 0.08 * bThird - 0.14 * Math.max(0, maxBass - bestChordBass);
  }

  const diatonicBonus = includeDiatonicBonus && st.isDiatonic ? 0.068 : 0;
  const rootEnergy = Math.max(0.001, ch[st.rootPc] ?? 0);
  const thirdRatio = thirdVal / rootEnergy;
  const seventhVal = st.requiredSeventhPc !== null ? (ch[st.requiredSeventhPc] ?? 0) : 0;
  const seventhRatio = seventhVal / rootEnergy;
  // Penalize missing 3rd on triads/7ths so slash-bass inversions (e.g. G#m/D#) don't flip to a fake D#m/D# chord
  const missingThirdPenalty =
    st.qualityId !== '5' && st.qualityId !== 'sus4' && thirdVal < 0.25 && thirdRatio < 0.28
      ? 0.24
      : 0;
  const missingSeventhPenalty =
    st.requiredSeventhPc !== null && seventhVal < 0.32 && seventhRatio < 0.28 ? 0.28 : 0;
  const weakSusPenalty =
    st.qualityId === 'sus4' && thirdVal < 0.56 ? 0.24 : 0;

  const conflictWeight = st.qualityId === '5' ? 0.34 : 0.22;

  let score =
    inScore +
    triadCompleteness +
    bassScore +
    diatonicBonus -
    0.33 * meanOut -
    conflictWeight * conflictMax -
    st.penalty -
    missingThirdPenalty -
    missingSeventhPenalty -
    weakSusPenalty;

  // 1) Stop power chords ('5') from stealing piano/acoustic triads, 7ths, or slash inversions
  //    (e.g. G#m/D# -> D#5). Real power chords have a strong 5th (+7) and no real 3rd (+3/+4).
  if (st.qualityId === '5') {
    const fifthRatio = (ch[mod12(st.rootPc + 7)] ?? 0) / rootEnergy;
    const maj3 = (ch[mod12(st.rootPc + 4)] ?? 0) / rootEnergy;
    const min3 = (ch[mod12(st.rootPc + 3)] ?? 0) / rootEnergy;
    if (maj3 > 0.38 || min3 > 0.38 || fifthRatio < 0.45) {
      score -= Math.max(0.18, Math.abs(score) * 0.18);
    }
  }

  // 2) Let 7th chords (maj7, 7, m7) beat plain triads when BOTH the 3rd and 7th are clearly audible.
  if (
    st.requiredSeventhPc !== null &&
    thirdRatio > 0.32 &&
    seventhRatio > 0.28
  ) {
    const boost = Math.min(0.28, 0.14 + 0.22 * Math.min(1, seventhRatio));
    score += boost;
  }

  return score;
}

function runViterbi(
  emitScores: Float32Array,
  T: number,
  S: number,
  switchPenalty: number,
  stateRoots?: Int8Array,
  allowedMask?: Uint8Array
): Int16Array {
  const dp = new Float32Array(T * S);
  const back = new Int16Array(T * S);
  const sameRootPenalty = switchPenalty * 0.38;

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
        const curRoot = stateRoots ? stateRoots[s] : -1;
        for (let ps = 0; ps < S; ps++) {
          if (allowedMask && allowedMask[ps] === 0) continue;
          const pen =
            ps === s
              ? 0
              : stateRoots && stateRoots[ps] === curRoot
                ? sameRootPenalty
                : switchPenalty;
          const score = dp[prevRow + ps] - pen;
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

function buildChordStates(
  keyRootPc: number,
  isMinorKey: boolean,
  useFlats: boolean
): ChordState[] {
  const states: ChordState[] = [];
  for (let root = 0; root < 12; root++) {
    for (const tpl of CHORD_TEMPLATES) {
      const inPcs = tpl.intervals.map(iv => mod12(root + iv));
      const inSet = new Set(inPcs);
      const outPcs: number[] = [];
      for (let pc = 0; pc < 12; pc++) {
        if (!inSet.has(pc)) outPcs.push(pc);
      }
      const weightSum = tpl.weights.reduce((s, w) => s + w, 0);
      states.push({
        rootPc: root,
        qualityId: tpl.qualityId,
        symbol: pitchClassToName(root, useFlats) + tpl.suffix,
        inPcs,
        inWeights: tpl.weights,
        weightSum,
        outPcs,
        definingThirdPc: mod12(root + tpl.definingThirdOffset),
        conflictingPcs: tpl.conflictingOffsets.map(iv => mod12(root + iv)),
        requiredSeventhPc:
          tpl.requiredSeventhOffset !== null ? mod12(root + tpl.requiredSeventhOffset) : null,
        penalty: tpl.penalty,
        isDiatonic: isChordDiatonicToKey(root, tpl.qualityId, keyRootPc, isMinorKey),
      });
    }
  }
  return states;
}

/**
 * Studio MIR Chord & Key Analyzer:
 * 1. Full-bandwidth 4-band dynamic envelope extraction (Sub / Mids / Lead / Air)
 * 2. 4x anti-aliased Butterworth downsampling (~11 kHz) -> 4096-pt STFT (~2.7 Hz/bin bass resolution!)
 * 3. Fitzgerald 5-frame Temporal Median HPSS (wipes out kick/snare/hi-hat drum transients)
 * 4. Parabolic peak picking + sub-harmonic overtone deconvolution (removes 3f 5th & 5f Major-3rd ghosts)
 * 5. Beat-synchronized half-bar / bar windowing + non-chord-tone penalized 2-pass Viterbi HMM
 */
export function analyzePcmChords(
  samples: Float32Array,
  sampleRate: number,
  windowSec = 1.5,
  preferFlats = false,
  options?: AnalyzeChordsOptions
): SongAnalysisResult {
  const durationSec = samples.length / sampleRate;
  if (samples.length < 512 || durationSec <= 0.05) {
    return {
      durationSec,
      detectedKey: 'Unknown',
      segments: [],
      uniqueChords: [],
      progressionLine: '',
      frames: [],
    };
  }

  // 1. Fine-grained 0.35s frames so Viterbi detects exact chord changes regardless of tempo drift
  const windows: Array<{ startSec: number; endSec: number }> = [];
  const stepSec = Math.max(0.25, Math.min(0.4, windowSec > 0 ? Math.min(windowSec, 0.35) : 0.35));
  for (let t = 0; t + 0.15 < durationSec; t += stepSec) {
    const end = Math.min(durationSec, t + stepSec);
    if (durationSec - end < stepSec * 0.4) {
      windows.push({ startSec: t, endSec: durationSec });
      break;
    }
    windows.push({ startSec: t, endSec: end });
  }

  if (windows.length === 0) {
    windows.push({ startSec: 0, endSec: durationSec });
  }

  // 2. Fast full-bandwidth 4-band energy pass per window (preserves >2.4kHz lead & cymbal air metrics)
  const alphaSub = 1 - Math.exp((-2 * Math.PI * 185) / sampleRate);
  const alphaMid = 1 - Math.exp((-2 * Math.PI * 880) / sampleRate);
  const alphaAir = 1 - Math.exp((-2 * Math.PI * 3000) / sampleRate);
  let lpS = 0, lpM = 0, lpA = 0;

  const winRms = new Float32Array(windows.length);
  const winLeadRatio = new Float32Array(windows.length);
  const winSubRatio = new Float32Array(windows.length);
  const winAirRatio = new Float32Array(windows.length);

  const stride = Math.max(1, Math.floor(sampleRate / 11025));
  for (let w = 0; w < windows.length; w++) {
    const s0 = Math.max(0, Math.floor(windows[w].startSec * sampleRate));
    const s1 = Math.min(samples.length, Math.floor(windows[w].endSec * sampleRate));
    let sumSq = 0, eSub = 0, eMid = 0, eLead = 0, eAir = 0, cnt = 0;
    const effAlphaSub = Math.min(0.95, alphaSub * stride);
    const effAlphaMid = Math.min(0.95, alphaMid * stride);
    const effAlphaAir = Math.min(0.98, alphaAir * stride);

    for (let i = s0; i < s1; i += stride) {
      const x = samples[i];
      sumSq += x * x;
      lpS += effAlphaSub * (x - lpS);
      lpM += effAlphaMid * (x - lpM);
      lpA += effAlphaAir * (x - lpA);
      const sub = lpS;
      const mid = lpM - lpS;
      const lead = lpA - lpM;
      const air = x - lpA;
      eSub += sub * sub;
      eMid += mid * mid;
      eLead += lead * lead;
      eAir += air * air;
      cnt++;
    }
    const tot = eSub + eMid + eLead + eAir + 1e-9;
    winRms[w] = Math.sqrt(sumSq / Math.max(1, cnt));
    winSubRatio[w] = eSub / tot;
    winLeadRatio[w] = eLead / tot;
    winAirRatio[w] = eAir / tot;
  }

  // 3. Downsample to ~11–12 kHz and compute dense 4096-pt STFT (~2.7 Hz/bin!)
  const { pcm: dsPcm, effRate } = downsampleForHarmonicAnalysis(samples, sampleRate);
  const fftSize = 4096;
  const stftHop = Math.max(256, Math.round(effRate * 0.092)); // ~92 ms STFT hop
  const binHz = effRate / fftSize;
  const maxSpecBin = Math.min(fftSize / 2 - 1, Math.ceil(2050 / binHz));
  const specBins = maxSpecBin + 1;

  const paddedPcm =
    dsPcm.length < fftSize
      ? (() => {
          const p = new Float32Array(fftSize);
          p.set(dsPcm);
          return p;
        })()
      : dsPcm;

  const hann = new Float32Array(fftSize);
  for (let i = 0; i < fftSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (fftSize - 1)));
  }

  const stftFrames: Float32Array[] = [];
  const stftTimes: number[] = [];
  const re = new Float32Array(fftSize);
  const im = new Float32Array(fftSize);

  for (let pos = 0; pos + fftSize <= paddedPcm.length; pos += stftHop) {
    for (let i = 0; i < fftSize; i++) {
      re[i] = paddedPcm[pos + i] * hann[i];
      im[i] = 0;
    }
    fftRadix2(re, im);
    const mag = new Float32Array(specBins);
    for (let k = 1; k < specBins; k++) {
      mag[k] = Math.hypot(re[k], im[k]);
    }
    stftFrames.push(mag);
    stftTimes.push((pos + fftSize * 0.5) / effRate);
  }

  // Ensure trailing audio tail is covered if paddedPcm had leftover samples
  if (paddedPcm.length > fftSize) {
    const lastPos = paddedPcm.length - fftSize;
    const lastCenter = (lastPos + fftSize * 0.5) / effRate;
    if (stftTimes.length === 0 || lastCenter - stftTimes[stftTimes.length - 1] > 0.04) {
      for (let i = 0; i < fftSize; i++) {
        re[i] = paddedPcm[lastPos + i] * hann[i];
        im[i] = 0;
      }
      fftRadix2(re, im);
      const mag = new Float32Array(specBins);
      for (let k = 1; k < specBins; k++) {
        mag[k] = Math.hypot(re[k], im[k]);
      }
      stftFrames.push(mag);
      stftTimes.push(lastCenter);
    }
  }

  const numStft = stftFrames.length;
  // 4. Fitzgerald Temporal Median HPSS: 5-frame horizontal median across time (~0.46s)
  // Completely strips kick, snare, clap, and hi-hat transients while preserving sustained chords!
  const hpssFrames: Float32Array[] =
    numStft >= 5
      ? stftFrames.map((_, t) => {
          const f0 = stftFrames[Math.max(0, t - 2)];
          const f1 = stftFrames[Math.max(0, t - 1)];
          const f2 = stftFrames[t];
          const f3 = stftFrames[Math.min(numStft - 1, t + 1)];
          const f4 = stftFrames[Math.min(numStft - 1, t + 2)];
          const out = new Float32Array(specBins);
          for (let k = 1; k < specBins; k++) {
            out[k] = median5(f0[k], f1[k], f2[k], f3[k], f4[k]);
          }
          return out;
        })
      : stftFrames;

  // 5. Global tuning calibration across audible windows
  let maxWindowRms = 1e-6;
  for (let w = 0; w < windows.length; w++) {
    if (winRms[w] > maxWindowRms) maxWindowRms = winRms[w];
  }
  const activeSilenceFloor = maxWindowRms * 0.055;

  const globalSpec = new Float32Array(specBins);
  for (let t = 0; t < hpssFrames.length; t++) {
    const f = hpssFrames[t];
    for (let k = 1; k < specBins; k++) globalSpec[k] += f[k];
  }
  const calibratedA4 = estimateTuningA4(globalSpec, effRate, fftSize);

  // 6. Aggregate HPSS spectra per beat/chord window and extract overtone-cleaned dual chromagrams
  const rawChromas: number[][] = [];
  const rawBass: number[][] = [];
  const silentFlags: boolean[] = [];
  const winSpec = new Float32Array(specBins);

  for (let w = 0; w < windows.length; w++) {
    const isSilent = winRms[w] < activeSilenceFloor;
    silentFlags.push(isSilent);

    if (isSilent || hpssFrames.length === 0) {
      rawChromas.push(new Array<number>(12).fill(0));
      rawBass.push(new Array<number>(12).fill(0));
      continue;
    }

    const wStart = windows[w].startSec;
    const wEnd = windows[w].endSec;
    const wSpan = Math.max(0.1, wEnd - wStart);
    // Trim 8% transition edges so adjacent chord bleed / anticipation strums don't blur boundaries
    const innerStart = wStart + wSpan * 0.08;
    const innerEnd = wEnd - wSpan * 0.08;

    winSpec.fill(0);
    let matched = 0;
    for (let t = 0; t < hpssFrames.length; t++) {
      const tc = stftTimes[t];
      if (tc >= innerStart && tc <= innerEnd) {
        const hf = hpssFrames[t];
        for (let k = 1; k < specBins; k++) winSpec[k] += hf[k];
        matched++;
      }
    }
    if (matched === 0) {
      // Fallback to nearest STFT frame to window midpoint
      const mid = 0.5 * (wStart + wEnd);
      let bestIdx = 0;
      let bestDist = 1e9;
      for (let t = 0; t < stftTimes.length; t++) {
        const d = Math.abs(stftTimes[t] - mid);
        if (d < bestDist) {
          bestDist = d;
          bestIdx = t;
        }
      }
      winSpec.set(hpssFrames[bestIdx]);
    } else if (matched > 1) {
      for (let k = 1; k < specBins; k++) winSpec[k] /= matched;
    }

    const peaks = extractOvertoneCleanedPeaks(winSpec, binHz, 38, 1550);
    const chroma = new Array<number>(12).fill(0);
    const bass = new Array<number>(12).fill(0);

    for (const pk of peaks) {
      const exactMidi = 69 + 12 * Math.log2(pk.hz / calibratedA4);
      const nearestMidi = Math.round(exactMidi);
      const dist = Math.abs(exactMidi - nearestMidi);
      if (dist > 0.44) continue; // reject between-semitone percussive/inharmonic noise

      const pitchWeight = Math.cos(dist * Math.PI);
      const compressedAmp = Math.pow(pk.amp, 0.62) * pitchWeight;
      const pc = mod12(nearestMidi);

      // True bass root register (38 Hz E1 .. 195 Hz G3)
      if (pk.hz <= 145) {
        bass[pc] += compressedAmp * 1.2;
      } else if (pk.hz <= 195) {
        bass[pc] += compressedAmp * 0.75;
      } else if (pk.hz <= 245) {
        bass[pc] += compressedAmp * 0.25;
      }

      // Harmonic chord body (62 Hz C2 .. 1450 Hz F#6, tapering above 620 Hz to reject lead vocals)
      if (pk.hz >= 60 && pk.hz <= 1450) {
        const regWeight =
          pk.hz <= 580
            ? 1.0
            : pk.hz <= 980
              ? 0.62
              : 0.32;
        chroma[pc] += compressedAmp * regWeight;
      } else if (pk.hz < 60) {
        // Low bass root strongly anchors IV/I chord harmony (e.g. F1 / Ab1)
        chroma[pc] += compressedAmp * 0.85;
      }
    }

    const maxC = Math.max(...chroma, 1e-6);
    const maxB = Math.max(...bass, 1e-6);
    // Gentle power compression (0.82) preserves contrast between real triad tones and faint bleed
    rawChromas.push(chroma.map(v => Math.pow(v / maxC, 0.82)));
    rawBass.push(maxB > 1e-5 ? bass.map(v => v / maxB) : new Array<number>(12).fill(0));
  }

  // 7. HPSS already removed percussive transients; never median-filter across chord windows
  const frames: AnalyzedFrameFeature[] = [];
  const bassChromas: number[][] = [];
  const meanChroma = new Array<number>(12).fill(0);
  const meanBass = new Array<number>(12).fill(0);
  let audibleFrameCount = 0;

  for (let t = 0; t < windows.length; t++) {
    const ch = rawChromas[t];
    const bs = rawBass[t];

    if (!silentFlags[t]) {
      audibleFrameCount++;
      for (let p = 0; p < 12; p++) {
        meanChroma[p] += ch[p];
        meanBass[p] += bs[p];
      }
    }

    frames.push({
      startSec: windows[t].startSec,
      endSec: windows[t].endSec,
      chroma: ch,
      rms: winRms[t],
      leadRatio: winLeadRatio[t],
      subRatio: winSubRatio[t],
      airRatio: winAirRatio[t],
    });
    bassChromas.push(bs);
  }

  const audibleDiv = Math.max(1, audibleFrameCount);
  for (let p = 0; p < 12; p++) {
    meanChroma[p] /= audibleDiv;
    meanBass[p] /= audibleDiv;
  }

  // Pass-0 key-agnostic triad scan to measure actual Major/Minor triad root usage for Relative Key disambiguation
  const neutralStates = buildChordStates(0, false, preferFlats).filter(
    s => s.qualityId === 'Major' || s.qualityId === 'Minor'
  );
  const triadRootHist = new Array<number>(12).fill(0);
  const minorRootHist = new Array<number>(12).fill(0);
  for (let t = 0; t < frames.length; t++) {
    if (silentFlags[t]) continue;
    const ch = frames[t].chroma;
    const bs = bassChromas[t];
    const maxB = Math.max(...bs);
    let bestS = neutralStates[0];
    let bestVal = -999;
    for (const st of neutralStates) {
      const sc = scoreChordEmission(ch, bs, maxB, st, false);
      if (sc > bestVal) {
        bestVal = sc;
        bestS = st;
      }
    }
    if (bestS.qualityId === 'Minor') minorRootHist[bestS.rootPc] += 1 / audibleDiv;
    else triadRootHist[bestS.rootPc] += 1 / audibleDiv;
  }

  let firstBassPc: number | null = null;
  let lastBassPc: number | null = null;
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
      if (firstBassPc === null) firstBassPc = maxPc;
      lastBassPc = maxPc;
    }
  }

  const key = detectGlobalKeyKS(
    meanChroma,
    meanBass,
    triadRootHist,
    minorRootHist,
    firstBassPc,
    lastBassPc,
    preferFlats,
    options?.keyOverride
  );

  // 8. Score full chord state space with key prior & run 2-Pass Viterbi HMM
  const states = buildChordStates(key.rootPc, key.isMinor, key.useFlats);
  const T = frames.length;
  const S = states.length;
  const emitScores = new Float32Array(T * S);

  for (let t = 0; t < T; t++) {
    const ch = frames[t].chroma;
    const bs = bassChromas[t];
    const maxB = Math.max(...bs);
    const isSilent = silentFlags[t];

    for (let s = 0; s < S; s++) {
      const st = states[s];
      if (isSilent) {
        emitScores[t * S + s] =
          st.rootPc === key.rootPc && st.qualityId === (key.isMinor ? 'Minor' : 'Major') ? 0.1 : 0;
        continue;
      }
      emitScores[t * S + s] = scoreChordEmission(ch, bs, maxB, st, true);
    }
  }

  // Scale switch penalty for 0.35s frames (~0.38 holds steady across beats, switches cleanly on real changes).
  // No Pass-2 hard allowed-mask lockout so borrowed/modulating chords are never banned.
  const switchPenaltyPass1 = T >= 10 ? 0.38 : 0.12;
  const stateRoots = Int8Array.from(states, st => st.rootPc);
  const path = runViterbi(emitScores, T, S, switchPenaltyPass1, stateRoots);

  // Merge contiguous segments and absorb ultra-brief <0.42s single-window glitches on long tracks
  const rawSegments: AnalyzedChordSegment[] = [];
  for (let t = 0; t < T; t++) {
    if (silentFlags[t] && rawSegments.length === 0) continue;
    const st = states[path[t]];
    const rawEmit = emitScores[t * S + path[t]];
    const conf = Math.max(0.15, Math.min(0.99, Number((0.25 + rawEmit * 0.65).toFixed(2))));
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

  const cleanedSegments: AnalyzedChordSegment[] = [];
  for (let i = 0; i < rawSegments.length; i++) {
    const seg = rawSegments[i];
    const dur = seg.endSec - seg.startSec;
    if (
      ((durationSec >= 16 && dur < 0.42) || (durationSec >= 6 && dur <= 0.36)) &&
      cleanedSegments.length > 0 &&
      i < rawSegments.length - 1
    ) {
      cleanedSegments[cleanedSegments.length - 1].endSec = seg.endSec;
      continue;
    }
    const prev = cleanedSegments[cleanedSegments.length - 1];
    if (prev && prev.symbol === seg.symbol) {
      prev.endSec = seg.endSec;
      prev.confidence = Math.max(prev.confidence, seg.confidence);
    } else {
      cleanedSegments.push({ ...seg });
    }
  }

  const progressionLine = cleanedSegments.map(s => s.symbol).join(' ');
  const uniqueChords = Array.from(new Set(cleanedSegments.map(s => s.symbol)));

  return {
    durationSec,
    detectedKey: key.label,
    segments: cleanedSegments,
    uniqueChords,
    progressionLine,
    frames,
  };
}

export function analyzeAudioBufferChords(
  buffer: AudioBuffer,
  windowSec = 1.5,
  preferFlats = false,
  options?: AnalyzeChordsOptions
): SongAnalysisResult {
  const ch0 = buffer.getChannelData(0);
  if (buffer.numberOfChannels === 1) {
    return analyzePcmChords(ch0, buffer.sampleRate, windowSec, preferFlats, options);
  }
  const ch1 = buffer.getChannelData(1);
  const mono = new Float32Array(ch0.length);
  for (let i = 0; i < ch0.length; i++) {
    mono[i] = 0.5 * (ch0[i] + ch1[i]);
  }
  return analyzePcmChords(mono, buffer.sampleRate, windowSec, preferFlats, options);
}

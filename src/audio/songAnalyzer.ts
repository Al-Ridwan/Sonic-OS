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

const CHORD_TEMPLATES: { qualityId: string; suffix: string; intervals: number[]; penalty: number }[] = [
  { qualityId: 'Major', suffix: '', intervals: [0, 4, 7], penalty: 0 },
  { qualityId: 'Minor', suffix: 'm', intervals: [0, 3, 7], penalty: 0 },
  { qualityId: '7', suffix: '7', intervals: [0, 4, 7, 10], penalty: 0.085 },
  { qualityId: 'maj7', suffix: 'maj7', intervals: [0, 4, 7, 11], penalty: 0.1 },
  { qualityId: 'm7', suffix: 'm7', intervals: [0, 3, 7, 10], penalty: 0.085 },
  { qualityId: 'sus4', suffix: 'sus4', intervals: [0, 5, 7], penalty: 0.11 },
  { qualityId: 'sus2', suffix: 'sus2', intervals: [0, 2, 7], penalty: 0.11 },
  { qualityId: 'dim', suffix: 'dim', intervals: [0, 3, 6], penalty: 0.13 },
];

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
  preferFlats: boolean
): { rootPc: number; isMinor: boolean; label: string } {
  let bestScore = -999;
  let bestRoot = 0;
  let bestMinor = false;

  for (let root = 0; root < 12; root++) {
    const rot = new Array<number>(12);
    for (let i = 0; i < 12; i++) rot[i] = meanChroma[mod12(root + i)];
    const bassBoost = (meanBass[root] ?? 0) * 0.12;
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

  return {
    rootPc: bestRoot,
    isMinor: bestMinor,
    label: `${pitchClassToName(bestRoot, preferFlats)} ${bestMinor ? 'Minor' : 'Major'}`,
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
    if (isMaj && (iv === 0 || iv === 5 || iv === 7)) return true;
    if (isMin && (iv === 2 || iv === 4 || iv === 9)) return true;
    return false;
  }
  if (isMin && (iv === 0 || iv === 5 || iv === 7)) return true;
  if (isMaj && (iv === 3 || iv === 7 || iv === 8 || iv === 10)) return true;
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
  // Ignore tiny FFT bin bias (< 8 cents) and keep standard A=440Hz unless truly detuned
  if (Math.abs(meanDevSemitones) < 0.08) return 440;
  const clamped = Math.max(-0.35, Math.min(0.35, meanDevSemitones));
  return 440 * Math.pow(2, clamped / 12);
}

/**
 * Analyzes raw mono PCM samples offline using:
 * 1. Multi-frame averaged FFT + auto-tuning calibration
 * 2. Dual-band log-compressed chromagram (harmonic mids + bass-root band)
 * 3. Krumhansl-Schmuckler global key detection
 * 4. Viterbi HMM temporal chord decoding (eliminates single-frame drum/vocal flicker)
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
      globalSpec[i] += normMags[i];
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

  // Only accumulate global tuning & key profile from audible musical frames (ignore silent intros/fade-outs!)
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

  const frames: AnalyzedFrameFeature[] = [];
  const bassChromas: number[][] = [];
  const meanChroma = new Array<number>(12).fill(0);
  const meanBass = new Array<number>(12).fill(0);
  let audibleFrameCount = 0;

  for (const ws of windowSpectra) {
    const isSilent = ws.rms < activeSilenceFloor;
    const chroma = new Array<number>(12).fill(0);
    const bass = new Array<number>(12).fill(0);
    const mags = ws.mags;

    if (!isSilent) {
      for (let i = 1; i < mags.length; i++) {
        const m = mags[i];
        if (m < 0.07) continue;
        const hz = i * binHz;
        if (hz < 45 || hz > 2200) continue;

        const exactMidi = 69 + 12 * Math.log2(hz / calibratedA4);
        const nearestMidi = Math.round(exactMidi);
        const dist = Math.abs(exactMidi - nearestMidi);
        const pitchWeight = Math.max(0, Math.cos(dist * Math.PI));
        // Power-weighted peak emphasis keeps real chord harmonics sharp over drums/reverb
        const peakEnergy = Math.pow(m, 1.55) * pitchWeight;
        const pc = mod12(nearestMidi);

        if (hz <= 215) {
          bass[pc] += peakEnergy;
        }
        if (hz >= 95 && hz <= 2000) {
          chroma[pc] += peakEnergy;
        }
      }
    }

    // Subtract per-frame noise floor (60% of median bin) so broadband drums/distortion don't flatten chroma
    const sortedC = [...chroma].sort((a, b) => a - b);
    const floorC = (sortedC[5] ?? 0) * 0.6;
    const cleanedC = chroma.map(v => Math.max(0, v - floorC));

    const maxC = Math.max(...cleanedC, 1e-6);
    const maxB = Math.max(...bass, 1e-6);
    const normC = isSilent ? new Array<number>(12).fill(0) : cleanedC.map(v => v / maxC);
    const normB = isSilent ? new Array<number>(12).fill(0) : bass.map(v => v / maxB);

    if (!isSilent) {
      audibleFrameCount++;
      for (let p = 0; p < 12; p++) {
        meanChroma[p] += normC[p];
        meanBass[p] += normB[p];
      }
    }

    frames.push({
      startSec: ws.startSec,
      endSec: ws.endSec,
      chroma: normC,
      rms: ws.rms,
      leadRatio: ws.leadRatio,
    });
    bassChromas.push(normB);
  }

  const audibleDiv = Math.max(1, audibleFrameCount);
  for (let p = 0; p < 12; p++) {
    meanChroma[p] /= audibleDiv;
    meanBass[p] /= audibleDiv;
  }

  const key = detectGlobalKeyKS(meanChroma, meanBass, preferFlats);

  interface ChordState {
    rootPc: number;
    qualityId: string;
    symbol: string;
    vec: number[];
    vecMag: number;
    penalty: number;
    diatonicBonus: number;
    requiredExtraPc: number | null;
  }

  const states: ChordState[] = [];
  for (let root = 0; root < 12; root++) {
    for (const tpl of CHORD_TEMPLATES) {
      const vec = new Array<number>(12).fill(0);
      tpl.intervals.forEach((iv, idx) => {
        vec[mod12(root + iv)] = idx === 0 ? 1.25 : 1.0;
      });
      const vecMag = Math.sqrt(vec.reduce((s, v) => s + v * v, 0));
      const diatonicBonus = isChordDiatonicToKey(root, tpl.qualityId, key.rootPc, key.isMinor) ? 0.035 : 0;
      states.push({
        rootPc: root,
        qualityId: tpl.qualityId,
        symbol: pitchClassToName(root, preferFlats) + tpl.suffix,
        vec,
        vecMag,
        penalty: tpl.penalty,
        diatonicBonus,
        requiredExtraPc: tpl.intervals.length >= 4 ? mod12(root + tpl.intervals[3]) : null,
      });
    }
  }

  const T = frames.length;
  const S = states.length;
  const dp = new Float32Array(T * S);
  const back = new Int16Array(T * S);
  const emitScores = new Float32Array(T * S);
  // Calibrated mild transition cost: suppresses 1-frame transient glitches without ever locking on a single chord
  const switchPenalty = T >= 6 ? 0.024 : 0.01;

  for (let t = 0; t < T; t++) {
    const ch = frames[t].chroma;
    const bs = bassChromas[t];
    const chMag = Math.sqrt(ch.reduce((s, v) => s + v * v, 0)) + 1e-6;

    for (let s = 0; s < S; s++) {
      const st = states[s];
      let dot = 0;
      for (let p = 0; p < 12; p++) dot += ch[p] * st.vec[p];
      const cosSim = dot / (chMag * st.vecMag);
      const bassRootBonus = (bs[st.rootPc] ?? 0) * 0.13;
      const missingSeventhPenalty =
        st.requiredExtraPc !== null && (ch[st.requiredExtraPc] ?? 0) < 0.42 ? 0.22 : 0;
      const emit = cosSim + bassRootBonus + st.diatonicBonus - st.penalty - missingSeventhPenalty;
      emitScores[t * S + s] = emit;

      if (t === 0) {
        dp[s] = emit;
        back[s] = -1;
      } else {
        let bestPrevScore = -1e9;
        let bestPrev = 0;
        const prevRow = (t - 1) * S;
        for (let ps = 0; ps < S; ps++) {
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
    if (dp[lastRow + s] > bestLastScore) {
      bestLastScore = dp[lastRow + s];
      bestLast = s;
    }
  }
  path[T - 1] = bestLast;
  for (let t = T - 2; t >= 0; t--) {
    path[t] = back[(t + 1) * S + path[t + 1]];
  }

  const rawSegments: AnalyzedChordSegment[] = [];
  for (let t = 0; t < T; t++) {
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

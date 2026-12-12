import { detectChordFromSpectrum } from './chromagram';
import { detectKeyFromChords, transposeText } from '../theory/transpose';

export interface AnalyzedChordSegment {
  startSec: number;
  endSec: number;
  symbol: string;
  rootPc: number;
  qualityId: string;
  confidence: number;
}

export interface SongAnalysisResult {
  durationSec: number;
  detectedKey: string;
  segments: AnalyzedChordSegment[];
  uniqueChords: string[];
  progressionLine: string;
}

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
 * Analyzes raw mono PCM samples offline into a timestamped chord timeline + detected key.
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
  const magBytes = new Uint8Array(fftSize / 2);

  const rawSegments: AnalyzedChordSegment[] = [];

  for (let start = 0; start + fftSize <= samples.length; start += hopSamples) {
    // Take center of window for cleaner steady-state harmony
    const centerOffset = Math.min(
      samples.length - fftSize,
      start + Math.max(0, Math.floor((hopSamples - fftSize) / 2))
    );

    for (let i = 0; i < fftSize; i++) {
      re[i] = samples[centerOffset + i] * hann[i];
      im[i] = 0;
    }

    fftRadix2(re, im);

    let maxMag = 1e-6;
    const mags = new Float32Array(fftSize / 2);
    for (let i = 0; i < fftSize / 2; i++) {
      const m = Math.sqrt(re[i] * re[i] + im[i] * im[i]);
      mags[i] = m;
      if (m > maxMag) maxMag = m;
    }

    for (let i = 0; i < fftSize / 2; i++) {
      magBytes[i] = Math.min(255, Math.round((mags[i] / maxMag) * 255));
    }

    const match = detectChordFromSpectrum(magBytes, sampleRate, 440, preferFlats);
    if (match) {
      const startSec = start / sampleRate;
      const endSec = Math.min(durationSec, (start + hopSamples) / sampleRate);
      const prev = rawSegments[rawSegments.length - 1];
      if (prev && prev.symbol === match.symbol) {
        prev.endSec = endSec;
        prev.confidence = Math.max(prev.confidence, match.confidence);
      } else {
        rawSegments.push({
          startSec,
          endSec,
          symbol: match.symbol,
          rootPc: match.rootPc,
          qualityId: match.qualityId,
          confidence: match.confidence,
        });
      }
    }
  }

  const progressionLine = rawSegments.map(s => s.symbol).join(' ');
  const parsed = transposeText(progressionLine, 0, 'auto');
  const key = detectKeyFromChords(parsed.chords);
  const uniqueChords = Array.from(new Set(rawSegments.map(s => s.symbol)));

  return {
    durationSec,
    detectedKey: key ? key.label : 'Unknown',
    segments: rawSegments,
    uniqueChords,
    progressionLine,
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
  const mono = new Float32Array(buffer.length);
  for (let i = 0; i < buffer.length; i++) {
    mono[i] = 0.5 * (ch0[i] + ch1[i]);
  }
  return analyzePcmChords(mono, buffer.sampleRate, windowSec, preferFlats);
}

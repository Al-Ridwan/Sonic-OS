import { mod12, pitchClassToName } from '../theory/notes';

export interface LiveChordMatch {
  symbol: string;
  rootPc: number;
  qualityId: string;
  confidence: number;
  chroma: number[]; // normalized 12-bin energy (C..B)
}

const LIVE_TEMPLATES: { qualityId: string; suffix: string; intervals: number[] }[] = [
  { qualityId: 'Major', suffix: '', intervals: [0, 4, 7] },
  { qualityId: 'Minor', suffix: 'm', intervals: [0, 3, 7] },
  { qualityId: '7', suffix: '7', intervals: [0, 4, 7, 10] },
  { qualityId: 'maj7', suffix: 'maj7', intervals: [0, 4, 7, 11] },
  { qualityId: 'm7', suffix: 'm7', intervals: [0, 3, 7, 10] },
  { qualityId: 'sus2', suffix: 'sus2', intervals: [0, 2, 7] },
  { qualityId: 'sus4', suffix: 'sus4', intervals: [0, 5, 7] },
  { qualityId: 'dim', suffix: 'dim', intervals: [0, 3, 6] },
  { qualityId: 'aug', suffix: 'aug', intervals: [0, 4, 8] },
  { qualityId: 'add9', suffix: 'add9', intervals: [0, 4, 7, 2] },
];

/**
 * Computes a 12-bin Chromagram from FFT magnitude bins (Uint8Array 0..255)
 * and matches the strongest chord template via cosine similarity.
 */
export function detectChordFromSpectrum(
  freqData: Uint8Array,
  sampleRate: number,
  a4Hz = 440,
  preferFlats = false
): LiveChordMatch | null {
  const chroma = new Array<number>(12).fill(0);
  const binCount = freqData.length;
  const nyquist = sampleRate / 2;
  let totalEnergy = 0;

  for (let i = 1; i < binCount; i++) {
    const mag = freqData[i];
    if (mag < 32) continue;
    const hz = (i / binCount) * nyquist;
    if (hz < 65 || hz > 1600) continue;
    const midi = Math.round(69 + 12 * Math.log2(hz / a4Hz));
    const pc = mod12(midi);
    // Convert byte dB back to linear amplitude & normalize by bin density (1/hz) to remove 16x upper-octave bias
    const linearAmp = Math.pow(10, ((mag / 255) * 70 - 70) / 20);
    const octaveNorm = 220 / Math.max(110, hz);
    const weight = linearAmp * linearAmp * octaveNorm;
    chroma[pc] += weight;
    totalEnergy += weight;
  }

  if (totalEnergy < 0.002) return null;

  const maxBin = Math.max(...chroma, 1e-6);
  const norm = chroma.map(v => v / maxBin);
  const normMag = Math.sqrt(norm.reduce((s, v) => s + v * v, 0));

  let best: LiveChordMatch | null = null;
  for (let root = 0; root < 12; root++) {
    if (norm[root] < 0.35) continue;
    for (const tpl of LIVE_TEMPLATES) {
      const vec = new Array<number>(12).fill(0);
      tpl.intervals.forEach((iv, idx) => {
        vec[mod12(root + iv)] = idx === 0 ? 1.2 : 1.0;
      });
      const vecMag = Math.sqrt(vec.reduce((s, v) => s + v * v, 0));
      let dot = 0;
      for (let k = 0; k < 12; k++) dot += norm[k] * vec[k];
      const sim = dot / (normMag * vecMag);
      // Slight preference for triads when scores are virtually identical
      const score = sim - (tpl.intervals.length > 3 ? 0.025 : 0);

      if (!best || score > best.confidence) {
        best = {
          symbol: pitchClassToName(root, preferFlats) + tpl.suffix,
          rootPc: root,
          qualityId: tpl.qualityId,
          confidence: score,
          chroma: norm,
        };
      }
    }
  }

  return best && best.confidence > 0.62 ? best : null;
}

import { detectPitchFromBuffer } from './pitch';
import {
  analyzePcmChords,
  type AnalyzedChordSegment,
  type AnalyzedFrameFeature,
} from './songAnalyzer';
import { mod12, pitchClassToName, SHARP_NOTES } from '../theory/notes';
import type { MidiChordEvent } from '../theory/midiExport';

export interface SongSection {
  id: string;
  label: 'Intro' | 'Verse' | 'Pre-Chorus' | 'Chorus' | 'Bridge' | 'Solo' | 'Outro';
  startSec: number;
  endSec: number;
  avgEnergy: number; // 0..1
  avgBrightness: number; // 0..1
  dominantChords: string[];
  color: string;
  reason?: string;
}

export const SECTION_COLORS: Record<SongSection['label'], string> = {
  Intro: '#38bdf8',
  Verse: '#818cf8',
  'Pre-Chorus': '#a855f7',
  Chorus: '#f59e0b',
  Bridge: '#10b981',
  Solo: '#f43f5e',
  Outro: '#64748b',
};

export interface MixBandProfile {
  subBassPct: number; // < 220 Hz
  chordsMidPct: number; // 220..900 Hz
  leadVocalPct: number; // 900..3500 Hz
  airCymbalPct: number; // > 3500 Hz
  dynamicRangeDb: number;
}

export interface RomanChordItem {
  startSec: number;
  endSec: number;
  symbol: string;
  roman: string;
  rootPc: number;
  qualityId: string;
  isBorrowed: boolean;
}

export interface SoloNoteEvent {
  timeSec: number;
  durationSec: number;
  midi: number;
  noteName: string;
  isChordTone: boolean;
  isBend: boolean;
}

export interface SoloDissection {
  startSec: number;
  endSec: number;
  detectedScale: string;
  scaleConfidencePct: number;
  chordToneHitPct: number;
  notesPerSec: number;
  spacePct: number;
  bendsDetected: number;
  lowestNote: string;
  highestNote: string;
  climaxNote: string;
  climaxTimeSec: number;
  noteCount: number;
  activePitchClasses: number[];
  events: SoloNoteEvent[];
  midiSteps: MidiChordEvent[];
}

export interface SignatureMoment {
  id: string;
  timeSec: number;
  label: string;
  category: 'dynamics' | 'harmony' | 'modulation' | 'solo' | 'ostinato';
  detail: string;
  color: string;
}

export interface MusicologyCard {
  id: string;
  title: string;
  badge: string;
  body: string;
  bullets: string[];
}

export interface SongDeconstruction {
  durationSec: number;
  sampleRate: number;
  bpm: number;
  grooveFeel: 'Laid-Back Ballad' | 'Mid-Tempo Pocket' | 'Driving Rock/Pop' | 'Up-Tempo Energy';
  detectedKey: string;
  keyRootPc: number;
  isMinorKey: boolean;
  modulationHint: string | null;
  structuralArchetype: string;
  dynamicContrastPct: number;
  signatureMoments: SignatureMoment[];
  waveformPeaks: number[]; // 120 normalized bars 0..1
  energyCurve: number[]; // 120 normalized bars 0..1
  brightnessCurve: number[]; // 120 normalized bars 0..1
  sections: SongSection[];
  chordTimeline: RomanChordItem[];
  uniqueChords: string[];
  progressionLine: string;
  mixProfile: MixBandProfile;
  suggestedSoloRegion: { startSec: number; endSec: number };
}

function midiToLabel(midi: number): string {
  return `${SHARP_NOTES[mod12(midi)]}${Math.floor(midi / 12) - 1}`;
}

function parseKeyLabel(keyLabel: string): { rootPc: number; isMinor: boolean } {
  const isMinor = /minor/i.test(keyLabel);
  const rootToken = keyLabel.split(/\s+/)[0] || 'C';
  const map: Record<string, number> = {
    C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5,
    'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11,
  };
  return { rootPc: map[rootToken] ?? 0, isMinor };
}

function chordToRoman(
  rootPc: number,
  qualityId: string,
  keyRootPc: number,
  isMinorKey: boolean
): { roman: string; isBorrowed: boolean } {
  const interval = mod12(rootPc - keyRootPc);
  const isChordMinor = qualityId === 'Minor' || qualityId === 'm7' || qualityId === 'm9';
  const isChordDim = qualityId === 'dim' || qualityId === 'm7b5';

  const majorMap: Record<number, { deg: string; expectedMinor: boolean; diatonic: boolean }> = {
    0: { deg: 'I', expectedMinor: false, diatonic: true },
    1: { deg: 'bII', expectedMinor: false, diatonic: false },
    2: { deg: 'II', expectedMinor: true, diatonic: true },
    3: { deg: 'bIII', expectedMinor: false, diatonic: false },
    4: { deg: 'III', expectedMinor: true, diatonic: true },
    5: { deg: 'IV', expectedMinor: false, diatonic: true },
    6: { deg: '#IV', expectedMinor: false, diatonic: false },
    7: { deg: 'V', expectedMinor: false, diatonic: true },
    8: { deg: 'bVI', expectedMinor: false, diatonic: false },
    9: { deg: 'VI', expectedMinor: true, diatonic: true },
    10: { deg: 'bVII', expectedMinor: false, diatonic: false },
    11: { deg: 'VII', expectedMinor: true, diatonic: true },
  };

  const minorMap: Record<number, { deg: string; expectedMinor: boolean; diatonic: boolean }> = {
    0: { deg: 'I', expectedMinor: true, diatonic: true },
    1: { deg: 'bII', expectedMinor: false, diatonic: false },
    2: { deg: 'II', expectedMinor: true, diatonic: true },
    3: { deg: 'bIII', expectedMinor: false, diatonic: true },
    4: { deg: 'III', expectedMinor: false, diatonic: false },
    5: { deg: 'IV', expectedMinor: true, diatonic: true },
    6: { deg: '#IV', expectedMinor: false, diatonic: false },
    7: { deg: 'V', expectedMinor: true, diatonic: true },
    8: { deg: 'bVI', expectedMinor: false, diatonic: true },
    9: { deg: 'VI', expectedMinor: false, diatonic: false },
    10: { deg: 'bVII', expectedMinor: false, diatonic: true },
    11: { deg: 'VII', expectedMinor: true, diatonic: false },
  };

  const entry = (isMinorKey ? minorMap : majorMap)[interval] ?? {
    deg: '?',
    expectedMinor: false,
    diatonic: false,
  };
  let roman = isChordMinor || isChordDim ? entry.deg.toLowerCase() : entry.deg;
  if (isChordDim) roman += '°';
  else if (qualityId === '7') roman += '7';
  else if (qualityId === 'maj7') roman += 'maj7';
  else if (qualityId === 'm7') roman += '7';

  const isBorrowed =
    !entry.diatonic || (entry.expectedMinor !== isChordMinor && !(isMinorKey && interval === 7 && !isChordMinor));
  return { roman, isBorrowed };
}

/**
 * Estimates BPM using onset energy flux + autocorrelation across 65..175 BPM.
 */
function estimateBpm(samples: Float32Array, sampleRate: number): number {
  const frameSize = 1024;
  const hop = 512;
  const totalFrames = Math.floor((samples.length - frameSize) / hop);
  if (totalFrames < 32) return 100;

  // Analyze up to 45s from the musical body (starting 25% into long songs) so quiet beatless intros don't fool BPM!
  const windowFrames = Math.min(4000, totalFrames);
  const startFrame = totalFrames > 5000 ? Math.floor((totalFrames - windowFrames) * 0.35) : 0;

  const energies = new Float32Array(windowFrames);
  for (let f = 0; f < windowFrames; f++) {
    let sum = 0;
    const base = (startFrame + f) * hop;
    for (let i = 0; i < frameSize; i++) {
      const v = samples[base + i];
      sum += v * v;
    }
    energies[f] = Math.sqrt(sum / frameSize);
  }

  // Half-wave rectified onset flux (mean-centered for compressed tracks)
  const flux = new Float32Array(windowFrames);
  let fluxSum = 0;
  for (let f = 1; f < windowFrames; f++) {
    const diff = energies[f] - energies[f - 1];
    flux[f] = diff > 0 ? diff : 0;
    fluxSum += flux[f];
  }
  const fluxMean = fluxSum / Math.max(1, windowFrames);
  for (let f = 0; f < windowFrames; f++) flux[f] = Math.max(0, flux[f] - fluxMean * 0.5);

  const fps = sampleRate / hop;
  const minLag = Math.max(4, Math.floor((60 / 175) * fps));
  const maxLag = Math.min(windowFrames - 2, Math.ceil((60 / 65) * fps));

  const lagScores = new Float32Array(maxLag + 2);
  let bestLag = Math.round((60 / 108) * fps);
  let bestScore = -1;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let rawScore = 0;
    const pairs = Math.max(1, windowFrames - lag);
    for (let i = 0; i < pairs; i++) {
      rawScore += flux[i] * flux[i + lag];
    }
    const normScore = rawScore / pairs;
    // Ellis (2007) log-Gaussian tempo prior centered around 112 BPM to avoid octave (half/double-time) errors
    const candidateBpm = (60 * fps) / lag;
    const octDist = Math.log2(candidateBpm / 112);
    const prior = Math.exp(-0.5 * (octDist / 0.55) * (octDist / 0.55));
    const weightedScore = normScore * (0.4 + 0.6 * prior);
    lagScores[lag] = weightedScore;
    if (weightedScore > bestScore) {
      bestScore = weightedScore;
      bestLag = lag;
    }
  }

  // Parabolic interpolation around bestLag for sub-frame BPM accuracy
  let refinedLag = bestLag;
  if (bestLag > minLag && bestLag < maxLag) {
    const a = lagScores[bestLag - 1];
    const b = lagScores[bestLag];
    const c = lagScores[bestLag + 1];
    const denom = 2 * b - a - c;
    if (denom > 1e-9) {
      refinedLag = bestLag + Math.max(-0.5, Math.min(0.5, (0.5 * (c - a)) / denom));
    }
  }

  const rawBpm = Math.round((60 * fps) / Math.max(1, refinedLag));
  return Math.max(65, Math.min(175, rawBpm));
}

function meanChroma(frames: AnalyzedFrameFeature[], from: number, to: number): number[] {
  const out = new Array<number>(12).fill(0);
  const count = Math.max(1, to - from);
  for (let i = from; i < to; i++) {
    const ch = frames[i]?.chroma;
    if (!ch) continue;
    for (let p = 0; p < 12; p++) out[p] += ch[p] / count;
  }
  return out;
}

function cosineSim12(a: number[], b: number[]): number {
  let dot = 0;
  let ma = 0;
  let mb = 0;
  for (let i = 0; i < 12; i++) {
    dot += a[i] * b[i];
    ma += a[i] * a[i];
    mb += b[i] * b[i];
  }
  const denom = Math.sqrt(ma * mb);
  return denom > 1e-6 ? dot / denom : 0;
}

/**
 * MIR Section Segmenter: uses Foote-style harmonic + dynamic + timbral novelty peaks
 * to detect real musical boundaries, then clusters segments by self-similarity and
 * song-relative energy (eliminating false Chorus labels on compressed verses).
 */
function segmentSongMir(
  frames: AnalyzedFrameFeature[],
  durationSec: number,
  chordTimeline: RomanChordItem[]
): SongSection[] {
  const n = frames.length;
  if (n < 4) {
    return [
      {
        id: 'sec-0',
        label: 'Verse',
        startSec: 0,
        endSec: Number(durationSec.toFixed(1)),
        avgEnergy: 0.6,
        avgBrightness: 0.5,
        dominantChords: Array.from(new Set(chordTimeline.map(c => c.symbol))).slice(0, 4),
        color: SECTION_COLORS.Verse,
        reason: 'Short clip — single continuous section',
      },
    ];
  }

  const maxRms = Math.max(...frames.map(f => f.rms), 1e-6);
  const maxLead = Math.max(...frames.map(f => f.leadRatio), 1e-6);

  // Adaptive kernel radius (~6s for full songs, ~3s for short clips)
  const frameDur = Math.max(0.5, durationSec / n);
  const kernel = Math.max(2, Math.min(5, Math.round((durationSec < 40 ? 3 : 6) / frameDur)));
  const minSectionFrames = Math.max(
    2,
    Math.round((durationSec < 32 ? 5 : durationSec < 85 ? 10 : 15) / frameDur)
  );
  const maxSections = durationSec < 32 ? 4 : durationSec < 95 ? 7 : 10;

  // 1. Compute Foote-style local novelty curve across harmonic chroma + RMS + lead presence
  const novelty = new Float32Array(n);
  for (let t = kernel; t < n - kernel; t++) {
    const leftC = meanChroma(frames, t - kernel, t);
    const rightC = meanChroma(frames, t, t + kernel);
    const harmNov = 1 - cosineSim12(leftC, rightC);

    let leftE = 0;
    let rightE = 0;
    let leftL = 0;
    let rightL = 0;
    for (let k = 0; k < kernel; k++) {
      leftE += frames[t - kernel + k].rms;
      rightE += frames[t + k].rms;
      leftL += frames[t - kernel + k].leadRatio;
      rightL += frames[t + k].leadRatio;
    }
    const dynNov = Math.abs(rightE - leftE) / (kernel * maxRms);
    const leadNov = Math.abs(rightL - leftL) / (kernel * maxLead);

    novelty[t] = 0.5 * harmNov + 0.35 * dynNov + 0.15 * leadNov;
  }

  // 2. Pick strongest local novelty peaks respecting minimum section spacing
  const candidates: Array<{ idx: number; score: number }> = [];
  let sumNov = 0;
  let countNov = 0;
  for (let t = kernel; t < n - kernel; t++) {
    sumNov += novelty[t];
    countNov++;
    if (novelty[t] >= novelty[t - 1] && novelty[t] >= novelty[t + 1] && novelty[t] > 0.08) {
      candidates.push({ idx: t, score: novelty[t] });
    }
  }
  const meanNov = sumNov / Math.max(1, countNov);
  const strongThreshold = Math.max(0.12, meanNov * 1.15);

  candidates.sort((a, b) => b.score - a.score);
  const boundaries: number[] = [0, n];
  for (const c of candidates) {
    if (boundaries.length - 1 >= maxSections) break;
    if (c.score < strongThreshold && boundaries.length >= 4) break;
    const tooClose = boundaries.some(b => Math.abs(b - c.idx) < minSectionFrames);
    if (!tooClose) boundaries.push(c.idx);
  }
  boundaries.sort((a, b) => a - b);

  // Fallback if a very uniform track had < 3 sections
  if (boundaries.length < 4 && n >= 6) {
    const fallbackCount = durationSec < 35 ? 3 : 4;
    boundaries.length = 0;
    for (let i = 0; i <= fallbackCount; i++) {
      boundaries.push(Math.round((i / fallbackCount) * n));
    }
  }

  // 3. Build raw segments with harmonic chroma, relative energy, and lead presence
  interface RawSeg {
    startSec: number;
    endSec: number;
    avgEnergy: number;
    avgBrightness: number;
    chroma: number[];
    clusterId: number;
  }

  const rawSegs: RawSeg[] = [];
  for (let i = 0; i < boundaries.length - 1; i++) {
    const f0 = boundaries[i];
    const f1 = boundaries[i + 1];
    if (f1 <= f0) continue;
    let eSum = 0;
    let lSum = 0;
    for (let f = f0; f < f1; f++) {
      eSum += frames[f].rms / maxRms;
      lSum += frames[f].leadRatio / maxLead;
    }
    const cnt = f1 - f0;
    rawSegs.push({
      startSec: Number((frames[f0]?.startSec ?? 0).toFixed(1)),
      endSec: Number((frames[f1 - 1]?.endSec ?? durationSec).toFixed(1)),
      avgEnergy: Number((eSum / cnt).toFixed(2)),
      avgBrightness: Number((lSum / cnt).toFixed(2)),
      chroma: meanChroma(frames, f0, f1),
      clusterId: -1,
    });
  }

  // 4. Self-Similarity Clustering (group repeated Verse / Chorus progressions)
  const clusterCentroids: Array<{ chroma: number[]; avgEnergy: number; indices: number[] }> = [];
  rawSegs.forEach((seg, idx) => {
    let bestCluster = -1;
    let bestSim = 0.84;
    for (let c = 0; c < clusterCentroids.length; c++) {
      const sim = cosineSim12(seg.chroma, clusterCentroids[c].chroma);
      const eDiff = Math.abs(seg.avgEnergy - clusterCentroids[c].avgEnergy);
      if (sim >= bestSim && eDiff <= 0.22) {
        bestSim = sim;
        bestCluster = c;
      }
    }
    if (bestCluster >= 0) {
      seg.clusterId = bestCluster;
      clusterCentroids[bestCluster].indices.push(idx);
      const len = clusterCentroids[bestCluster].indices.length;
      clusterCentroids[bestCluster].avgEnergy =
        (clusterCentroids[bestCluster].avgEnergy * (len - 1) + seg.avgEnergy) / len;
    } else {
      seg.clusterId = clusterCentroids.length;
      clusterCentroids.push({
        chroma: seg.chroma,
        avgEnergy: seg.avgEnergy,
        indices: [idx],
      });
    }
  });

  // 5. Song-relative energy stats (median & range) — fixes compressed-verse mislabeling!
  const sortedE = rawSegs.map(s => s.avgEnergy).sort((a, b) => a - b);
  const medianE = sortedE[Math.floor(sortedE.length / 2)] ?? 0.5;
  const maxSegE = sortedE[sortedE.length - 1] ?? 1;
  const minSegE = sortedE[0] ?? 0;
  const energySpread = Math.max(0.05, maxSegE - minSegE);

  // Identify Chorus cluster: highest-energy repeating cluster (or highest-energy non-intro/outro cluster)
  const repeatingClusters = clusterCentroids
    .map((cl, id) => ({ id, ...cl }))
    .filter(cl => cl.indices.length >= 2);
  let chorusClusterId = -1;
  if (repeatingClusters.length > 0) {
    repeatingClusters.sort((a, b) => b.avgEnergy - a.avgEnergy);
    // Only call it Chorus if it's genuinely louder than or equal to the song's median
    if (repeatingClusters[0].avgEnergy >= medianE - 0.02) {
      chorusClusterId = repeatingClusters[0].id;
    }
  } else {
    // No repeating cluster detected (e.g., short demo): pick highest-energy middle section as Chorus
    let bestE = -1;
    for (let i = 1; i < rawSegs.length; i++) {
      if (rawSegs[i].avgEnergy > bestE) {
        bestE = rawSegs[i].avgEnergy;
        chorusClusterId = rawSegs[i].clusterId;
      }
    }
  }

  // Identify Solo candidate: second-half non-chorus (or highest lead-brightness) section
  let soloIdx = -1;
  let bestSoloScore = -1;
  const halfIdx = Math.max(1, Math.floor(rawSegs.length / 2));
  for (let i = halfIdx; i < rawSegs.length; i++) {
    const isNonRepeating = clusterCentroids[rawSegs[i].clusterId].indices.length === 1;
    const score =
      rawSegs[i].avgBrightness * 0.65 +
      rawSegs[i].avgEnergy * 0.25 +
      (isNonRepeating ? 0.15 : 0);
    if (score > bestSoloScore) {
      bestSoloScore = score;
      soloIdx = i;
    }
  }

  // Assign musical labels using relative energy + repetition + song position
  const labels: Array<{ label: SongSection['label']; reason: string }> = rawSegs.map((seg, idx) => {
    const relPct = Math.round(((seg.avgEnergy - medianE) / Math.max(0.08, medianE)) * 100);
    const relSign = relPct >= 0 ? `+${relPct}%` : `${relPct}%`;
    const isRepeating = clusterCentroids[seg.clusterId].indices.length >= 2;
    const isFirst = idx === 0;
    const isLast = idx === rawSegs.length - 1;
    const durRatio = (seg.endSec - seg.startSec) / Math.max(1, durationSec);

    if (isFirst && (seg.avgEnergy < medianE - 0.06 || (!isRepeating && durRatio < 0.2))) {
      return { label: 'Intro', reason: `Opening section (${relSign} vs song median energy)` };
    }
    if (isLast && idx !== soloIdx && seg.avgEnergy < (rawSegs[idx - 1]?.avgEnergy ?? medianE) - 0.05) {
      return { label: 'Outro', reason: `Closing energy release (${relSign} vs song median)` };
    }
    if (idx === soloIdx && (seg.avgBrightness >= 0.72 || !isRepeating)) {
      return {
        label: 'Solo',
        reason: `Peak upper-mid lead presence (${Math.round(seg.avgBrightness * 100)}% lead brightness)`,
      };
    }
    if (seg.clusterId === chorusClusterId && (seg.avgEnergy >= medianE || energySpread < 0.12)) {
      return {
        label: 'Chorus',
        reason: isRepeating
          ? `Repeating high-energy hook (${relSign} vs median)`
          : `Peak energy chorus lift (${relSign} vs median)`,
      };
    }
    // Pre-Chorus check: ramps energy upward right before a Chorus
    const nextSeg = rawSegs[idx + 1];
    const prevSeg = rawSegs[idx - 1];
    if (
      nextSeg &&
      prevSeg &&
      nextSeg.clusterId === chorusClusterId &&
      seg.avgEnergy > prevSeg.avgEnergy + 0.03 &&
      seg.avgEnergy < nextSeg.avgEnergy - 0.03
    ) {
      return { label: 'Pre-Chorus', reason: `Energy ramp leading into Chorus (${relSign} vs median)` };
    }
    // Bridge check: unique contrasting harmony in second half
    if (!isRepeating && idx >= 2 && idx < rawSegs.length - 1) {
      return { label: 'Bridge', reason: `Unique harmonic contrast section (${relSign} vs median)` };
    }
    return {
      label: 'Verse',
      reason: isRepeating
        ? `Repeating verse pocket (${relSign} vs median)`
        : `Lower/moderate energy narrative section (${relSign} vs median)`,
    };
  });

  return rawSegs.map((rs, idx) => {
    const domChords = Array.from(
      new Set(
        chordTimeline
          .filter(c => c.startSec < rs.endSec && c.endSec > rs.startSec)
          .map(c => c.symbol)
      )
    ).slice(0, 4);

    return {
      id: `sec-${idx}`,
      label: labels[idx].label,
      startSec: rs.startSec,
      endSec: rs.endSec,
      avgEnergy: rs.avgEnergy,
      avgBrightness: rs.avgBrightness,
      dominantChords: domChords,
      color: SECTION_COLORS[labels[idx].label],
      reason: labels[idx].reason,
    };
  });
}

function estimateMixBands(samples: Float32Array, sampleRate: number): MixBandProfile {
  // Use simple 1-pole crossover filters on up to 20s of audio to measure 4-band energy distribution
  const maxSamples = Math.min(samples.length, Math.floor(sampleRate * 20));
  const start = Math.max(0, Math.floor((samples.length - maxSamples) / 2));

  const alphaLow = 1 - Math.exp((-2 * Math.PI * 220) / sampleRate);
  const alphaMid = 1 - Math.exp((-2 * Math.PI * 900) / sampleRate);
  const alphaHi = 1 - Math.exp((-2 * Math.PI * 3500) / sampleRate);

  let lpLow = 0;
  let lpMid = 0;
  let lpHi = 0;
  let eSub = 0;
  let eChords = 0;
  let eLead = 0;
  let eAir = 0;
  let peak = 0;
  let rmsSum = 0;

  for (let i = 0; i < maxSamples; i++) {
    const x = samples[start + i];
    const ax = Math.abs(x);
    if (ax > peak) peak = ax;
    rmsSum += x * x;

    lpLow += alphaLow * (x - lpLow);
    lpMid += alphaMid * (x - lpMid);
    lpHi += alphaHi * (x - lpHi);

    const sub = lpLow;
    const chords = lpMid - lpLow;
    const lead = lpHi - lpMid;
    const air = x - lpHi;

    eSub += sub * sub;
    eChords += chords * chords;
    eLead += lead * lead;
    eAir += air * air;
  }

  const total = eSub + eChords + eLead + eAir + 1e-9;
  const rms = Math.sqrt(rmsSum / Math.max(1, maxSamples)) + 1e-6;
  const crestDb = Math.max(3, Math.min(24, Math.round(20 * Math.log10((peak + 1e-6) / rms))));

  return {
    subBassPct: Math.round((eSub / total) * 100),
    chordsMidPct: Math.round((eChords / total) * 100),
    leadVocalPct: Math.round((eLead / total) * 100),
    airCymbalPct: Math.round((eAir / total) * 100),
    dynamicRangeDb: crestDb,
  };
}

export function mixDownToMono(buffer: AudioBuffer): Float32Array {
  const len = buffer.length;
  const mono = new Float32Array(len);
  const chCount = buffer.numberOfChannels;
  for (let c = 0; c < chCount; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < len; i++) {
      mono[i] += data[i] / chCount;
    }
  }
  return mono;
}

export function deconstructPcm(
  mono: Float32Array,
  sampleRate: number,
  preferFlats = false
): SongDeconstruction {
  const durationSec = mono.length / sampleRate;
  const bpm = estimateBpm(mono, sampleRate);
  const grooveFeel: SongDeconstruction['grooveFeel'] =
    bpm < 82
      ? 'Laid-Back Ballad'
      : bpm < 110
        ? 'Mid-Tempo Pocket'
        : bpm < 136
          ? 'Driving Rock/Pop'
          : 'Up-Tempo Energy';

  const chordRes = analyzePcmChords(mono, sampleRate, 1.5, preferFlats);
  const { rootPc: keyRootPc, isMinor: isMinorKey } = parseKeyLabel(chordRes.detectedKey);

  const chordTimeline: RomanChordItem[] = chordRes.segments.map(seg => {
    const { roman, isBorrowed } = chordToRoman(seg.rootPc, seg.qualityId, keyRootPc, isMinorKey);
    return {
      startSec: seg.startSec,
      endSec: seg.endSec,
      symbol: seg.symbol,
      roman,
      rootPc: seg.rootPc,
      qualityId: seg.qualityId,
      isBorrowed,
    };
  });

  // 120-bin waveform peaks, RMS energy, and zero-crossing brightness curve
  const bins = 120;
  const binLen = Math.max(1, Math.floor(mono.length / bins));
  const waveformPeaks: number[] = [];
  const energyCurve: number[] = [];
  const brightnessCurve: number[] = [];
  let maxPeak = 1e-6;
  let maxRms = 1e-6;
  let maxZcr = 1e-6;

  for (let b = 0; b < bins; b++) {
    const s0 = b * binLen;
    const s1 = Math.min(mono.length, s0 + binLen);
    let pk = 0;
    let sumSq = 0;
    let zcr = 0;
    for (let i = s0; i < s1; i++) {
      const v = mono[i];
      const av = Math.abs(v);
      if (av > pk) pk = av;
      sumSq += v * v;
      if (i > s0 && (mono[i - 1] >= 0) !== (v >= 0)) zcr++;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, s1 - s0));
    const zcrRate = zcr / Math.max(1, s1 - s0);
    waveformPeaks.push(pk);
    energyCurve.push(rms);
    brightnessCurve.push(zcrRate);
    if (pk > maxPeak) maxPeak = pk;
    if (rms > maxRms) maxRms = rms;
    if (zcrRate > maxZcr) maxZcr = zcrRate;
  }

  for (let b = 0; b < bins; b++) {
    waveformPeaks[b] = Number((waveformPeaks[b] / maxPeak).toFixed(3));
    energyCurve[b] = Number((energyCurve[b] / maxRms).toFixed(3));
    brightnessCurve[b] = Number((brightnessCurve[b] / maxZcr).toFixed(3));
  }

  // MIR Novelty + Self-Similarity Section Segmentation (replaces naive equal slicing)
  const sections = segmentSongMir(chordRes.frames, durationSec, chordTimeline);
  const soloSec =
    sections.find(s => s.label === 'Solo') ??
    sections[Math.max(0, sections.length - 2)] ??
    sections[sections.length - 1];

  // Detect potential relative major/minor or key lift between calm verses and high-energy choruses
  let modulationHint: string | null = null;
  const relMajorPc = mod12(keyRootPc + 3);
  const relMinorPc = mod12(keyRootPc + 9);
  const relLabel = isMinorKey
    ? `${pitchClassToName(relMajorPc, preferFlats)} Major`
    : `${pitchClassToName(relMinorPc, preferFlats)} Minor`;
  const hasRelativeRoot = chordTimeline.some(
    c => c.rootPc === (isMinorKey ? relMajorPc : relMinorPc) && c.qualityId === (isMinorKey ? 'Major' : 'Minor')
  );
  const hasBorrowed = chordTimeline.some(c => c.isBorrowed);
  if (hasRelativeRoot) {
    modulationHint = `Pivots smoothly between ${chordRes.detectedKey} and its relative ${relLabel} for emotional contrast.`;
  } else if (hasBorrowed) {
    modulationHint = `Uses borrowed / chromatic color chords outside pure ${chordRes.detectedKey} for tension & lift.`;
  }

  const mixProfile = estimateMixBands(mono, sampleRate);

  // Barracuda / Beato-style structural pattern & signature moment detection
  const energies = sections.map(s => s.avgEnergy);
  const minEnergy = Math.min(...energies, 0.01);
  const maxEnergy = Math.max(...energies, 0.01);
  const dynamicContrastPct = Math.max(0, Math.round(((maxEnergy - minEnergy) / maxEnergy) * 100));

  const isHypnoticLoop = chordRes.uniqueChords.length <= 4 && chordTimeline.length >= 6;
  const structuralArchetype =
    dynamicContrastPct >= 45
      ? 'Quiet-to-Loud Dynamic Surge'
      : hasRelativeRoot
        ? 'Relative Key Emotional Lift'
        : isHypnoticLoop
          ? 'Hypnotic Ostinato / Pedal Loop'
          : hasBorrowed
            ? 'Modal / Borrowed-Color Tension'
            : 'Steady Diatonic Groove';

  const signatureMoments: SignatureMoment[] = [];

  // 1. Biggest Quiet -> Loud transition across sections (Smells Like Teen Spirit / Black style)
  let bestJump = 0;
  let jumpSec: SongSection | null = null;
  for (let i = 1; i < sections.length; i++) {
    const jump = sections[i].avgEnergy - sections[i - 1].avgEnergy;
    if (jump > bestJump) {
      bestJump = jump;
      jumpSec = sections[i];
    }
  }
  if (jumpSec && bestJump >= 0.14) {
    signatureMoments.push({
      id: 'sig-dynamic-lift',
      timeSec: jumpSec.startSec,
      label: `Dynamic Lift (+${Math.round(bestJump * 100)}%)`,
      category: 'dynamics',
      detail: `Energy surges into ${jumpSec.label} (${jumpSec.dominantChords.slice(0, 3).join(' → ') || 'full band entry'}).`,
      color: '#f59e0b',
    });
  }

  // 2. Relative Major / Minor pivot moment (Comfortably Numb Bm -> D style)
  const relChord = chordTimeline.find(
    c => c.rootPc === (isMinorKey ? relMajorPc : relMinorPc) && c.qualityId === (isMinorKey ? 'Major' : 'Minor')
  );
  if (relChord) {
    signatureMoments.push({
      id: 'sig-relative-pivot',
      timeSec: relChord.startSec,
      label: `Key Lift → ${relChord.symbol} (${relChord.roman})`,
      category: 'modulation',
      detail: `Shifts gravity toward relative ${relLabel}, opening up the emotional horizon.`,
      color: '#38bdf8',
    });
  }

  // 3. First Borrowed / Modal Color chord (Wicked Game / Classic Rock modal interchange)
  const borrowedFirst = chordTimeline.find(c => c.isBorrowed);
  if (borrowedFirst) {
    signatureMoments.push({
      id: 'sig-borrowed-color',
      timeSec: borrowedFirst.startSec,
      label: `Color Chord: ${borrowedFirst.symbol} (${borrowedFirst.roman})`,
      category: 'harmony',
      detail: `Steps outside pure ${chordRes.detectedKey} for bittersweet modal tension.`,
      color: '#a855f7',
    });
  }

  // 4. Hypnotic Ostinato / Pedal Loop anchor (Wicked Game / 1979 style)
  if (isHypnoticLoop) {
    signatureMoments.push({
      id: 'sig-ostinato',
      timeSec: chordTimeline[0]?.startSec ?? 0,
      label: `Hypnotic ${chordRes.uniqueChords.length}-Chord Loop`,
      category: 'ostinato',
      detail: `Cycles ${chordRes.uniqueChords.join(' → ')} so melody and texture carry the narrative.`,
      color: '#10b981',
    });
  }

  // 5. Featured Solo / Lead Spotlight entry
  if (soloSec) {
    signatureMoments.push({
      id: 'sig-solo-entry',
      timeSec: soloSec.startSec,
      label: `${soloSec.label} Spotlight`,
      category: 'solo',
      detail: `Highest upper-mid lead presence (${Math.round(soloSec.avgBrightness * 100)}% brightness).`,
      color: '#f43f5e',
    });
  }

  signatureMoments.sort((a, b) => a.timeSec - b.timeSec);

  return {
    durationSec,
    sampleRate,
    bpm,
    grooveFeel,
    detectedKey: chordRes.detectedKey,
    keyRootPc,
    isMinorKey,
    modulationHint,
    structuralArchetype,
    dynamicContrastPct,
    signatureMoments,
    waveformPeaks,
    energyCurve,
    brightnessCurve,
    sections,
    chordTimeline,
    uniqueChords: chordRes.uniqueChords,
    progressionLine: chordRes.progressionLine,
    mixProfile,
    suggestedSoloRegion: {
      startSec: soloSec?.startSec ?? 0,
      endSec: soloSec?.endSec ?? Math.min(durationSec, 12),
    },
  };
}

export function deconstructAudioBuffer(buffer: AudioBuffer, preferFlats = false): SongDeconstruction {
  return deconstructPcm(mixDownToMono(buffer), buffer.sampleRate, preferFlats);
}

const SCALE_TEMPLATES: { name: string; intervals: number[] }[] = [
  { name: 'Minor Pentatonic', intervals: [0, 3, 5, 7, 10] },
  { name: 'Major Pentatonic', intervals: [0, 2, 4, 7, 9] },
  { name: 'Blues Scale', intervals: [0, 3, 5, 6, 7, 10] },
  { name: 'Natural Minor (Aeolian)', intervals: [0, 2, 3, 5, 7, 8, 10] },
  { name: 'Major (Ionian)', intervals: [0, 2, 4, 5, 7, 9, 11] },
  { name: 'Dorian Mode', intervals: [0, 2, 3, 5, 7, 9, 10] },
  { name: 'Mixolydian Mode', intervals: [0, 2, 4, 5, 7, 9, 10] },
];

export function dissectSoloPcm(
  mono: Float32Array,
  sampleRate: number,
  startSec: number,
  endSec: number,
  keyRootPc: number,
  isMinorKey: boolean,
  chords: Pick<AnalyzedChordSegment, 'startSec' | 'endSec' | 'rootPc' | 'qualityId'>[],
  bpm = 100
): SoloDissection {
  const s0 = Math.max(0, Math.floor(startSec * sampleRate));
  const s1 = Math.min(mono.length, Math.floor(endSec * sampleRate));
  const regionDur = Math.max(0.5, (s1 - s0) / sampleRate);

  const frameSize = 2048;
  const hop = Math.max(512, Math.floor(sampleRate * 0.045)); // ~45ms frames
  const frameBuf = new Float32Array(frameSize);

  // Bandpass filter (~240 Hz – 2600 Hz) strips kick/bass AND hi-hat/cymbal noise on dense real MP3 mixes
  const hpAlpha = Math.exp((-2 * Math.PI * 240) / sampleRate);
  const lpAlpha = 1 - Math.exp((-2 * Math.PI * 2600) / sampleRate);

  const rawPitches: Array<{ t: number; midi: number; exactMidi: number } | null> = [];
  let voicedFrames = 0;
  let totalFrames = 0;

  for (let pos = s0; pos + frameSize < s1; pos += hop) {
    totalFrames++;
    let prevX = mono[pos] ?? 0;
    let prevHp = 0;
    let prevLp = 0;
    for (let i = 0; i < frameSize; i++) {
      const x = mono[pos + i];
      const hp = hpAlpha * (prevHp + x - prevX);
      prevX = x;
      prevHp = hp;
      prevLp += lpAlpha * (hp - prevLp);
      frameBuf[i] = prevLp;
    }
    const { freq: hz } = detectPitchFromBuffer(frameBuf, sampleRate);
    if (hz !== null && hz >= 140 && hz <= 1600) {
      voicedFrames++;
      const exactMidi = 69 + 12 * Math.log2(hz / 440);
      rawPitches.push({ t: pos / sampleRate, midi: Math.round(exactMidi), exactMidi });
    } else {
      rawPitches.push(null);
    }
  }

  // Group contiguous frames into note events and detect pitch bends (> 0.55 semitone continuous glide)
  const events: SoloNoteEvent[] = [];
  let bendsDetected = 0;
  let idx = 0;
  while (idx < rawPitches.length) {
    const cur = rawPitches[idx];
    if (!cur) {
      idx++;
      continue;
    }
    let j = idx + 1;
    let minExact = cur.exactMidi;
    let maxExact = cur.exactMidi;
    while (j < rawPitches.length && rawPitches[j] && Math.abs(rawPitches[j]!.midi - cur.midi) <= 1) {
      const em = rawPitches[j]!.exactMidi;
      if (em < minExact) minExact = em;
      if (em > maxExact) maxExact = em;
      j++;
    }
    const dur = Math.max(0.05, (j - idx) * (hop / sampleRate));
    if (dur >= 0.08) {
      const isBend = maxExact - minExact >= 0.55;
      if (isBend) bendsDetected++;
      const activeChord = chords.find(c => cur.t >= c.startSec && cur.t <= c.endSec);
      let isChordTone = false;
      if (activeChord) {
        const q = activeChord.qualityId;
        const isMin = q === 'Minor' || (q.startsWith('m') && !q.startsWith('maj'));
        const third = isMin ? 3 : 4;
        const chordPcs = [activeChord.rootPc, mod12(activeChord.rootPc + third), mod12(activeChord.rootPc + 7)];
        isChordTone = chordPcs.includes(mod12(cur.midi));
      }
      events.push({
        timeSec: Number(cur.t.toFixed(2)),
        durationSec: Number(dur.toFixed(2)),
        midi: cur.midi,
        noteName: midiToLabel(cur.midi),
        isChordTone,
        isBend,
      });
    }
    idx = j;
  }

  // Score best-matching scale rooted on the song's key
  const pcCounts = new Array<number>(12).fill(0);
  for (const ev of events) pcCounts[mod12(ev.midi)]++;
  const totalNotes = Math.max(1, events.length);

  let bestScaleName = isMinorKey ? `${SHARP_NOTES[keyRootPc]} Minor Pentatonic` : `${SHARP_NOTES[keyRootPc]} Major Pentatonic`;
  let bestScalePct = 0;
  let bestScaleScore = -1;
  for (const tpl of SCALE_TEMPLATES) {
    const set = new Set(tpl.intervals.map(i => mod12(keyRootPc + i)));
    let hits = 0;
    for (let pc = 0; pc < 12; pc++) {
      if (set.has(pc)) hits += pcCounts[pc];
    }
    const pct = Math.round((hits / totalNotes) * 100);
    // Prefer tighter scales (5-note pentatonic > 6-note blues > 7-note diatonic) on equal fit
    const tightnessBonus = tpl.intervals.length <= 5 ? 3 : tpl.intervals.length === 6 ? 1.5 : 0;
    const score = pct + tightnessBonus;
    if (score > bestScaleScore) {
      bestScaleScore = score;
      bestScalePct = pct;
      bestScaleName = `${SHARP_NOTES[keyRootPc]} ${tpl.name}`;
    }
  }

  const chordToneHits = events.filter(e => e.isChordTone).length;
  const chordToneHitPct = events.length > 0 ? Math.round((chordToneHits / events.length) * 100) : 0;
  const notesPerSec = Number((events.length / regionDur).toFixed(1));
  const spacePct = totalFrames > 0 ? Math.max(0, Math.min(100, Math.round((1 - voicedFrames / totalFrames) * 100))) : 0;

  let lowest = events[0]?.midi ?? 60;
  let highest = events[0]?.midi ?? 60;
  let climaxEv = events[0] ?? null;
  for (const ev of events) {
    if (ev.midi < lowest) lowest = ev.midi;
    if (ev.midi > highest) {
      highest = ev.midi;
      climaxEv = ev;
    }
  }

  const activePitchClasses = Array.from(new Set(events.map(e => mod12(e.midi))));
  const beatsPerSec = bpm / 60;
  const midiSteps: MidiChordEvent[] = events.slice(0, 96).map(ev => ({
    midiNotes: [ev.midi],
    beats: Math.max(0.25, Math.min(4, Number((ev.durationSec * beatsPerSec).toFixed(2)))),
  }));

  return {
    startSec: Number(startSec.toFixed(1)),
    endSec: Number(endSec.toFixed(1)),
    detectedScale: bestScaleName,
    scaleConfidencePct: Math.min(100, bestScalePct),
    chordToneHitPct,
    notesPerSec,
    spacePct,
    bendsDetected,
    lowestNote: events.length ? midiToLabel(lowest) : '—',
    highestNote: events.length ? midiToLabel(highest) : '—',
    climaxNote: climaxEv ? climaxEv.noteName : '—',
    climaxTimeSec: climaxEv ? climaxEv.timeSec : startSec,
    noteCount: events.length,
    activePitchClasses,
    events: events.slice(0, 80),
    midiSteps,
  };
}

/**
 * Builds a SoloDissection from neural polyphonic Basic Pitch ONNX / Worker note events.
 */
export function dissectSoloFromPolyphonicNotes(
  notes: Array<{ midi: number; timeSec: number; durationSec: number; confidence: number }>,
  startSec: number,
  endSec: number,
  keyRootPc: number,
  isMinorKey: boolean,
  chords: Pick<AnalyzedChordSegment, 'startSec' | 'endSec' | 'rootPc' | 'qualityId'>[],
  bpm = 100
): SoloDissection {
  const regionDur = Math.max(0.5, endSec - startSec);
  // Focus on lead/melody register (MIDI 50..92) to avoid bass bleed
  const leadNotes = notes.filter(n => n.midi >= 50 && n.midi <= 92);
  const usedNotes = leadNotes.length >= 3 ? leadNotes : notes;

  const events: SoloNoteEvent[] = usedNotes.map(n => {
    const absTime = startSec + n.timeSec;
    const activeChord = chords.find(c => absTime >= c.startSec && absTime <= c.endSec);
    let isChordTone = false;
    if (activeChord) {
      const q = activeChord.qualityId;
      const isMin = q === 'Minor' || (q.startsWith('m') && !q.startsWith('maj'));
      const third = isMin ? 3 : 4;
      const chordPcs = [activeChord.rootPc, mod12(activeChord.rootPc + third), mod12(activeChord.rootPc + 7)];
      isChordTone = chordPcs.includes(mod12(n.midi));
    }
    return {
      timeSec: Number(absTime.toFixed(2)),
      durationSec: Number(Math.max(0.06, n.durationSec).toFixed(2)),
      midi: n.midi,
      noteName: midiToLabel(n.midi),
      isChordTone,
      isBend: false,
    };
  });

  const pcCounts = new Array<number>(12).fill(0);
  for (const ev of events) pcCounts[mod12(ev.midi)]++;
  const totalNotes = Math.max(1, events.length);

  let bestScaleName = isMinorKey
    ? `${SHARP_NOTES[keyRootPc]} Minor Pentatonic`
    : `${SHARP_NOTES[keyRootPc]} Major Pentatonic`;
  let bestScalePct = 0;
  let bestScaleScore = -1;
  for (const tpl of SCALE_TEMPLATES) {
    const set = new Set(tpl.intervals.map(i => mod12(keyRootPc + i)));
    let hits = 0;
    for (let pc = 0; pc < 12; pc++) {
      if (set.has(pc)) hits += pcCounts[pc];
    }
    const pct = Math.round((hits / totalNotes) * 100);
    const tightnessBonus = tpl.intervals.length <= 5 ? 3 : tpl.intervals.length === 6 ? 1.5 : 0;
    const score = pct + tightnessBonus;
    if (score > bestScaleScore) {
      bestScaleScore = score;
      bestScalePct = pct;
      bestScaleName = `${SHARP_NOTES[keyRootPc]} ${tpl.name}`;
    }
  }

  const chordToneHits = events.filter(e => e.isChordTone).length;
  const chordToneHitPct = events.length > 0 ? Math.round((chordToneHits / events.length) * 100) : 0;
  const notesPerSec = Number((events.length / regionDur).toFixed(1));
  const voicedSum = events.reduce((s, e) => s + e.durationSec, 0);
  const spacePct = Math.max(0, Math.min(100, Math.round((1 - Math.min(1, voicedSum / regionDur)) * 100)));

  let lowest = events[0]?.midi ?? 60;
  let highest = events[0]?.midi ?? 60;
  let climaxEv = events[0] ?? null;
  for (const ev of events) {
    if (ev.midi < lowest) lowest = ev.midi;
    if (ev.midi > highest) {
      highest = ev.midi;
      climaxEv = ev;
    }
  }

  const activePitchClasses = Array.from(new Set(events.map(e => mod12(e.midi))));
  const beatsPerSec = bpm / 60;
  const midiSteps: MidiChordEvent[] = events.slice(0, 128).map(ev => ({
    midiNotes: [ev.midi],
    beats: Math.max(0.25, Math.min(4, Number((ev.durationSec * beatsPerSec).toFixed(2)))),
  }));

  return {
    startSec: Number(startSec.toFixed(1)),
    endSec: Number(endSec.toFixed(1)),
    detectedScale: bestScaleName,
    scaleConfidencePct: Math.min(100, bestScalePct),
    chordToneHitPct,
    notesPerSec,
    spacePct,
    bendsDetected: 0,
    lowestNote: events.length ? midiToLabel(lowest) : '—',
    highestNote: events.length ? midiToLabel(highest) : '—',
    climaxNote: climaxEv ? climaxEv.noteName : '—',
    climaxTimeSec: climaxEv ? climaxEv.timeSec : startSec,
    noteCount: events.length,
    activePitchClasses,
    events: events.slice(0, 100),
    midiSteps,
  };
}

export function buildMusicologyReport(
  analysis: SongDeconstruction,
  solo: SoloDissection | null,
  songTitle: string,
  userNotes = ''
): MusicologyCard[] {
  const borrowedChords = Array.from(new Set(analysis.chordTimeline.filter(c => c.isBorrowed).map(c => `${c.symbol} (${c.roman})`)));
  const romanSeq = analysis.chordTimeline.slice(0, 8).map(c => c.roman).join(' → ');
  const highSection = [...analysis.sections].sort((a, b) => b.avgEnergy - a.avgEnergy)[0];
  const lowSection = [...analysis.sections].sort((a, b) => a.avgEnergy - b.avgEnergy)[0];

  const cards: MusicologyCard[] = [
    {
      id: 'harmonic-dna',
      title: '1. Harmonic DNA & Emotional Architecture',
      badge: `${analysis.detectedKey} • ${analysis.bpm} BPM`,
      body:
        `"${songTitle}" sits in ${analysis.detectedKey} at ${analysis.bpm} BPM (${analysis.grooveFeel}). ` +
        (analysis.modulationHint
          ? analysis.modulationHint
          : `Its core harmonic gravity revolves around ${analysis.uniqueChords.slice(0, 4).join(', ')}.`),
      bullets: [
        `Opening Roman-numeral movement: ${romanSeq || 'Static pedal drone'}`,
        borrowedChords.length > 0
          ? `Color / borrowed chords creating tension: ${borrowedChords.slice(0, 4).join(', ')}`
          : 'Pure diatonic harmony — emotional lift relies heavily on dynamics, melody, and vocal delivery.',
        'Click any chord pill in the timeline above to audition it and inspect its Guitar & Piano voicings.',
      ],
    },
    {
      id: 'arrangement-mix',
      title: '2. Arrangement, Dynamics & Mix X-Ray',
      badge: `${analysis.structuralArchetype} • ${analysis.mixProfile.dynamicRangeDb} dB`,
      body:
        `Architectural blueprint: ${analysis.structuralArchetype} (${analysis.dynamicContrastPct}% quiet-to-loud contrast). ` +
        `The track builds contrast between its quietest zone (${lowSection?.label ?? 'Verse'} at ${Math.round((lowSection?.avgEnergy ?? 0.3) * 100)}% energy) ` +
        `and its peak payoff (${highSection?.label ?? 'Chorus'} at ${Math.round((highSection?.avgEnergy ?? 0.9) * 100)}% energy).`,
      bullets: [
        `4-Band Mix Balance: Sub/Bass ${analysis.mixProfile.subBassPct}% • Chords/Mids ${analysis.mixProfile.chordsMidPct}% • Lead/Vocals ${analysis.mixProfile.leadVocalPct}% • Air/Cymbals ${analysis.mixProfile.airCymbalPct}%`,
        analysis.mixProfile.dynamicRangeDb >= 12
          ? 'Wide, breathing analog dynamic range — loud sections genuinely hit harder because verses stay restrained.'
          : 'Tight, modern compressed density — consistent loudness keeps the groove driving forward.',
        'Click any Signature Moment pin above the waveform to jump straight to key lifts, color chords, and solo peaks.',
      ],
    },
  ];

  if (solo && solo.noteCount > 0) {
    cards.push({
      id: 'solo-dna',
      title: '3. Solo & Lead Phrasing Dissection ("Why It Hits")',
      badge: `${solo.detectedScale} (${solo.scaleConfidencePct}%)`,
      body:
        `Across ${solo.startSec}s–${solo.endSec}s, the lead line centers on ${solo.detectedScale} ` +
        `spanning ${solo.lowestNote} up to its climax peak at ${solo.climaxNote} (${solo.climaxTimeSec}s).`,
      bullets: [
        `Chord-Tone Targeting: ${solo.chordToneHitPct}% of notes land on active chord tones (1, 3, or 5) — ${solo.chordToneHitPct >= 45 ? 'strong melodic storytelling that outlines the changes.' : 'heavy tension/pentatonic color hovering over the harmony.'}`,
        `Phrasing Speed & Breath: ${solo.notesPerSec} notes/sec with ${solo.spacePct}% breathing space — ${solo.spacePct >= 30 ? 'vocal-style phrasing that lets motifs sink in.' : 'dense, high-energy shred/run momentum.'}`,
        `Expressive Bends & Glides: ${solo.bendsDetected} pitch bends/vibrato glides detected across ${solo.noteCount} lead phrases.`,
      ],
    });
  }

  cards.push({
    id: 'practice-playbook',
    title: solo && solo.noteCount > 0 ? '4. How to Study & Master This Track' : '3. How to Study & Master This Track',
    badge: 'Action Plan',
    body: `Use SONIC.OS's connected studio tools to internalize "${songTitle}" in 15 minutes:`,
    bullets: [
      `Set global BPM to ${analysis.bpm} and loop the ${highSection?.label ?? 'Chorus'} section at 75% speed with Guitar/Lead Solo ON.`,
      `Send the extracted chords (${analysis.uniqueChords.slice(0, 5).join(', ')}) straight to Songbook & Stage for full-screen play-along.`,
      `Open Guitar Solo Lab or Piano Coach in ${analysis.detectedKey} and improvise your own response over the same Roman-numeral arc.`,
    ],
  });

  if (userNotes.trim()) {
    cards.push({
      id: 'song-history',
      title: 'Song History & Personal Studio Notes',
      badge: 'Background',
      body: userNotes.trim(),
      bullets: ['Saved with your analysis context so the optional offline AI Coach can reference this history in Q&A.'],
    });
  }

  return cards;
}

/**
 * Generates an instant synthetic demo track (inspired by a dramatic B Minor → D Major ballad + soaring lead solo)
 * so users can test the full Song Deconstructor immediately with 1 click.
 */
export function buildSyntheticDemoBuffer(ctx: AudioContext): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const durationSec = 24;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(2, length, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  // 0..8s: Dark B Minor Verse (Bm -> A -> G -> Em)
  // 8..16s: Bright D Major Chorus Lift (D -> A -> C -> G)
  // 16..24s: Soaring B Minor Guitar Solo over Bm -> A -> G -> Em
  const chordProg: Array<{ start: number; end: number; midis: number[]; amp: number }> = [
    { start: 0, end: 2, midis: [47, 54, 59, 62], amp: 0.22 }, // Bm
    { start: 2, end: 4, midis: [45, 52, 57, 61], amp: 0.22 }, // A
    { start: 4, end: 6, midis: [43, 50, 55, 59], amp: 0.24 }, // G
    { start: 6, end: 8, midis: [40, 47, 52, 55], amp: 0.22 }, // Em
    { start: 8, end: 10, midis: [50, 57, 62, 66], amp: 0.36 }, // D (Chorus Lift!)
    { start: 10, end: 12, midis: [45, 52, 57, 61], amp: 0.36 }, // A
    { start: 12, end: 14, midis: [48, 55, 60, 64], amp: 0.38 }, // C
    { start: 14, end: 16, midis: [43, 50, 55, 59], amp: 0.36 }, // G
    { start: 16, end: 18, midis: [47, 54, 59, 62], amp: 0.32 }, // Bm (Solo!)
    { start: 18, end: 20, midis: [45, 52, 57, 61], amp: 0.32 }, // A
    { start: 20, end: 22, midis: [43, 50, 55, 59], amp: 0.34 }, // G
    { start: 22, end: 24, midis: [40, 47, 52, 55], amp: 0.32 }, // Em
  ];

  // Expressive B Minor pentatonic solo phrase with pitch bend in 16..24s
  const soloNotes: Array<{ start: number; end: number; fromMidi: number; toMidi: number }> = [
    { start: 16.2, end: 17.3, fromMidi: 71, toMidi: 71 }, // B4
    { start: 17.5, end: 18.4, fromMidi: 74, toMidi: 76 }, // D5 -> E5 bend!
    { start: 18.6, end: 19.5, fromMidi: 74, toMidi: 74 }, // D5
    { start: 19.7, end: 20.5, fromMidi: 71, toMidi: 71 }, // B4
    { start: 20.8, end: 22.0, fromMidi: 76, toMidi: 78 }, // E5 -> F#5 climax bend!
    { start: 22.2, end: 23.6, fromMidi: 74, toMidi: 71 }, // D5 -> B4 resolve
  ];

  const bpm = 120;
  const beatDur = 60 / bpm;
  let kickPhase = 0;
  let leadPhase = 0;
  let lastBeatIdx = -1;
  let lastSoloRef: object | null = null;

  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    let sig = 0;

    // Warm chord pad
    const ch = chordProg.find(c => t >= c.start && t < c.end);
    if (ch) {
      const localT = t - ch.start;
      const env = Math.min(1, localT * 6) * Math.exp(-localT * 0.45);
      for (const m of ch.midis) {
        const f = 440 * Math.pow(2, (m - 69) / 12);
        sig += (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(4 * Math.PI * f * t)) * (ch.amp / ch.midis.length) * env;
      }
    }

    // Kick pulse on beats 1 & 3 using proper phase accumulation (no chirp distortion!)
    const beatIdx = Math.floor(t / beatDur);
    if (beatIdx !== lastBeatIdx) {
      lastBeatIdx = beatIdx;
      kickPhase = 0;
    }
    const beatPos = (t % beatDur) / beatDur;
    const beatNum = beatIdx % 4;
    if ((beatNum === 0 || beatNum === 2) && beatPos < 0.16) {
      const kf = 115 * Math.exp(-beatPos * 22) + 48;
      kickPhase += (2 * Math.PI * kf) / sampleRate;
      sig += Math.sin(kickPhase) * Math.exp(-beatPos * 18) * 0.24;
    }

    // Lead guitar solo in 16..24s using proper phase accumulation for clean expressive bends
    const sn = soloNotes.find(n => t >= n.start && t < n.end) ?? null;
    if (sn !== lastSoloRef) {
      lastSoloRef = sn;
      leadPhase = 0;
    }
    if (sn) {
      const frac = (t - sn.start) / Math.max(0.01, sn.end - sn.start);
      const curMidi = sn.fromMidi + (sn.toMidi - sn.fromMidi) * Math.min(1, frac * 1.4);
      const vib = 0.12 * Math.sin(2 * Math.PI * 5.8 * t);
      const f = 440 * Math.pow(2, (curMidi + vib - 69) / 12);
      leadPhase += (2 * Math.PI * f) / sampleRate;
      const env = Math.min(1, (t - sn.start) * 40) * Math.min(1, (sn.end - t) * 25);
      const rawLead = Math.sin(leadPhase) + 0.45 * Math.sin(2 * leadPhase) + 0.2 * Math.sin(3 * leadPhase);
      sig += Math.tanh(rawLead * 1.8) * 0.34 * env;
    }

    left[i] = Math.max(-0.95, Math.min(0.95, sig));
    right[i] = left[i];
  }

  return buffer;
}

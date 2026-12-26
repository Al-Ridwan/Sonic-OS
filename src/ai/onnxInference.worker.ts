/// <reference lib="webworker" />

interface TranscribeRequest {
  id: string;
  type: 'transcribe';
  pcm: Float32Array;
  sampleRate: number;
  modelBytes?: ArrayBuffer | null;
}

interface StemRequest {
  id: string;
  type: 'separate-stems';
  left: Float32Array;
  right: Float32Array;
  sampleRate: number;
  modelBytes?: ArrayBuffer | null;
}

type WorkerRequest = TranscribeRequest | StemRequest;

export interface PolyphonicNoteEvent {
  midi: number;
  timeSec: number;
  durationSec: number;
  confidence: number;
}

function fftInPlace(re: Float32Array, im: Float32Array): void {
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
      const tr = re[i]; re[i] = re[j]; re[j] = tr;
      const ti = im[i]; im[i] = im[j]; im[j] = ti;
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

function ifftInPlace(re: Float32Array, im: Float32Array): void {
  const n = re.length;
  for (let i = 0; i < n; i++) im[i] = -im[i];
  fftInPlace(re, im);
  for (let i = 0; i < n; i++) {
    re[i] /= n;
    im[i] = -im[i] / n;
  }
}

function freqToMidi(freq: number): number {
  return Math.round(69 + 12 * Math.log2(freq / 440));
}

function resampleMono(pcm: Float32Array, fromRate: number, toRate: number): Float32Array {
  if (fromRate === toRate || fromRate <= 0) return pcm;
  let src = pcm;
  if (toRate < fromRate) {
    const filtered = new Float32Array(pcm.length);
    const cutoff = toRate * 0.44;
    const alpha = 1 - Math.exp((-2 * Math.PI * cutoff) / fromRate);
    let y1 = 0;
    let y2 = 0;
    for (let i = 0; i < pcm.length; i++) {
      y1 += alpha * (pcm[i] - y1);
      y2 += alpha * (y1 - y2);
      filtered[i] = y2;
    }
    src = filtered;
  }
  const ratio = fromRate / toRate;
  const outLen = Math.max(1, Math.floor(src.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const pos = i * ratio;
    const idx = Math.floor(pos);
    const frac = pos - idx;
    const a = src[idx] ?? 0;
    const b = src[Math.min(src.length - 1, idx + 1)] ?? a;
    out[i] = a + (b - a) * frac;
  }
  return out;
}

interface OrtTensorOut {
  data: unknown;
  dims: readonly number[];
}

interface OrtSessionLike {
  inputNames: readonly string[];
  outputNames: readonly string[];
  run: (feeds: Record<string, unknown>) => Promise<Record<string, OrtTensorOut>>;
  release?: () => Promise<void>;
}

/**
 * Polyphonic multi-pitch transcription via Spotify Basic Pitch ONNX (nmp.onnx)
 * with clean fallback to built-in Harmonic Product Spectrum (HPS).
 */
async function runPolyphonicTranscribe(
  pcm: Float32Array,
  sampleRate: number,
  modelBytes?: ArrayBuffer | null
): Promise<{ notes: PolyphonicNoteEvent[]; engine: 'onnx-basic-pitch' | 'hps-polyphonic-worker' }> {
  if (modelBytes && modelBytes.byteLength > 1024) {
    let session: OrtSessionLike | null = null;
    try {
      const ort = await import('onnxruntime-web');
      if (ort.env?.wasm) {
        // Force single-thread in-worker WASM: avoids nested pthread sub-worker spawn failures under COOP/COEP
        ort.env.wasm.numThreads = 1;
        ort.env.wasm.proxy = false;
      }
      session = (await ort.InferenceSession.create(modelBytes, {
        executionProviders: ['wasm'],
      })) as unknown as OrtSessionLike;

      if (session) {
        const WIN = 43844;
        const HOP = 43844;
        const resampled = resampleMono(pcm, sampleRate, 22050);
        const maxLen = Math.min(resampled.length, 22050 * 24);
        const inputName = session.inputNames[0];
        if (inputName) {
          const rawEvents: PolyphonicNoteEvent[] = [];
          const padded = new Float32Array(WIN);

          for (let offset = 0; offset < maxLen; offset += HOP) {
            padded.fill(0);
            const sliceLen = Math.min(WIN, maxLen - offset);
            padded.set(resampled.subarray(offset, offset + sliceLen), 0);

            const tensor = new ort.Tensor('float32', padded, [1, WIN, 1]);
            const outputs = await session.run({ [inputName]: tensor });

            // Spotify nmp.onnx outputs 3 tensors: contours [1, T, 264], notes [1, T, 88], onsets [1, T, 88]
            // (often named StatefulPartitionedCall:0..2). Pick the 88-bin note activation tensor (highest mean)
            // and optional 88-bin onset tensor (lower mean) instead of accidentally grabbing 264-bin contours!
            const pitch88Tensors: Array<{ data: Float32Array; frames: number; bins: number; mean: number }> = [];
            for (const name of session.outputNames) {
              const out = outputs[name];
              if (out && out.data instanceof Float32Array && out.dims.length >= 2) {
                const bins = out.dims[out.dims.length - 1] ?? 0;
                const frames = out.dims[out.dims.length - 2] ?? 0;
                if (bins === 88 && frames > 0) {
                  let sum = 0;
                  for (let i = 0; i < out.data.length; i++) sum += out.data[i];
                  pitch88Tensors.push({
                    data: out.data,
                    frames,
                    bins,
                    mean: sum / Math.max(1, out.data.length),
                  });
                }
              }
            }

            pitch88Tensors.sort((a, b) => b.mean - a.mean);
            const noteOut = pitch88Tensors[0];
            const onsetOut = pitch88Tensors.length >= 2 ? pitch88Tensors[1] : null;

            if (noteOut) {
              const frames = noteOut.frames;
              const bins = 88;
              const winDurSec = WIN / 22050;
              const frameSec = winDurSec / Math.max(1, frames);
              const baseTimeSec = offset / 22050;

              const activeStart = new Map<number, { start: number; maxProb: number }>();
              for (let f = 0; f < frames; f++) {
                const t = baseTimeSec + f * frameSec;
                for (let b = 0; b < bins; b++) {
                  const midi = 21 + b;
                  const prob = noteOut.data[f * bins + b];
                  const onsetProb = onsetOut ? onsetOut.data[f * bins + b] : 0;
                  const cur = activeStart.get(midi);

                  // Re-articulate repeated notes when a sharp onset spike hits while already active
                  if (cur && onsetProb > 0.52 && t - cur.start >= 0.08) {
                    rawEvents.push({
                      midi,
                      timeSec: Number(cur.start.toFixed(3)),
                      durationSec: Number((t - cur.start).toFixed(3)),
                      confidence: Number(cur.maxProb.toFixed(2)),
                    });
                    activeStart.set(midi, { start: t, maxProb: Math.max(prob, onsetProb) });
                    continue;
                  }

                  if (prob > 0.36 || onsetProb > 0.5) {
                    if (!cur) {
                      activeStart.set(midi, { start: t, maxProb: Math.max(prob, onsetProb) });
                    } else if (prob > cur.maxProb) {
                      cur.maxProb = prob;
                    }
                  } else if (cur) {
                    const dur = t - cur.start;
                    if (dur >= 0.06 && cur.maxProb >= 0.42) {
                      rawEvents.push({
                        midi,
                        timeSec: Number(cur.start.toFixed(3)),
                        durationSec: Number(dur.toFixed(3)),
                        confidence: Number(cur.maxProb.toFixed(2)),
                      });
                    }
                    activeStart.delete(midi);
                  }
                }
              }
              const winEndTime = baseTimeSec + winDurSec;
              activeStart.forEach((val, midi) => {
                const dur = winEndTime - val.start;
                if (dur >= 0.06 && val.maxProb >= 0.42) {
                  rawEvents.push({
                    midi,
                    timeSec: Number(val.start.toFixed(3)),
                    durationSec: Number(dur.toFixed(3)),
                    confidence: Number(val.maxProb.toFixed(2)),
                  });
                }
              });
            }
          }

          if (rawEvents.length > 0) {
            rawEvents.sort((a, b) => a.timeSec - b.timeSec || b.confidence - a.confidence);
            return { notes: rawEvents.slice(0, 260), engine: 'onnx-basic-pitch' };
          }
        }
      }
    } catch {
      // Fall through cleanly to built-in polyphonic HPS worker engine
    } finally {
      if (session?.release) {
        await session.release().catch(() => {});
      }
    }
  }

  const fftSize = 4096;
  const hop = 2048;
  const hann = new Float32Array(fftSize);
  for (let i = 0; i < fftSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (fftSize - 1)));
  }

  const re = new Float32Array(fftSize);
  const im = new Float32Array(fftSize);
  const half = fftSize / 2;
  const mag = new Float32Array(half);
  const hps = new Float32Array(half);
  const events: PolyphonicNoteEvent[] = [];
  const lastSeenByMidi = new Map<number, number>();

  for (let offset = 0; offset + fftSize <= pcm.length; offset += hop) {
    let rms = 0;
    for (let i = 0; i < fftSize; i++) {
      const s = pcm[offset + i];
      rms += s * s;
      re[i] = s * hann[i];
      im[i] = 0;
    }
    rms = Math.sqrt(rms / fftSize);
    if (rms < 0.015) continue;

    fftInPlace(re, im);

    let maxMag = 1e-6;
    for (let i = 0; i < half; i++) {
      const m = Math.hypot(re[i], im[i]);
      mag[i] = m;
      if (m > maxMag) maxMag = m;
    }

    const maxBin = Math.floor(half / 3);
    let maxHps = 1e-9;
    for (let i = 2; i < maxBin; i++) {
      const val = (mag[i] / maxMag) * (mag[i * 2] / maxMag + 0.12) * (mag[i * 3] / maxMag + 0.12);
      hps[i] = val;
      if (val > maxHps) maxHps = val;
    }

    const timeSec = offset / sampleRate;
    const minBin = Math.max(2, Math.floor((65 * fftSize) / sampleRate));
    const hiBin = Math.min(maxBin - 1, Math.floor((1400 * fftSize) / sampleRate));

    const peaks: { midi: number; score: number }[] = [];
    for (let i = minBin; i < hiBin; i++) {
      const v = hps[i];
      if (v > maxHps * 0.28 && v > hps[i - 1] && v >= hps[i + 1]) {
        const freq = (i * sampleRate) / fftSize;
        const midi = freqToMidi(freq);
        if (midi >= 36 && midi <= 96) {
          peaks.push({ midi, score: v / maxHps });
        }
      }
    }

    peaks.sort((a, b) => b.score - a.score);
    const chosen = peaks.slice(0, 4);
    for (const p of chosen) {
      const prevTs = lastSeenByMidi.get(p.midi) ?? -1;
      if (timeSec - prevTs > 0.16) {
        events.push({
          midi: p.midi,
          timeSec: Number(timeSec.toFixed(3)),
          durationSec: Number((hop / sampleRate).toFixed(3)),
          confidence: Number(Math.min(0.99, p.score).toFixed(2)),
        });
        lastSeenByMidi.set(p.midi, timeSec);
      }
    }
  }

  return { notes: events.slice(0, 160), engine: 'hps-polyphonic-worker' };
}

/**
 * Offline 4-Stem Separator (Vocals, Bass, Drums, Instruments) running in the Web Worker:
 * Uses cached HTDemucs ONNX when supplied (chunked 7.8s stereo 44.1kHz windows),
 * falling back cleanly to the built-in STFT Spectral-Masking engine.
 */
async function runSpectralStemSeparation(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  modelBytes?: ArrayBuffer | null,
  reqId?: string
): Promise<{
  vocals: Float32Array;
  bass: Float32Array;
  drums: Float32Array;
  instruments: Float32Array;
  engine: 'onnx-stems' | 'spectral-mask-worker';
}> {
  const len = Math.min(left.length, right.length);

  if (modelBytes && modelBytes.byteLength > 100_000) {
    let session: OrtSessionLike | null = null;
    try {
      const ort = await import('onnxruntime-web');
      if (ort.env?.wasm) {
        ort.env.wasm.numThreads = 1;
        ort.env.wasm.proxy = false;
      }
      session = (await ort.InferenceSession.create(modelBytes, {
        executionProviders: ['wasm'],
      })) as unknown as OrtSessionLike;

      if (session && session.inputNames[0]) {
        const DEMUCS_SR = 44100;
        const SEG = 343980;
        const left44 = resampleMono(left.subarray(0, len), sampleRate, DEMUCS_SR);
        const right44 = resampleMono(right.subarray(0, len), sampleRate, DEMUCS_SR);
        const total44 = Math.min(left44.length, right44.length);

        const outDrums44 = new Float32Array(total44);
        const outBass44 = new Float32Array(total44);
        const outInst44 = new Float32Array(total44);
        const outVocals44 = new Float32Array(total44);

        const inputName = session.inputNames[0];
        const planar = new Float32Array(2 * SEG);
        const OVERLAP = Math.floor(SEG * 0.1);
        const STEP = SEG - OVERLAP;
        const totalChunks = Math.max(1, Math.ceil(Math.max(1, total44 - OVERLAP) / STEP));

        for (let offset = 0, chunkIdx = 0; offset < total44; offset += STEP, chunkIdx++) {
          if (reqId) {
            self.postMessage({
              type: 'progress',
              id: reqId,
              message: `HTDemucs neural separation: chunk ${chunkIdx + 1}/${totalChunks} (${Math.round(((chunkIdx + 1) / totalChunks) * 100)}%)...`,
            });
          }
          planar.fill(0);
          const chunkLen = Math.min(SEG, total44 - offset);
          planar.set(left44.subarray(offset, offset + chunkLen), 0);
          planar.set(right44.subarray(offset, offset + chunkLen), SEG);

          const tensor = new ort.Tensor('float32', planar, [1, 2, SEG]);
          const outputs = await session.run({ [inputName]: tensor });
          const outKey = session.outputNames[0];
          const outTensor = outputs[outKey];
          if (outTensor && outTensor.data instanceof Float32Array && outTensor.dims.length >= 4) {
            const numStems = outTensor.dims[1] ?? 4;
            const outCh = outTensor.dims[2] ?? 2;
            const outSeg = outTensor.dims[3] ?? SEG;
            const stemStride = outCh * outSeg;
            const copyLen = Math.min(chunkLen, outSeg);
            const data = outTensor.data;
            const hasPrev = chunkIdx > 0;
            const hasNext = offset + SEG < total44;

            const readStemMono = (stemIdx: number, dest: Float32Array) => {
              if (stemIdx >= numStems) return;
              const baseL = stemIdx * stemStride;
              const baseR = baseL + (outCh > 1 ? outSeg : 0);
              for (let i = 0; i < copyLen; i++) {
                let w = 1;
                if (hasPrev && i < OVERLAP) w = i / OVERLAP;
                else if (hasNext && i >= copyLen - OVERLAP) w = (copyLen - i) / OVERLAP;
                dest[offset + i] += 0.5 * (data[baseL + i] + data[baseR + i]) * w;
              }
            };

            readStemMono(0, outDrums44);
            readStemMono(1, outBass44);
            readStemMono(2, outInst44);
            readStemMono(3, outVocals44);
            if (numStems >= 6) {
              readStemMono(4, outInst44);
              readStemMono(5, outInst44);
            }
          }
          if (offset + SEG >= total44) break;
        }

        return {
          drums: resampleMono(outDrums44, DEMUCS_SR, sampleRate).subarray(0, len),
          bass: resampleMono(outBass44, DEMUCS_SR, sampleRate).subarray(0, len),
          instruments: resampleMono(outInst44, DEMUCS_SR, sampleRate).subarray(0, len),
          vocals: resampleMono(outVocals44, DEMUCS_SR, sampleRate).subarray(0, len),
          engine: 'onnx-stems',
        };
      }
    } catch {
      // Fall through cleanly to built-in STFT Spectral Mask separator
    } finally {
      if (session?.release) {
        await session.release().catch(() => {});
      }
    }
  }

  const engine: 'onnx-stems' | 'spectral-mask-worker' = 'spectral-mask-worker';
  const vocals = new Float32Array(len);
  const bass = new Float32Array(len);
  const drums = new Float32Array(len);
  const instruments = new Float32Array(len);

  const fftSize = 2048;
  const hop = 512;
  const hann = new Float32Array(fftSize);
  for (let i = 0; i < fftSize; i++) {
    hann[i] = 0.5 * (1 - Math.cos((2 * Math.PI * i) / (fftSize - 1)));
  }

  const reL = new Float32Array(fftSize);
  const imL = new Float32Array(fftSize);
  const reR = new Float32Array(fftSize);
  const imR = new Float32Array(fftSize);
  const prevMag = new Float32Array(fftSize / 2 + 1);

  const outRe = new Float32Array(fftSize);
  const outIm = new Float32Array(fftSize);

  const binHz = sampleRate / fftSize;
  const bassCutoff = Math.floor(210 / binHz);
  const vocalLow = Math.floor(190 / binHz);
  const vocalHigh = Math.floor(4600 / binHz);

  const norm = 2 / 3;

  for (let pos = 0; pos + fftSize <= len; pos += hop) {
    for (let i = 0; i < fftSize; i++) {
      const w = hann[i];
      reL[i] = left[pos + i] * w;
      imL[i] = 0;
      reR[i] = right[pos + i] * w;
      imR[i] = 0;
    }

    fftInPlace(reL, imL);
    fftInPlace(reR, imR);

    const half = fftSize / 2;
    const mVoc = new Float32Array(half + 1);
    const mBass = new Float32Array(half + 1);
    const mDrum = new Float32Array(half + 1);
    const mInst = new Float32Array(half + 1);

    for (let k = 0; k <= half; k++) {
      const midRe = 0.5 * (reL[k] + reR[k]);
      const midIm = 0.5 * (imL[k] + imR[k]);
      const sideRe = 0.5 * (reL[k] - reR[k]);
      const sideIm = 0.5 * (imL[k] - imR[k]);

      const midMag = Math.hypot(midRe, midIm);
      const sideMag = Math.hypot(sideRe, sideIm);
      const totalMag = midMag + sideMag + 1e-6;
      const flux = Math.max(0, midMag - prevMag[k]) / (prevMag[k] + 1e-4);
      prevMag[k] = midMag * 0.7 + prevMag[k] * 0.3;

      const centerRatio = midMag / totalMag;
      const isTransient = Math.min(1, flux * 0.35);

      if (k <= bassCutoff) {
        mBass[k] = 0.85 * (1 - isTransient * 0.45);
        mDrum[k] = 0.85 * (isTransient * 0.55);
        mInst[k] = 0.15;
      } else if (k >= vocalLow && k <= vocalHigh) {
        mVoc[k] = Math.pow(centerRatio, 1.8) * (1 - isTransient * 0.5);
        mDrum[k] = isTransient * 0.65;
        mInst[k] = Math.max(0.05, 1 - mVoc[k] - mDrum[k] * 0.6);
      } else {
        mDrum[k] = 0.35 + isTransient * 0.55;
        mVoc[k] = centerRatio * 0.25;
        mInst[k] = Math.max(0.1, 1 - mDrum[k] * 0.7);
      }
    }

    const synthesizeStem = (mask: Float32Array, target: Float32Array, useSideOnly = false) => {
      for (let k = 0; k <= half; k++) {
        const srcRe = useSideOnly ? 0.5 * (reL[k] - reR[k]) : 0.5 * (reL[k] + reR[k]);
        const srcIm = useSideOnly ? 0.5 * (imL[k] - imR[k]) : 0.5 * (imL[k] + imR[k]);
        const m = mask[k];
        outRe[k] = srcRe * m;
        outIm[k] = srcIm * m;
        if (k > 0 && k < half) {
          outRe[fftSize - k] = outRe[k];
          outIm[fftSize - k] = -outIm[k];
        }
      }
      ifftInPlace(outRe, outIm);
      for (let i = 0; i < fftSize; i++) {
        target[pos + i] += outRe[i] * hann[i] * norm;
      }
    };

    synthesizeStem(mVoc, vocals, false);
    synthesizeStem(mBass, bass, false);
    synthesizeStem(mDrum, drums, false);
    synthesizeStem(mInst, instruments, false);
  }

  return { vocals, bass, drums, instruments, engine };
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const msg = event.data;
  try {
    if (msg.type === 'transcribe') {
      const result = await runPolyphonicTranscribe(msg.pcm, msg.sampleRate, msg.modelBytes);
      self.postMessage({ id: msg.id, ok: true, result });
    } else if (msg.type === 'separate-stems') {
      const result = await runSpectralStemSeparation(
        msg.left,
        msg.right,
        msg.sampleRate,
        msg.modelBytes,
        msg.id
      );
      self.postMessage(
        { id: msg.id, ok: true, result },
        [result.vocals.buffer, result.bass.buffer, result.drums.buffer, result.instruments.buffer]
      );
    }
  } catch (err) {
    self.postMessage({
      id: msg.id,
      ok: false,
      error: err instanceof Error ? err.message : 'Worker inference failed',
    });
  }
};

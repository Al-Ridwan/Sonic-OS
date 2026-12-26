export interface PitchDetectionResult {
  freq: number | null;
  rms: number;
}

/**
 * YIN cumulative mean normalized difference pitch detector with RMS noise gate
 * and parabolic interpolation. Eliminates sub-harmonic octave errors cleanly.
 */
export function detectPitchFromBuffer(buffer: Float32Array, sampleRate: number): PitchDetectionResult {
  const size = buffer.length;
  // Remove DC bias before computing RMS so USB mic/interface DC offset doesn't defeat noise gate
  let mean = 0;
  for (let i = 0; i < size; i++) mean += buffer[i];
  mean /= Math.max(1, size);

  let sumSq = 0;
  for (let i = 0; i < size; i++) {
    const v = buffer[i] - mean;
    sumSq += v * v;
  }
  const rms = Math.sqrt(sumSq / size);
  if (rms < 0.015) {
    return { freq: null, rms };
  }

  const minLag = Math.max(16, Math.floor(sampleRate / 1600));
  const maxLag = Math.min(Math.floor(size / 2) - 1, Math.floor(sampleRate / 38));
  if (maxLag <= minLag) return { freq: null, rms };

  const half = Math.floor(size / 2);
  const diff = new Float32Array(maxLag + 1);
  for (let tau = 1; tau <= maxLag; tau++) {
    let sum = 0;
    for (let i = 0; i < half; i++) {
      const d = buffer[i] - buffer[i + tau];
      sum += d * d;
    }
    diff[tau] = sum;
  }

  // Cumulative mean normalized difference
  const cmnd = new Float32Array(maxLag + 1);
  cmnd[0] = 1;
  let runningSum = 0;
  for (let tau = 1; tau <= maxLag; tau++) {
    runningSum += diff[tau];
    cmnd[tau] = runningSum > 0 ? (diff[tau] * tau) / runningSum : 1;
  }

  // Find first local minimum below YIN threshold (0.15)
  const threshold = 0.15;
  let bestTau = -1;
  for (let tau = minLag; tau <= maxLag; tau++) {
    if (cmnd[tau] < threshold) {
      while (tau + 1 <= maxLag && cmnd[tau + 1] < cmnd[tau]) {
        tau++;
      }
      bestTau = tau;
      break;
    }
  }

  // Fallback: pick the FIRST local minimum below 0.36 (prevents global-min 1-2 octave-down drops!)
  if (bestTau === -1) {
    for (let tau = minLag + 1; tau < maxLag; tau++) {
      if (cmnd[tau] < 0.36 && cmnd[tau] <= cmnd[tau - 1] && cmnd[tau] <= cmnd[tau + 1]) {
        bestTau = tau;
        break;
      }
    }
  }

  if (bestTau === -1) {
    return { freq: null, rms };
  }

  // Parabolic interpolation with strict concavity guard and [-0.5, 0.5] clamp
  let refinedTau = bestTau;
  if (bestTau > minLag && bestTau < maxLag) {
    const s0 = cmnd[bestTau - 1];
    const s1 = cmnd[bestTau];
    const s2 = cmnd[bestTau + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (denom < -1e-9) {
      const shift = Math.max(-0.5, Math.min(0.5, (s2 - s0) / denom));
      refinedTau = bestTau + shift;
    }
  }

  const freq = sampleRate / refinedTau;
  if (!Number.isFinite(freq) || freq < 35 || freq > 1800) {
    return { freq: null, rms };
  }
  return { freq, rms };
}

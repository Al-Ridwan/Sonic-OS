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
  let sumSq = 0;
  for (let i = 0; i < size; i++) {
    sumSq += buffer[i] * buffer[i];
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

  // Fallback to global minimum if slightly noisier signal
  if (bestTau === -1) {
    let minVal = 0.45;
    for (let tau = minLag; tau <= maxLag; tau++) {
      if (cmnd[tau] < minVal) {
        minVal = cmnd[tau];
        bestTau = tau;
      }
    }
  }

  if (bestTau === -1) {
    return { freq: null, rms };
  }

  // Parabolic interpolation for sub-sample precision
  let refinedTau = bestTau;
  if (bestTau > minLag && bestTau < maxLag) {
    const s0 = cmnd[bestTau - 1];
    const s1 = cmnd[bestTau];
    const s2 = cmnd[bestTau + 1];
    const denom = 2 * (2 * s1 - s2 - s0);
    if (Math.abs(denom) > 1e-9) {
      refinedTau = bestTau + (s2 - s0) / denom;
    }
  }

  const freq = sampleRate / refinedTau;
  if (!Number.isFinite(freq) || freq < 35 || freq > 1800) {
    return { freq: null, rms };
  }
  return { freq, rms };
}

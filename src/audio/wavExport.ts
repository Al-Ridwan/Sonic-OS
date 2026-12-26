/**
 * Mixes one or more AudioBuffers into a single 16-bit PCM WAV Blob offline.
 */
export function encodeAudioBuffersToWav(
  tracks: { buffer: AudioBuffer; volume: number; muted: boolean }[]
): Blob | null {
  const active = tracks.filter(t => !t.muted && t.buffer.length > 0);
  if (active.length === 0) return null;

  const sampleRate = active[0].buffer.sampleRate;
  const maxDurationSec = Math.max(...active.map(t => t.buffer.length / t.buffer.sampleRate));
  const maxLength = Math.max(1, Math.round(maxDurationSec * sampleRate));
  const mixed = new Float32Array(maxLength);

  for (const t of active) {
    const chCount = t.buffer.numberOfChannels;
    const ch0 = t.buffer.getChannelData(0);
    const ch1 = chCount > 1 ? t.buffer.getChannelData(1) : null;
    const srcLen = t.buffer.length;
    const ratio = t.buffer.sampleRate / sampleRate;
    const resampledLen = Math.max(1, Math.round(srcLen / ratio));

    for (let i = 0; i < maxLength; i++) {
      // Tile shorter loop tracks seamlessly to full mix duration + resample mismatched sample rates
      const wrapped = i % resampledLen;
      const srcPos = wrapped * ratio;
      const idx = Math.floor(srcPos);
      const frac = srcPos - idx;
      const idx2 = Math.min(srcLen - 1, idx + 1);
      const s0 = ch1 ? 0.5 * (ch0[idx] + ch1[idx]) : ch0[idx];
      const s1 = ch1 ? 0.5 * (ch0[idx2] + ch1[idx2]) : ch0[idx2];
      mixed[i] += (s0 + (s1 - s0) * frac) * t.volume;
    }
  }

  // Soft-clip normalize so mix never distorts
  let peak = 0;
  for (let i = 0; i < maxLength; i++) {
    const a = Math.abs(mixed[i]);
    if (a > peak) peak = a;
  }
  const scale = peak > 0.95 ? 0.95 / peak : 1;

  const dataByteLen = maxLength * 2;
  const wavBuf = new ArrayBuffer(44 + dataByteLen);
  const view = new DataView(wavBuf);

  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataByteLen, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataByteLen, true);

  let offset = 44;
  for (let i = 0; i < maxLength; i++) {
    const clamped = Math.max(-1, Math.min(1, mixed[i] * scale));
    view.setInt16(offset, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
    offset += 2;
  }

  return new Blob([wavBuf], { type: 'audio/wav' });
}

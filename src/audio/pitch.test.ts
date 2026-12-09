import { describe, it, expect } from 'vitest';
import { detectPitchFromBuffer } from './pitch';

function makeSine(freq: number, sampleRate: number, length: number, amplitude = 0.5): Float32Array {
  const buf = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    buf[i] = amplitude * Math.sin((2 * Math.PI * freq * i) / sampleRate);
  }
  return buf;
}

describe('Autocorrelation pitch detector', () => {
  it('detects 440 Hz A4 accurately', () => {
    const buf = makeSine(440, 44100, 4096);
    const { freq } = detectPitchFromBuffer(buf, 44100);
    expect(freq).not.toBeNull();
    expect(Math.abs(freq! - 440)).toBeLessThan(1.5);
  });

  it('detects 82.41 Hz Guitar low E2 accurately', () => {
    const buf = makeSine(82.41, 44100, 4096);
    const { freq } = detectPitchFromBuffer(buf, 44100);
    expect(freq).not.toBeNull();
    expect(Math.abs(freq! - 82.41)).toBeLessThan(1.0);
  });

  it('gates out silence and very low-amplitude noise', () => {
    const quiet = makeSine(440, 44100, 4096, 0.001);
    const { freq } = detectPitchFromBuffer(quiet, 44100);
    expect(freq).toBeNull();
  });
});

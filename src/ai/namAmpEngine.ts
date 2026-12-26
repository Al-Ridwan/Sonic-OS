import type { NamProfileSummary } from './modelCache';

export interface NamAmpNodeHandle {
  input: AudioNode;
  output: AudioNode;
  applyProfile: (profile: NamProfileSummary) => void;
  setMix: (wet: number) => void;
  destroy: () => void;
  mode: 'audioworklet' | 'waveshaper-fallback';
}

const NAM_WORKLET_CODE = `
class SonicNamProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'drive', defaultValue: 0.55, minValue: 0.05, maxValue: 1.0 },
      { name: 'bright', defaultValue: 0.5, minValue: 0.0, maxValue: 1.0 },
      { name: 'outGain', defaultValue: 0.85, minValue: 0.0, maxValue: 2.0 },
    ];
  }
  constructor() {
    super();
    this.bias = 0.08;
    this.z1 = [0, 0];
    this.z2 = [0, 0];
    this.stopped = false;
    this.weights = [0.6, -0.25, 0.12, 0.05];
    this.port.onmessage = (e) => {
      const msg = e.data || {};
      if (msg.stop) {
        this.stopped = true;
        return;
      }
      if (Array.isArray(msg.weights) && msg.weights.length > 0) {
        this.weights = msg.weights.slice(0, 16);
      }
      if (typeof msg.bias === 'number') {
        this.bias = Math.max(-0.25, Math.min(0.25, msg.bias));
      }
    };
  }
  process(inputs, outputs, parameters) {
    const input = inputs[0];
    const output = outputs[0];
    if (!input || !output || input.length === 0) return true;
    const drive = parameters.drive[0];
    const bright = parameters.bright[0];
    const outGain = parameters.outGain[0];
    const preGain = 1.5 + drive * 16.0;
    const w0 = this.weights[0] || 0.6;
    const w1 = this.weights[1] || -0.2;

    for (let ch = 0; ch < output.length; ch++) {
      const inCh = input[Math.min(ch, input.length - 1)];
      const outCh = output[ch];
      if (!inCh || !outCh) continue;
      let z1 = this.z1[ch] ?? 0;
      let z2 = this.z2[ch] ?? 0;
      for (let i = 0; i < outCh.length; i++) {
        const x = inCh[i] * preGain;
        // Asymmetric WaveNet/tube activation + sample-rate-independent 1-pole tone filter
        const cutoffHz = 1200 + bright * 5800;
        const alpha = 1 - Math.exp((-2 * Math.PI * cutoffHz) / sampleRate);
        const stage1 = Math.tanh(x + this.bias) - Math.tanh(this.bias);
        const stage2 = Math.tanh(stage1 * (1.2 + Math.abs(w0)) + z1 * (w1 * 0.15));
        const lp = z2 + alpha * (stage2 - z2);
        z1 = stage1;
        z2 = lp;
        outCh[i] = lp * outGain;
      }
      this.z1[ch] = z1;
      this.z2[ch] = z2;
    }
    return !this.stopped;
  }
}
registerProcessor('sonic-nam-processor', SonicNamProcessor);
`;

const loadingContexts = new WeakMap<AudioContext, Promise<boolean>>();

async function ensureNamWorklet(ctx: AudioContext): Promise<boolean> {
  if (!ctx.audioWorklet) return false;
  const existing = loadingContexts.get(ctx);
  if (existing) return existing;
  const promise = (async () => {
    try {
      const blob = new Blob([NAM_WORKLET_CODE], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      await ctx.audioWorklet.addModule(url);
      URL.revokeObjectURL(url);
      return true;
    } catch {
      loadingContexts.delete(ctx);
      return false;
    }
  })();
  loadingContexts.set(ctx, promise);
  return promise;
}

export async function createNamAmpNode(
  ctx: AudioContext,
  profile: NamProfileSummary
): Promise<NamAmpNodeHandle> {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const dryGain = ctx.createGain();
  const wetGain = ctx.createGain();
  dryGain.gain.value = 0;
  wetGain.gain.value = 1;

  input.connect(dryGain).connect(output);

  const hasWorklet = await ensureNamWorklet(ctx);
  if (hasWorklet) {
    const worklet = new AudioWorkletNode(ctx, 'sonic-nam-processor');
    const cabFilter = ctx.createBiquadFilter();
    cabFilter.type = 'lowpass';
    cabFilter.frequency.value = 4800 + profile.brightHint * 2400;
    cabFilter.Q.value = 0.85;

    input.connect(worklet).connect(cabFilter).connect(wetGain).connect(output);

    const applyProfile = (next: NamProfileSummary) => {
      const pDrive = worklet.parameters.get('drive');
      const pBright = worklet.parameters.get('bright');
      const pOut = worklet.parameters.get('outGain');
      pDrive?.setTargetAtTime(next.driveHint, ctx.currentTime, 0.015);
      pBright?.setTargetAtTime(next.brightHint, ctx.currentTime, 0.015);
      const gainLinear = Math.max(0.35, Math.min(1.4, Math.pow(10, next.gainDb / 40)));
      pOut?.setTargetAtTime(gainLinear, ctx.currentTime, 0.015);
      cabFilter.frequency.setTargetAtTime(4200 + next.brightHint * 3200, ctx.currentTime, 0.03);
      worklet.port.postMessage({
        weights: next.rawWeightsSample,
        bias: (next.rawWeightsSample[2] ?? 0.06) * 0.2,
      });
    };

    applyProfile(profile);

    return {
      input,
      output,
      applyProfile,
      setMix: (wet: number) => {
        const w = Math.max(0, Math.min(1, wet));
        wetGain.gain.setTargetAtTime(w, ctx.currentTime, 0.02);
        dryGain.gain.setTargetAtTime(1 - w, ctx.currentTime, 0.02);
      },
      destroy: () => {
        try {
          worklet.port.postMessage({ stop: true });
          input.disconnect();
          dryGain.disconnect();
          wetGain.disconnect();
          worklet.disconnect();
          cabFilter.disconnect();
          output.disconnect();
        } catch {
          // ignore
        }
      },
      mode: 'audioworklet',
    };
  }

  // Fallback WaveShaperNode if AudioWorklet is unavailable
  const shaper = ctx.createWaveShaper();
  shaper.oversample = '4x';
  const makeCurve = (drive: number): Float32Array<ArrayBuffer> => {
    const n = 2048;
    const buf = new ArrayBuffer(n * 4);
    const arr = new Float32Array(buf);
    const k = 2 + drive * 28;
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      arr[i] = Math.tanh(x * k);
    }
    return arr;
  };
  shaper.curve = makeCurve(profile.driveHint);
  input.connect(shaper).connect(wetGain).connect(output);

  return {
    input,
    output,
    applyProfile: next => {
      shaper.curve = makeCurve(next.driveHint);
    },
    setMix: (wet: number) => {
      const w = Math.max(0, Math.min(1, wet));
      wetGain.gain.setTargetAtTime(w, ctx.currentTime, 0.02);
      dryGain.gain.setTargetAtTime(1 - w, ctx.currentTime, 0.02);
    },
    destroy: () => {
      try {
        input.disconnect();
        dryGain.disconnect();
        wetGain.disconnect();
        shaper.disconnect();
        output.disconnect();
      } catch {
        // ignore
      }
    },
    mode: 'waveshaper-fallback',
  };
}

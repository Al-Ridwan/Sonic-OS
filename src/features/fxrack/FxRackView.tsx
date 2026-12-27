import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Upload, Sliders, Headphones, Zap } from 'lucide-react';
import { getAudioContext } from '../../audio/context';
import { getChannelInput } from '../../audio/studioBus';
import { useStudio } from '../../context/AppContext';

type ReverbPreset = 'room' | 'hall' | 'spring';

function createSoftClipCurve(drive: number): Float32Array<ArrayBuffer> {
  const n = 2048;
  const buf = new ArrayBuffer(n * 4);
  const curve = new Float32Array(buf);
  const k = Math.max(0.5, drive * 48);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((1 + k) * x) / (1 + k * Math.abs(x));
  }
  return curve;
}

function createProceduralIR(ctx: AudioContext, preset: ReverbPreset): AudioBuffer {
  const duration = preset === 'hall' ? 2.6 : preset === 'spring' ? 1.4 : 0.75;
  const decay = preset === 'hall' ? 2.8 : preset === 'spring' ? 4.2 : 3.4;
  const cutoffHz = preset === 'spring' ? 2400 : 3500;
  const lpAlpha = 1 - Math.exp((-2 * Math.PI * cutoffHz) / ctx.sampleRate);
  const len = Math.floor(ctx.sampleRate * duration);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const env = Math.pow(1 - i / len, decay);
      const springMod = preset === 'spring' ? 0.7 + 0.3 * Math.sin(i * 0.045) : 1;
      const sample = (Math.random() * 2 - 1) * env * springMod;
      lp += lpAlpha * (sample - lp);
      data[i] = lp;
    }
  }
  return buf;
}

export const FxRackView: React.FC = () => {
  const { bpm } = useStudio();
  const [live, setLive] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  // FX Parameters
  const [driveOn, setDriveOn] = useState(true);
  const [driveAmt, setDriveAmt] = useState(0.35);
  const [chorusOn, setChorusOn] = useState(true);
  const [delayOn, setDelayOn] = useState(true);
  const [delayMix, setDelayMix] = useState(0.25);
  const [reverbOn, setReverbOn] = useState(true);
  const [reverbPreset, setReverbPreset] = useState<ReverbPreset>('hall');
  const [reverbMix, setReverbMix] = useState(0.32);
  const [customIrName, setCustomIrName] = useState<string | null>(null);

  // 3D Binaural HRTF Soundstage position (-1..1 X = left/right, -1..1 Z = front/back)
  const [posX, setPosX] = useState(0);
  const [posZ, setPosZ] = useState(-0.4);

  const streamRef = useRef<MediaStream | null>(null);
  const startingRef = useRef(false);
  const customIrBufferRef = useRef<AudioBuffer | null>(null);
  const nodesRef = useRef<{
    src: MediaStreamAudioSourceNode;
    comp: DynamicsCompressorNode;
    shaper: WaveShaperNode;
    chorusDelay: DelayNode;
    chorusLfo: OscillatorNode;
    chorusDepth: GainNode;
    chorusWet: GainNode;
    delayNode: DelayNode;
    delayFb: GainNode;
    delayWet: GainNode;
    convolver: ConvolverNode;
    reverbWet: GainNode;
    panner: PannerNode;
    output: GainNode;
  } | null>(null);
  const irFileRef = useRef<HTMLInputElement | null>(null);

  const stopRack = () => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    const n = nodesRef.current;
    if (n) {
      try { n.chorusLfo.stop(); } catch { /* ignore */ }
      try { n.chorusDelay.disconnect(); } catch { /* ignore */ }
      try { n.src.disconnect(); } catch { /* ignore */ }
      try { n.comp.disconnect(); } catch { /* ignore */ }
      try { n.shaper.disconnect(); } catch { /* ignore */ }
      try { n.chorusDepth.disconnect(); } catch { /* ignore */ }
      try { n.chorusWet.disconnect(); } catch { /* ignore */ }
      try { n.delayNode.disconnect(); } catch { /* ignore */ }
      try { n.delayFb.disconnect(); } catch { /* ignore */ }
      try { n.delayWet.disconnect(); } catch { /* ignore */ }
      try { n.convolver.disconnect(); } catch { /* ignore */ }
      try { n.reverbWet.disconnect(); } catch { /* ignore */ }
      try { n.panner.disconnect(); } catch { /* ignore */ }
      try { n.output.disconnect(); } catch { /* ignore */ }
    }
    nodesRef.current = null;
    setLive(false);
  };

  const startRack = async () => {
    if (startingRef.current || live) return;
    startingRef.current = true;
    setErr(null);
    try {
      // Unlock AudioContext synchronously inside user gesture before awaiting getUserMedia (fixes iOS Safari)
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      streamRef.current = stream;
      await ctx.resume().catch(() => {});

      const src = ctx.createMediaStreamSource(stream);
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -18;
      comp.ratio.value = 4;

      const shaper = ctx.createWaveShaper();
      shaper.curve = createSoftClipCurve(driveOn ? driveAmt : 0);
      shaper.oversample = '2x';

      // Stereo Chorus
      const chorusDelay = ctx.createDelay(0.05);
      chorusDelay.delayTime.value = 0.018;
      const chorusLfo = ctx.createOscillator();
      chorusLfo.frequency.value = 1.2;
      const chorusDepth = ctx.createGain();
      chorusDepth.gain.value = chorusOn ? 0.004 : 0;
      const chorusWet = ctx.createGain();
      chorusWet.gain.value = chorusOn ? 0.65 : 0;
      chorusLfo.connect(chorusDepth).connect(chorusDelay.delayTime);
      chorusLfo.start();

      // BPM-synced Delay (dotted eighth / eighth)
      const delayNode = ctx.createDelay(2.0);
      delayNode.delayTime.value = Math.min(1.5, (60 / Math.max(40, bpm)) * 0.5);
      const delayFb = ctx.createGain();
      delayFb.gain.value = 0.36;
      const delayWet = ctx.createGain();
      delayWet.gain.value = delayOn ? delayMix : 0;

      // Real ConvolverNode Convolution Reverb / IR Loader
      const convolver = ctx.createConvolver();
      convolver.buffer = customIrBufferRef.current ?? createProceduralIR(ctx, reverbPreset);
      const reverbWet = ctx.createGain();
      reverbWet.gain.value = reverbOn ? reverbMix : 0;

      // 3D Binaural HRTF Panner
      const panner = ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.positionX.value = posX * 3;
      panner.positionZ.value = posZ * 3;

      const output = ctx.createGain();
      output.gain.value = 0.85;

      // Signal Chain
      src.connect(comp).connect(shaper);
      shaper.connect(chorusDelay).connect(chorusWet).connect(panner);
      shaper.connect(panner);

      shaper.connect(delayNode);
      delayNode.connect(delayFb).connect(delayNode);
      delayNode.connect(delayWet).connect(panner);

      shaper.connect(convolver).connect(reverbWet).connect(panner);
      panner.connect(output).connect(getChannelInput('other', ctx));

      nodesRef.current = {
        src,
        comp,
        shaper,
        chorusDelay,
        chorusLfo,
        chorusDepth,
        chorusWet,
        delayNode,
        delayFb,
        delayWet,
        convolver,
        reverbWet,
        panner,
        output,
      };
      setLive(true);
    } catch {
      setErr('Microphone / audio interface permission denied.');
      stopRack();
    } finally {
      startingRef.current = false;
    }
  };

  useEffect(() => {
    const n = nodesRef.current;
    if (!n) return;
    const ctx = getAudioContext();
    n.shaper.curve = createSoftClipCurve(driveOn ? driveAmt : 0);
    n.chorusDepth.gain.setTargetAtTime(chorusOn ? 0.004 : 0, ctx.currentTime, 0.03);
    n.chorusWet.gain.setTargetAtTime(chorusOn ? 0.65 : 0, ctx.currentTime, 0.03);
    n.delayNode.delayTime.setTargetAtTime(
      Math.min(1.5, (60 / Math.max(40, bpm)) * 0.5),
      ctx.currentTime,
      0.04
    );
    n.delayWet.gain.setTargetAtTime(delayOn ? delayMix : 0, ctx.currentTime, 0.03);
    n.reverbWet.gain.setTargetAtTime(reverbOn ? reverbMix : 0, ctx.currentTime, 0.03);
    n.panner.positionX.setTargetAtTime(posX * 3, ctx.currentTime, 0.04);
    n.panner.positionZ.setTargetAtTime(posZ * 3, ctx.currentTime, 0.04);
  }, [driveOn, driveAmt, chorusOn, delayOn, delayMix, reverbOn, reverbMix, bpm, posX, posZ]);

  useEffect(() => {
    if (!nodesRef.current || customIrName) return;
    nodesRef.current.convolver.buffer = createProceduralIR(getAudioContext(), reverbPreset);
  }, [reverbPreset, customIrName]);

  useEffect(() => () => stopRack(), []);

  const handleLoadCustomIr = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const decoded = await getAudioContext().decodeAudioData(buf);
      customIrBufferRef.current = decoded;
      if (nodesRef.current) {
        nodesRef.current.convolver.buffer = decoded;
      }
      setCustomIrName(file.name);
    } catch {
      setErr('Could not decode custom .wav Impulse Response.');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white flex items-center gap-2">
            <Sliders className="w-5 h-5 text-cyan-400" />
            Modular FX Pedalboard, Convolution IR &amp; 3D Binaural Room
          </h1>
          <p className="text-xs text-slate-400">
            Live zero-latency Web Audio signal chain (Overdrive, Chorus, BPM Delay, ConvolverNode IR Loader &amp; HRTF 3D Panner) — wear headphones!
          </p>
        </div>

        <button
          onClick={live ? stopRack : startRack}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer border ${
            live
              ? 'border-rose-400 bg-rose-500/20 text-rose-200'
              : 'btn-neon'
          }`}
        >
          {live ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          {live ? 'Stop Live FX Rig' : 'Enable Live Input FX'}
        </button>
      </div>

      {err && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs text-rose-200">
          {err}
        </div>
      )}

      {/* Pedalboard Chain */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        {/* Pedal 1: Tube Overdrive */}
        <div className="glass rounded-2xl p-4 space-y-3 border border-amber-500/30">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1">
              <Zap className="w-3.5 h-3.5" /> Tube Drive
            </span>
            <button
              onClick={() => setDriveOn(v => !v)}
              className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                driveOn ? 'border-amber-400 bg-amber-500/20 text-amber-200' : 'border-slate-700 text-slate-500'
              }`}
            >
              {driveOn ? 'ON' : 'BYPASS'}
            </button>
          </div>
          <label className="block text-xs text-slate-300 space-y-1">
            <span>Saturation: {Math.round(driveAmt * 100)}%</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={driveAmt}
              onChange={e => setDriveAmt(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </label>
        </div>

        {/* Pedal 2: Stereo Chorus */}
        <div className="glass rounded-2xl p-4 space-y-3 border border-cyan-500/30">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-cyan-300">
              Analog Chorus
            </span>
            <button
              onClick={() => setChorusOn(v => !v)}
              className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                chorusOn ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200' : 'border-slate-700 text-slate-500'
              }`}
            >
              {chorusOn ? 'ON' : 'BYPASS'}
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            1.2 Hz lush LFO pitch-modulated shimmer ideal for clean guitar &amp; kalimba.
          </p>
        </div>

        {/* Pedal 3: BPM Delay */}
        <div className="glass rounded-2xl p-4 space-y-3 border border-emerald-500/30">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-300">
              Sync Delay ({bpm} BPM)
            </span>
            <button
              onClick={() => setDelayOn(v => !v)}
              className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                delayOn ? 'border-emerald-400 bg-emerald-500/20 text-emerald-200' : 'border-slate-700 text-slate-500'
              }`}
            >
              {delayOn ? 'ON' : 'BYPASS'}
            </button>
          </div>
          <label className="block text-xs text-slate-300 space-y-1">
            <span>Mix: {Math.round(delayMix * 100)}%</span>
            <input
              type="range"
              min={0}
              max={0.8}
              step={0.02}
              value={delayMix}
              onChange={e => setDelayMix(Number(e.target.value))}
              className="w-full accent-emerald-400"
            />
          </label>
        </div>

        {/* Pedal 4: Convolution Reverb / Cabinet IR Loader */}
        <div className="glass rounded-2xl p-4 space-y-3 border border-fuchsia-500/30">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-fuchsia-300">
              Convolution IR
            </span>
            <button
              onClick={() => setReverbOn(v => !v)}
              className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                reverbOn ? 'border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-200' : 'border-slate-700 text-slate-500'
              }`}
            >
              {reverbOn ? 'ON' : 'BYPASS'}
            </button>
          </div>
          <div className="flex gap-1">
            {(['room', 'hall', 'spring'] as ReverbPreset[]).map(p => (
              <button
                key={p}
                onClick={() => {
                  customIrBufferRef.current = null;
                  setCustomIrName(null);
                  setReverbPreset(p);
                }}
                className={`flex-1 py-1 rounded-lg border text-[10px] uppercase font-semibold cursor-pointer ${
                  !customIrName && reverbPreset === p ? 'pill-active' : 'border-slate-700 text-slate-400'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
          <label className="block text-xs text-slate-300 space-y-1">
            <span>Wet: {Math.round(reverbMix * 100)}%</span>
            <input
              type="range"
              min={0}
              max={0.9}
              step={0.02}
              value={reverbMix}
              onChange={e => setReverbMix(Number(e.target.value))}
              className="w-full accent-fuchsia-400"
            />
          </label>
          <input ref={irFileRef} type="file" accept="audio/wav,.wav" onChange={handleLoadCustomIr} className="hidden" />
          <button
            onClick={() => irFileRef.current?.click()}
            className="w-full py-1.5 rounded-lg border border-fuchsia-500/40 bg-fuchsia-500/10 text-[11px] text-fuchsia-200 flex items-center justify-center gap-1 cursor-pointer"
          >
            <Upload className="w-3 h-3" />
            {customIrName ? `IR: ${customIrName}` : 'Load Custom .WAV IR'}
          </button>
        </div>
      </div>

      {/* 3D Binaural HRTF Rehearsal Room */}
      <div className="glass rounded-2xl p-5 grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
        <div className="space-y-2">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Headphones className="w-4 h-4 text-cyan-400" />
            3D Binaural HRTF Soundstage (Headphones)
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Click anywhere on the 2D room radar to position your live instrument around your head using Web Audio&apos;s HRTF spatializer.
          </p>
          <div className="text-xs font-mono text-cyan-300">
            Pan X: {(posX * 100).toFixed(0)}% &nbsp;|&nbsp; Depth Z: {(posZ * 100).toFixed(0)}%
          </div>
          <button
            onClick={() => {
              setPosX(0);
              setPosZ(-0.4);
            }}
            className="px-3 py-1 rounded-lg border border-slate-700 text-xs text-slate-300 hover:border-cyan-400 cursor-pointer"
          >
            Center Stage
          </button>
        </div>

        <div
          onClick={e => {
            const rect = e.currentTarget.getBoundingClientRect();
            const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
            const nz = ((e.clientY - rect.top) / rect.height) * 2 - 1;
            setPosX(Math.max(-1, Math.min(1, nx)));
            setPosZ(Math.max(-1, Math.min(1, nz)));
          }}
          className="relative h-48 rounded-2xl bg-[#060a14] border border-cyan-500/35 cursor-crosshair overflow-hidden"
        >
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-36 h-36 rounded-full border border-cyan-500/20" />
            <div className="absolute w-16 h-16 rounded-full border border-cyan-500/25" />
            <span className="text-[10px] font-mono text-slate-500">LISTENER</span>
          </div>
          <div
            className="absolute w-5 h-5 -ml-2.5 -mt-2.5 rounded-full bg-cyan-400 shadow-[0_0_16px_#00f0ff] border-2 border-white pointer-events-none transition-all duration-75"
            style={{
              left: `${((posX + 1) / 2) * 100}%`,
              top: `${((posZ + 1) / 2) * 100}%`,
            }}
          />
        </div>
      </div>
    </div>
  );
};

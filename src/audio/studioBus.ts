import { getAudioContext } from './context';

export type MixerChannelId = 'synth' | 'drums' | 'metronome' | 'drone' | 'looper' | 'other';

export interface ChannelMix {
  volume: number;
  pan: number;
  mute: boolean;
}

export interface FxRackState {
  reverb: number;
  delay: number;
  chorus: number;
  delayTime: number;
}

export interface StudioMixerState {
  master: number;
  channels: Record<MixerChannelId, ChannelMix>;
  fx: FxRackState;
}

export const MIXER_CHANNELS: { id: MixerChannelId; label: string }[] = [
  { id: 'synth', label: 'Synth & Chords' },
  { id: 'drums', label: 'Drums' },
  { id: 'metronome', label: 'Metronome' },
  { id: 'drone', label: 'Drone' },
  { id: 'looper', label: 'Looper' },
  { id: 'other', label: 'Other Tools' },
];

const MIXER_KEY = 'sonic-os-studio-mixer-v1';

const DEFAULT_CHANNEL: ChannelMix = { volume: 0.9, pan: 0, mute: false };

export const DEFAULT_MIXER_STATE: StudioMixerState = {
  master: 0.9,
  channels: {
    synth: { ...DEFAULT_CHANNEL },
    drums: { ...DEFAULT_CHANNEL },
    metronome: { volume: 0.8, pan: 0, mute: false },
    drone: { volume: 0.75, pan: 0, mute: false },
    looper: { ...DEFAULT_CHANNEL },
    other: { ...DEFAULT_CHANNEL },
  },
  fx: { reverb: 0.18, delay: 0.08, chorus: 0.06, delayTime: 0.28 },
};

interface ChannelNodes {
  input: GainNode;
  panner: StereoPannerNode;
  gain: GainNode;
}

interface BusGraph {
  ctx: AudioContext;
  channels: Record<MixerChannelId, ChannelNodes>;
  dry: GainNode;
  reverbSend: GainNode;
  delaySend: GainNode;
  chorusSend: GainNode;
  delay: DelayNode;
  delayFb: GainNode;
  chorusDelay: DelayNode;
  chorusLfo: OscillatorNode;
  chorusDepth: GainNode;
  convolver: ConvolverNode;
  master: GainNode;
  limiter: DynamicsCompressorNode;
  analyser: AnalyserNode;
  recordDest: MediaStreamAudioDestinationNode;
}

let graph: BusGraph | null = null;
let mixerState: StudioMixerState = loadMixerState();
const listeners = new Set<(state: StudioMixerState) => void>();

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function loadMixerState(): StudioMixerState {
  try {
    const raw = localStorage.getItem(MIXER_KEY);
    if (!raw) return structuredClone(DEFAULT_MIXER_STATE);
    const parsed = JSON.parse(raw) as Partial<StudioMixerState>;
    return {
      master: clamp(parsed.master ?? DEFAULT_MIXER_STATE.master, 0, 1),
      channels: {
        ...DEFAULT_MIXER_STATE.channels,
        ...(parsed.channels ?? {}),
      },
      fx: { ...DEFAULT_MIXER_STATE.fx, ...(parsed.fx ?? {}) },
    };
  } catch {
    return structuredClone(DEFAULT_MIXER_STATE);
  }
}

export function getMixerState(): StudioMixerState {
  return mixerState;
}

export function subscribeMixer(listener: (state: StudioMixerState) => void): () => void {
  listeners.add(listener);
  listener(mixerState);
  return () => listeners.delete(listener);
}

function persistMixer(): void {
  try {
    localStorage.setItem(MIXER_KEY, JSON.stringify(mixerState));
  } catch {
    // ignore quota
  }
  listeners.forEach(fn => fn(mixerState));
}

function makeImpulse(ctx: AudioContext): AudioBuffer {
  const seconds = 1.7;
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  // 1-pole lowpass (~3.5 kHz) warms the reverb tail instead of fizzy white noise
  const lpAlpha = 1 - Math.exp((-2 * Math.PI * 3500) / ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const sample = (Math.random() * 2 - 1) * Math.pow(1 - i / length, 2.6);
      lp += lpAlpha * (sample - lp);
      data[i] = lp;
    }
  }
  return buffer;
}

function applyGraphState(g: BusGraph): void {
  const now = g.ctx.currentTime;
  g.master.gain.setTargetAtTime(mixerState.master, now, 0.03);
  (Object.keys(g.channels) as MixerChannelId[]).forEach(id => {
    const mix = mixerState.channels[id] ?? DEFAULT_CHANNEL;
    const nodes = g.channels[id];
    nodes.gain.gain.setTargetAtTime(mix.mute ? 0 : mix.volume, now, 0.03);
    nodes.panner.pan.setTargetAtTime(clamp(mix.pan, -1, 1), now, 0.03);
  });
  g.reverbSend.gain.setTargetAtTime(mixerState.fx.reverb, now, 0.04);
  g.delaySend.gain.setTargetAtTime(mixerState.fx.delay, now, 0.04);
  g.chorusSend.gain.setTargetAtTime(mixerState.fx.chorus, now, 0.04);
  g.delay.delayTime.setTargetAtTime(clamp(mixerState.fx.delayTime, 0.05, 0.9), now, 0.04);
}

function buildGraph(ctx: AudioContext): BusGraph {
  const channels = {} as Record<MixerChannelId, ChannelNodes>;
  const dry = ctx.createGain();
  dry.gain.value = 1;
  const reverbSend = ctx.createGain();
  const delaySend = ctx.createGain();
  const chorusSend = ctx.createGain();
  const delay = ctx.createDelay(1);
  const delayFb = ctx.createGain();
  delayFb.gain.value = 0.32;
  const chorusDelay = ctx.createDelay(0.05);
  chorusDelay.delayTime.value = 0.018;
  const chorusLfo = ctx.createOscillator();
  const chorusDepth = ctx.createGain();
  chorusLfo.frequency.value = 0.8;
  chorusDepth.gain.value = 0.004;
  chorusLfo.connect(chorusDepth).connect(chorusDelay.delayTime);
  chorusLfo.start();
  const convolver = ctx.createConvolver();
  convolver.buffer = makeImpulse(ctx);
  const master = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -8;
  limiter.knee.value = 12;
  limiter.ratio.value = 8;
  limiter.attack.value = 0.003;
  limiter.release.value = 0.15;
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 128;
  analyser.smoothingTimeConstant = 0.78;
  const recordDest = ctx.createMediaStreamDestination();

  MIXER_CHANNELS.forEach(({ id }) => {
    const input = ctx.createGain();
    const panner = ctx.createStereoPanner();
    const gain = ctx.createGain();
    input.connect(panner).connect(gain);
    gain.connect(dry);
    // Keep metronome clicks completely dry; route melodic/ambient channels to global FX sends
    if (id !== 'metronome') {
      gain.connect(reverbSend);
      if (id !== 'drums') {
        gain.connect(delaySend);
        gain.connect(chorusSend);
      }
    }
    channels[id] = { input, panner, gain };
  });

  // Initialize gains & delay time synchronously BEFORE connecting to ctx.destination
  // (prevents first-note 100% FX blast, muted channel bleed, and 0->0.28s delay pitch warble!)
  const now = ctx.currentTime;
  MIXER_CHANNELS.forEach(({ id }) => {
    const mix = mixerState.channels[id] ?? DEFAULT_CHANNEL;
    channels[id].gain.gain.setValueAtTime(mix.mute ? 0 : mix.volume, now);
    channels[id].panner.pan.setValueAtTime(clamp(mix.pan, -1, 1), now);
  });
  master.gain.setValueAtTime(mixerState.master, now);
  reverbSend.gain.setValueAtTime(mixerState.fx.reverb, now);
  delaySend.gain.setValueAtTime(mixerState.fx.delay, now);
  chorusSend.gain.setValueAtTime(mixerState.fx.chorus, now);
  delay.delayTime.setValueAtTime(clamp(mixerState.fx.delayTime, 0.05, 0.9), now);

  delaySend.connect(delay);
  delay.connect(delayFb).connect(delay);
  delay.connect(master);
  chorusSend.connect(chorusDelay).connect(master);
  reverbSend.connect(convolver).connect(master);
  dry.connect(master);
  master.connect(limiter);
  limiter.connect(ctx.destination);
  limiter.connect(analyser);
  limiter.connect(recordDest);

  const built: BusGraph = {
    ctx,
    channels,
    dry,
    reverbSend,
    delaySend,
    chorusSend,
    delay,
    delayFb,
    chorusDelay,
    chorusLfo,
    chorusDepth,
    convolver,
    master,
    limiter,
    analyser,
    recordDest,
  };
  return built;
}

function ensureGraph(ctx: AudioContext): BusGraph {
  if (graph && graph.ctx === ctx) return graph;
  if (graph) {
    try {
      graph.chorusLfo.stop();
      graph.limiter.disconnect();
    } catch {
      // ignore teardown errors on stale context
    }
  }
  graph = buildGraph(ctx);
  return graph;
}

export function getChannelInput(channel: MixerChannelId, ctx = getAudioContext()): AudioNode {
  return ensureGraph(ctx).channels[channel].input;
}

export function getMasterRecordStream(): MediaStream {
  return ensureGraph(getAudioContext()).recordDest.stream;
}

export function getMasterAnalyser(): AnalyserNode {
  return ensureGraph(getAudioContext()).analyser;
}

export function setMixerState(next: StudioMixerState): void {
  mixerState = next;
  persistMixer();
  if (graph) applyGraphState(graph);
}

export function setChannelMix(id: MixerChannelId, patch: Partial<ChannelMix>): void {
  mixerState = {
    ...mixerState,
    channels: {
      ...mixerState.channels,
      [id]: { ...mixerState.channels[id], ...patch },
    },
  };
  persistMixer();
  if (graph) applyGraphState(graph);
}

export function setMasterMix(master: number): void {
  mixerState = { ...mixerState, master: clamp(master, 0, 1) };
  persistMixer();
  if (graph) applyGraphState(graph);
}

export function setFxRack(patch: Partial<FxRackState>): void {
  mixerState = { ...mixerState, fx: { ...mixerState.fx, ...patch } };
  persistMixer();
  if (graph) applyGraphState(graph);
}

import { getAudioContext } from './context';
import { getChannelInput } from './studioBus';

export type Subdivision = 1 | 2 | 3; // Quarter, Eighth, Triplet
export type BeatAccent = 'accent' | 'normal' | 'ghost' | 'mute';
export type MetroSoundPack = 'click' | 'woodblock' | 'rimshot' | 'hihat';
export type PolyrhythmMode = 'none' | '3:2' | '4:3' | '5:4';

export interface MetronomeConfig {
  bpm?: number;
  beatsPerBar?: number;
  subdivision?: Subdivision;
  beatAccents?: BeatAccent[];
  soundPack?: MetroSoundPack;
  polyrhythm?: PolyrhythmMode;
  speedTrainer?: { enabled: boolean; stepBpm: number; everyBars: number; maxBpm: number };
  gapClick?: { enabled: boolean; playBars: number; muteBars: number };
}

export class MetronomeEngine {
  private timerId: number | null = null;
  private nextNoteTime = 0;
  private nextPolyTime = 0;
  private currentStep = 0;
  private barCount = 0;
  private gateGain: GainNode | null = null;
  private cachedHihatBuf: AudioBuffer | null = null;
  private uiTimers = new Set<number>();
  private bpm = 120;
  private beatsPerBar = 4;
  private subdivision: Subdivision = 1;
  private beatAccents: BeatAccent[] = ['accent', 'normal', 'normal', 'normal'];
  private soundPack: MetroSoundPack = 'click';
  private polyrhythm: PolyrhythmMode = 'none';
  private speedTrainer = { enabled: false, stepBpm: 4, everyBars: 4, maxBpm: 200 };
  private gapClick = { enabled: false, playBars: 3, muteBars: 1 };
  private running = false;
  private onBeatCb?: (beatIndex: number, isAccent: boolean, isMutedBar: boolean, barNumber: number) => void;
  private onBpmChangeCb?: (newBpm: number) => void;

  configure(opts: MetronomeConfig) {
    if (opts.bpm !== undefined) this.bpm = Math.max(30, Math.min(240, opts.bpm));
    if (opts.beatsPerBar !== undefined) this.beatsPerBar = opts.beatsPerBar;
    if (opts.subdivision !== undefined) this.subdivision = opts.subdivision;
    if (opts.beatAccents !== undefined) this.beatAccents = opts.beatAccents;
    if (opts.soundPack !== undefined) this.soundPack = opts.soundPack;
    if (opts.polyrhythm !== undefined) {
      const wasOff = this.polyrhythm === 'none';
      this.polyrhythm = opts.polyrhythm;
      if (wasOff && this.polyrhythm !== 'none' && this.running) {
        this.nextPolyTime = this.nextNoteTime;
      }
    }
    if (opts.speedTrainer !== undefined) this.speedTrainer = opts.speedTrainer;
    if (opts.gapClick !== undefined) this.gapClick = opts.gapClick;
    const totalSteps = Math.max(1, this.beatsPerBar * this.subdivision);
    this.currentStep = this.currentStep % totalSteps;
  }

  start(
    onBeat: (beatIndex: number, isAccent: boolean, isMutedBar: boolean, barNumber: number) => void,
    onBpmChange?: (newBpm: number) => void
  ) {
    this.onBeatCb = onBeat;
    this.onBpmChangeCb = onBpmChange;
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    this.running = true;
    this.currentStep = 0;
    this.barCount = 0;
    this.nextNoteTime = ctx.currentTime + 0.04;
    this.nextPolyTime = this.nextNoteTime;

    try {
      this.gateGain?.disconnect();
    } catch {
      // ignore
    }
    const gate = ctx.createGain();
    gate.gain.setValueAtTime(1, ctx.currentTime);
    gate.connect(getChannelInput('metronome', ctx));
    this.gateGain = gate;

    if (this.timerId !== null) window.clearInterval(this.timerId);
    this.timerId = window.setInterval(() => this.scheduler(), 25);
  }

  stop() {
    this.running = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.uiTimers.forEach(id => window.clearTimeout(id));
    this.uiTimers.clear();
    if (this.gateGain) {
      const gate = this.gateGain;
      this.gateGain = null;
      try {
        const ctx = getAudioContext();
        const now = ctx.currentTime;
        gate.gain.cancelScheduledValues(now);
        gate.gain.setValueAtTime(gate.gain.value, now);
        gate.gain.linearRampToValueAtTime(0, now + 0.012);
        window.setTimeout(() => {
          try {
            gate.disconnect();
          } catch {
            // ignore
          }
        }, 25);
      } catch {
        // ignore
      }
    }
  }

  private scheduler() {
    if (!this.running) return;
    const ctx = getAudioContext();
    const lookaheadSec = 0.1;
    // Prevent machine-gun burst of clicks after tab backgrounding/throttling
    if (this.nextNoteTime < ctx.currentTime - 0.15) {
      this.nextNoteTime = ctx.currentTime + 0.03;
      this.nextPolyTime = this.nextNoteTime;
    }
    // Exact polyrhythm phase clock (3:2 = 3 over 2 beats, 4:3 = 4 over 3 beats, 5:4 = 5 over 4 beats)
    if (this.polyrhythm !== 'none') {
      const [num, denom] = this.polyrhythm === '3:2' ? [3, 2] : this.polyrhythm === '4:3' ? [4, 3] : [5, 4];
      const polyInterval = ((60 / this.bpm) * denom) / num;
      if (this.nextPolyTime < ctx.currentTime - 0.15) {
        this.nextPolyTime = this.nextNoteTime;
      }
      const isMutedNow =
        this.gapClick.enabled &&
        this.gapClick.playBars + this.gapClick.muteBars > 0 &&
        this.barCount % (this.gapClick.playBars + this.gapClick.muteBars) >= this.gapClick.playBars;
      while (this.nextPolyTime < ctx.currentTime + lookaheadSec) {
        if (!isMutedNow) this.schedulePolyClick(this.nextPolyTime);
        this.nextPolyTime += polyInterval;
      }
    }

    while (this.nextNoteTime < ctx.currentTime + lookaheadSec) {
      const totalSteps = this.beatsPerBar * this.subdivision;
      const isBarStart = this.currentStep === 0;

      // Speed Trainer ramp at start of bar (guard against everyBars === 0 -> NaN)
      const everyBars = Math.max(1, this.speedTrainer.everyBars);
      if (
        isBarStart &&
        this.barCount > 0 &&
        this.speedTrainer.enabled &&
        this.barCount % everyBars === 0 &&
        this.bpm < this.speedTrainer.maxBpm
      ) {
        this.bpm = Math.min(this.speedTrainer.maxBpm, this.bpm + this.speedTrainer.stepBpm);
        this.onBpmChangeCb?.(this.bpm);
      }

      // Lock polyrhythm strictly to the downbeat whenever a new bar starts
      if (isBarStart && this.polyrhythm !== 'none') {
        this.nextPolyTime = this.nextNoteTime;
      }

      // Gap-click mute bar check
      let isMutedBar = false;
      if (this.gapClick.enabled) {
        const cycle = this.gapClick.playBars + this.gapClick.muteBars;
        isMutedBar = cycle > 0 && this.barCount % cycle >= this.gapClick.playBars;
      }

      this.scheduleClick(this.currentStep, this.nextNoteTime, isMutedBar, this.barCount);

      const secPerBeat = 60 / this.bpm;
      this.nextNoteTime += secPerBeat / this.subdivision;
      this.currentStep = (this.currentStep + 1) % totalSteps;
      if (this.currentStep === 0) this.barCount++;
    }
  }

  private schedulePolyClick(time: number) {
    const ctx = getAudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, time);
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(0.14, time + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);
    const dest = this.gateGain ?? getChannelInput('metronome', ctx);
    osc.connect(gain).connect(dest);
    osc.start(time);
    osc.stop(time + 0.05);
  }

  private scheduleClick(step: number, time: number, isMutedBar: boolean, barNum: number) {
    const ctx = getAudioContext();
    const isMainBeat = step % this.subdivision === 0;
    const beatIndex = Math.floor(step / this.subdivision);
    const accentType: BeatAccent =
      this.beatAccents[beatIndex] ?? (beatIndex === 0 ? 'accent' : 'normal');
    const isAccent = isMainBeat && accentType === 'accent';

    if (!isMutedBar && !(isMainBeat && accentType === 'mute')) {
      const vol = !isMainBeat
        ? 0.08
        : accentType === 'accent'
          ? 0.28
          : accentType === 'normal'
            ? 0.18
            : 0.07;

      if (this.soundPack === 'hihat') {
        if (!this.cachedHihatBuf || this.cachedHihatBuf.sampleRate !== ctx.sampleRate) {
          const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.045), ctx.sampleRate);
          const ch = buf.getChannelData(0);
          for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
          this.cachedHihatBuf = buf;
        }
        const src = ctx.createBufferSource();
        src.buffer = this.cachedHihatBuf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(isAccent ? 8200 : 6200, time);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(vol, time + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, time + 0.038);
        const dest = this.gateGain ?? getChannelInput('metronome', ctx);
        src.connect(hp).connect(g).connect(dest);
        src.start(time);
        src.stop(time + 0.042);
      } else {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        if (this.soundPack === 'woodblock') {
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(isAccent ? 1150 : isMainBeat ? 820 : 620, time);
          osc.frequency.exponentialRampToValueAtTime(isAccent ? 760 : 540, time + 0.04);
        } else if (this.soundPack === 'rimshot') {
          osc.type = 'square';
          osc.frequency.setValueAtTime(isAccent ? 980 : isMainBeat ? 690 : 500, time);
          osc.frequency.exponentialRampToValueAtTime(220, time + 0.03);
        } else {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(isAccent ? 1320 : isMainBeat ? 880 : 620, time);
        }
        gain.gain.setValueAtTime(0.0001, time);
        gain.gain.exponentialRampToValueAtTime(vol, time + 0.003);
        gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);
        const dest = this.gateGain ?? getChannelInput('metronome', ctx);
        osc.connect(gain).connect(dest);
        osc.start(time);
        osc.stop(time + 0.06);
      }
    }

    if (isMainBeat && this.onBeatCb) {
      const delayMs = Math.max(0, (time - ctx.currentTime) * 1000);
      const cb = this.onBeatCb;
      const id = window.setTimeout(() => {
        this.uiTimers.delete(id);
        if (this.running) cb(beatIndex, isAccent, isMutedBar, barNum);
      }, delayMs);
      this.uiTimers.add(id);
    }
  }
}

export const sharedMetronome = new MetronomeEngine();

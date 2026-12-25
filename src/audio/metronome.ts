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
  private currentStep = 0;
  private barCount = 0;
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
    if (opts.polyrhythm !== undefined) this.polyrhythm = opts.polyrhythm;
    if (opts.speedTrainer !== undefined) this.speedTrainer = opts.speedTrainer;
    if (opts.gapClick !== undefined) this.gapClick = opts.gapClick;
  }

  start(
    onBeat: (beatIndex: number, isAccent: boolean, isMutedBar: boolean, barNumber: number) => void,
    onBpmChange?: (newBpm: number) => void
  ) {
    this.onBeatCb = onBeat;
    this.onBpmChangeCb = onBpmChange;
    const ctx = getAudioContext();
    this.running = true;
    this.currentStep = 0;
    this.barCount = 0;
    this.nextNoteTime = ctx.currentTime + 0.03;
    if (this.timerId !== null) window.clearInterval(this.timerId);
    this.timerId = window.setInterval(() => this.scheduler(), 25);
  }

  stop() {
    this.running = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private scheduler() {
    if (!this.running) return;
    const ctx = getAudioContext();
    const lookaheadSec = 0.1;
    // Prevent machine-gun burst of clicks after tab backgrounding/throttling
    if (this.nextNoteTime < ctx.currentTime - 0.15) {
      this.nextNoteTime = ctx.currentTime + 0.03;
    }
    while (this.nextNoteTime < ctx.currentTime + lookaheadSec) {
      const totalSteps = this.beatsPerBar * this.subdivision;
      const isBarStart = this.currentStep === 0;

      // Speed Trainer ramp at start of bar
      if (
        isBarStart &&
        this.barCount > 0 &&
        this.speedTrainer.enabled &&
        this.barCount % this.speedTrainer.everyBars === 0 &&
        this.bpm < this.speedTrainer.maxBpm
      ) {
        this.bpm = Math.min(this.speedTrainer.maxBpm, this.bpm + this.speedTrainer.stepBpm);
        this.onBpmChangeCb?.(this.bpm);
      }

      // Gap-click mute bar check
      let isMutedBar = false;
      if (this.gapClick.enabled) {
        const cycle = this.gapClick.playBars + this.gapClick.muteBars;
        isMutedBar = cycle > 0 && this.barCount % cycle >= this.gapClick.playBars;
      }

      // Schedule polyrhythm cross-pulses at start of each bar
      if (isBarStart && this.polyrhythm !== 'none' && !isMutedBar) {
        const barDur = (60 / this.bpm) * this.beatsPerBar;
        const crossCount = this.polyrhythm === '3:2' ? 3 : this.polyrhythm === '4:3' ? 4 : 5;
        for (let p = 0; p < crossCount; p++) {
          this.schedulePolyClick(this.nextNoteTime + (barDur * p) / crossCount);
        }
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
    osc.connect(gain).connect(getChannelInput('metronome', ctx));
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
        // Short filtered noise hi-hat click
        const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.04), ctx.sampleRate);
        const ch = buf.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource();
        src.buffer = buf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.setValueAtTime(isAccent ? 8200 : 6200, time);
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, time);
        g.gain.exponentialRampToValueAtTime(0.0001, time + 0.038);
        src.connect(hp).connect(g).connect(getChannelInput('metronome', ctx));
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
        osc.connect(gain).connect(getChannelInput('metronome', ctx));
        osc.start(time);
        osc.stop(time + 0.06);
      }
    }

    if (isMainBeat && this.onBeatCb) {
      const delayMs = Math.max(0, (time - ctx.currentTime) * 1000);
      const cb = this.onBeatCb;
      window.setTimeout(() => {
        if (this.running) cb(beatIndex, isAccent, isMutedBar, barNum);
      }, delayMs);
    }
  }
}

export const sharedMetronome = new MetronomeEngine();

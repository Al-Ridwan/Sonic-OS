import { getAudioContext } from './context';

export type Subdivision = 1 | 2 | 3; // Quarter, Eighth, Triplet

export class MetronomeEngine {
  private timerId: number | null = null;
  private nextNoteTime = 0;
  private currentStep = 0;
  private bpm = 120;
  private beatsPerBar = 4;
  private subdivision: Subdivision = 1;
  private running = false;
  private onBeatCb?: (beatIndex: number, isAccent: boolean) => void;

  configure(opts: { bpm?: number; beatsPerBar?: number; subdivision?: Subdivision }) {
    if (opts.bpm !== undefined) this.bpm = Math.max(30, Math.min(240, opts.bpm));
    if (opts.beatsPerBar !== undefined) this.beatsPerBar = opts.beatsPerBar;
    if (opts.subdivision !== undefined) this.subdivision = opts.subdivision;
  }

  start(onBeat: (beatIndex: number, isAccent: boolean) => void) {
    this.onBeatCb = onBeat;
    const ctx = getAudioContext();
    this.running = true;
    this.currentStep = 0;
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
    while (this.nextNoteTime < ctx.currentTime + lookaheadSec) {
      this.scheduleClick(this.currentStep, this.nextNoteTime);
      const secPerBeat = 60 / this.bpm;
      this.nextNoteTime += secPerBeat / this.subdivision;
      const totalSteps = this.beatsPerBar * this.subdivision;
      this.currentStep = (this.currentStep + 1) % totalSteps;
    }
  }

  private scheduleClick(step: number, time: number) {
    const ctx = getAudioContext();
    const isMainBeat = step % this.subdivision === 0;
    const beatIndex = Math.floor(step / this.subdivision);
    const isAccent = step === 0;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isAccent ? 1320 : isMainBeat ? 880 : 620, time);

    const vol = isAccent ? 0.28 : isMainBeat ? 0.18 : 0.09;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.exponentialRampToValueAtTime(vol, time + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(time);
    osc.stop(time + 0.06);

    if (isMainBeat && this.onBeatCb) {
      const delayMs = Math.max(0, (time - ctx.currentTime) * 1000);
      const cb = this.onBeatCb;
      window.setTimeout(() => {
        if (this.running) cb(beatIndex, isAccent);
      }, delayMs);
    }
  }
}

export const sharedMetronome = new MetronomeEngine();

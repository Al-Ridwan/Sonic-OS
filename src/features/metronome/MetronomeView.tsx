import React, { useRef } from 'react';
import { Hand, Zap, VolumeX } from 'lucide-react';
import type { BeatAccent, MetroSoundPack, PolyrhythmMode, Subdivision } from '../../audio/metronome';
import { Button, Knob, Notice, Panel, Transport } from '../../components/ui';
import { useApp } from '../../context/AppContext';

const TIME_SIGNATURES = [
  { label: '2/4', beats: 2 },
  { label: '3/4', beats: 3 },
  { label: '4/4', beats: 4 },
  { label: '5/4', beats: 5 },
  { label: '6/8', beats: 6 },
];

const ACCENT_CYCLE: BeatAccent[] = ['accent', 'normal', 'ghost', 'mute'];

export const MetronomeView: React.FC = () => {
  const {
    bpm,
    setBpm,
    beatsPerBar,
    setBeatsPerBar,
    subdivision,
    setSubdivision,
    beatAccents,
    setBeatAccents,
    soundPack,
    setSoundPack,
    polyrhythm,
    setPolyrhythm,
    speedTrainer,
    setSpeedTrainer,
    gapClick,
    setGapClick,
    metroRunning,
    metroBeat,
    metroMutedBar,
    toggleMetronome,
  } = useApp();

  const tapsRef = useRef<number[]>([]);

  const handleTapTempo = () => {
    const now = performance.now();
    const recent = tapsRef.current.filter(t => now - t < 2500);
    recent.push(now);
    if (recent.length > 5) recent.shift();
    tapsRef.current = recent;

    if (recent.length >= 2) {
      let total = 0;
      for (let i = 1; i < recent.length; i++) total += recent[i] - recent[i - 1];
      const avgMs = total / (recent.length - 1);
      setBpm(Math.round(60000 / avgMs));
    }
  };

  const cycleBeatAccent = (idx: number) => {
    const cur = beatAccents[idx] ?? 'normal';
    const next = ACCENT_CYCLE[(ACCENT_CYCLE.indexOf(cur) + 1) % ACCENT_CYCLE.length];
    const copy = Array.from({ length: beatsPerBar }, (_, i) => beatAccents[i] ?? (i === 0 ? 'accent' : 'normal'));
    copy[idx] = next;
    setBeatAccents(copy);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-wide text-white">
          Metronome, Speed Trainer &amp; Polyrhythm Lab
        </h1>
        <p className="text-xs text-slate-400">
          Tap beat LEDs to customize accents/mutes &bull; keeps running in the background with a floating pop-up controller
        </p>
      </div>

      <Panel className="p-6 max-w-2xl mx-auto space-y-5 text-center">
        {/* Interactive Beat LEDs */}
        <div className="space-y-1.5">
          <div className="flex justify-center gap-3.5">
            {Array.from({ length: beatsPerBar }).map((_, b) => {
              const active = metroRunning && metroBeat === b;
              const acc = beatAccents[b] ?? (b === 0 ? 'accent' : 'normal');
              return (
                <button
                  key={b}
                  onClick={() => cycleBeatAccent(b)}
                  title={`Beat ${b + 1}: ${acc} (click to cycle)`}
                  className="flex flex-col items-center gap-1 cursor-pointer"
                >
                  <div
                    className={`w-7 h-7 rounded-full border transition-all duration-100 ${
                      metroMutedBar && active
                        ? 'bg-amber-400/40 border-amber-300 scale-105'
                        : active
                          ? acc === 'accent'
                            ? 'bg-fuchsia-400 border-fuchsia-200 shadow-[0_0_18px_#d078ff] scale-115'
                            : 'bg-emerald-400 border-emerald-200 shadow-[0_0_16px_#00ff9d] scale-110'
                          : acc === 'accent'
                            ? 'bg-fuchsia-950/60 border-fuchsia-500/50'
                            : acc === 'mute'
                              ? 'bg-slate-950 border-slate-800 opacity-40'
                              : 'bg-slate-900 border-slate-700'
                    }`}
                  />
                  <span className="text-[9px] font-mono uppercase text-slate-500">{acc}</span>
                </button>
              );
            })}
          </div>
          {metroMutedBar && (
            <Notice className="border-amber-400/40 bg-amber-500/10 text-amber-300 font-mono">
              GAP CLICK — MUTED BAR (HOLD THE GROOVE!)
            </Notice>
          )}
        </div>

        {/* BPM Display */}
        <div>
          <div className="text-7xl font-black font-mono neon-cyan tracking-tight">{bpm}</div>
          <div className="text-xs uppercase tracking-widest text-slate-400 mt-1">
            BPM &bull; {TIME_SIGNATURES.find(t => t.beats === beatsPerBar)?.label ?? `${beatsPerBar}/4`}
          </div>
        </div>

        <Knob
          value={bpm}
          min={30}
          max={240}
          onChange={setBpm}
          className="w-full"
          inputClassName="w-full accent-cyan-400 cursor-pointer"
        />

        {/* Quick Steppers & Tap Tempo */}
        <div className="flex flex-wrap justify-center gap-2">
          {[-10, -5, -1].map(d => (
            <Button key={d} onClick={() => setBpm(bpm + d)} className="px-3 py-2 font-mono">
              {d}
            </Button>
          ))}
          <Button
            variant="accent"
            onClick={handleTapTempo}
            className="px-4 py-2 border-fuchsia-400/50 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-fuchsia-200 font-bold"
          >
            <Hand className="w-3.5 h-3.5" /> TAP TEMPO
          </Button>
          {[1, 5, 10].map(d => (
            <Button key={d} onClick={() => setBpm(bpm + d)} className="px-3 py-2 font-mono">
              +{d}
            </Button>
          ))}
        </div>

        {/* Sound Pack, Time Signature, Subdivision, Polyrhythm */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-slate-800/80 text-left">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Time Signature</div>
            <div className="flex flex-wrap gap-1.5">
              {TIME_SIGNATURES.map(ts => (
                <Button
                  key={ts.label}
                  variant="pill"
                  active={beatsPerBar === ts.beats}
                  onClick={() => setBeatsPerBar(ts.beats)}
                  className="px-2.5 py-1.5 font-mono"
                >
                  {ts.label}
                </Button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Sound Pack</div>
            <div className="flex flex-wrap gap-1.5">
              {(['click', 'woodblock', 'rimshot', 'hihat'] as MetroSoundPack[]).map(sp => (
                <Button
                  key={sp}
                  variant="pill"
                  active={soundPack === sp}
                  onClick={() => setSoundPack(sp)}
                  className="px-2.5 py-1.5 capitalize"
                >
                  {sp}
                </Button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Subdivision</div>
            <div className="flex flex-wrap gap-1.5">
              {([
                { v: 1 as Subdivision, l: 'Quarter' },
                { v: 2 as Subdivision, l: 'Eighth' },
                { v: 3 as Subdivision, l: 'Triplet' },
              ]).map(sub => (
                <Button
                  key={sub.v}
                  variant="pill"
                  active={subdivision === sub.v}
                  onClick={() => setSubdivision(sub.v)}
                  className="px-2.5 py-1.5"
                >
                  {sub.l}
                </Button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1.5">Polyrhythm Cross-Pulse</div>
            <div className="flex flex-wrap gap-1.5">
              {(['none', '3:2', '4:3', '5:4'] as PolyrhythmMode[]).map(p => (
                <Button
                  key={p}
                  variant="pill"
                  active={polyrhythm === p}
                  onClick={() => setPolyrhythm(p)}
                  className="px-2.5 py-1.5 font-mono"
                >
                  {p === 'none' ? 'Off' : p}
                </Button>
              ))}
            </div>
          </div>
        </div>

        {/* Speed Trainer & Gap-Click Controls */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
          <Panel subtle className="p-3 space-y-2">
            <label className="flex items-center justify-between text-xs font-semibold text-cyan-200 cursor-pointer">
              <span className="flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-cyan-400" /> Speed Trainer
              </span>
              <input
                type="checkbox"
                checked={speedTrainer.enabled}
                onChange={e => setSpeedTrainer({ ...speedTrainer, enabled: e.target.checked })}
                className="accent-cyan-400"
              />
            </label>
            <div className="text-[11px] text-slate-400 font-mono">
              +{speedTrainer.stepBpm} BPM every {speedTrainer.everyBars} bars (max {speedTrainer.maxBpm})
            </div>
          </Panel>

          <Panel subtle className="p-3 space-y-2">
            <label className="flex items-center justify-between text-xs font-semibold text-fuchsia-200 cursor-pointer">
              <span className="flex items-center gap-1.5">
                <VolumeX className="w-3.5 h-3.5 text-fuchsia-400" /> Gap-Click Trainer
              </span>
              <input
                type="checkbox"
                checked={gapClick.enabled}
                onChange={e => setGapClick({ ...gapClick, enabled: e.target.checked })}
                className="accent-fuchsia-400"
              />
            </label>
            <div className="text-[11px] text-slate-400 font-mono">
              Play {gapClick.playBars} bars, mute {gapClick.muteBars} bar (internal clock drill)
            </div>
          </Panel>
        </div>

        <Transport
          playing={metroRunning}
          onToggle={toggleMetronome}
          playLabel="START METRONOME"
          stopLabel="STOP METRONOME"
          filledIcons
          stopVariant="danger"
          className="w-full py-3.5 text-sm font-bold tracking-wider justify-center"
        />
      </Panel>
    </div>
  );
};

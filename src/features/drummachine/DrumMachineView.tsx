import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Square,
  Trash2,
  BookmarkPlus,
  Volume2,
  VolumeX,
  Grid3X3,
  Disc3,
} from 'lucide-react';
import { getAudioContext } from '../../audio/context';
import {
  createEmptyGrid,
  DRUM_KITS,
  DRUM_PADS,
  DRUM_PRESETS,
  triggerDrumPad,
  type DrumGrid,
  type DrumKitId,
  type DrumPadId,
  type DrumPreset,
} from '../../audio/drumMachine';
import { AcousticDrumKitSVG } from '../../components/AcousticDrumKitSVG';
import { useStudio } from '../../context/AppContext';

const CUSTOM_BEATS_KEY = 'sonic-os-custom-beats-v1';

export const DrumMachineView: React.FC = () => {
  const { bpm, setBpm } = useStudio();

  const [viewMode, setViewMode] = useState<'pads' | 'acoustic'>('pads');
  const [kit, setKit] = useState<DrumKitId>(DRUM_PRESETS[0].kit);
  const [grid, setGrid] = useState<DrumGrid>(() =>
    JSON.parse(JSON.stringify(DRUM_PRESETS[0].grid)) as DrumGrid
  );
  const [swing, setSwing] = useState<number>(DRUM_PRESETS[0].swing);
  const [playing, setPlaying] = useState(false);
  const [currentStep, setCurrentStep] = useState<number>(-1);
  const [activePads, setActivePads] = useState<Set<DrumPadId>>(() => new Set());
  const [mutedPads, setMutedPads] = useState<Set<DrumPadId>>(() => new Set());
  const [padVols, setPadVols] = useState<Record<DrumPadId, number>>({
    kick: 0.95,
    snare: 0.85,
    clap: 0.8,
    closedHat: 0.72,
    openHat: 0.75,
    tom: 0.85,
    rim: 0.75,
    crash: 0.75,
  });

  const [beatName, setBeatName] = useState('My Custom Beat');
  const [savedBeats, setSavedBeats] = useState<DrumPreset[]>(() => {
    try {
      const raw = localStorage.getItem(CUSTOM_BEATS_KEY);
      return raw ? (JSON.parse(raw) as DrumPreset[]) : [];
    } catch {
      return [];
    }
  });
  const [notice, setNotice] = useState<string | null>(null);

  // Refs so live sequencer always reads latest state with zero restart glitches
  const stateRef = useRef({ grid, kit, bpm, swing, mutedPads, padVols });
  stateRef.current = { grid, kit, bpm, swing, mutedPads, padVols };
  const timerRef = useRef<number | null>(null);
  const stepRef = useRef<number>(0);

  const flashPad = (pad: DrumPadId) => {
    setActivePads(prev => {
      const next = new Set(prev);
      next.add(pad);
      return next;
    });
    window.setTimeout(() => {
      setActivePads(prev => {
        const next = new Set(prev);
        next.delete(pad);
        return next;
      });
    }, 150);
  };

  const handlePadHit = (pad: DrumPadId) => {
    getAudioContext().resume().catch(() => {});
    triggerDrumPad(pad, stateRef.current.kit, stateRef.current.padVols[pad], true);
    flashPad(pad);
  };

  const stopSequencer = () => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setPlaying(false);
    setCurrentStep(-1);
  };

  const scheduleNextStep = () => {
    const { grid: g, kit: k, bpm: curBpm, swing: curSwing, mutedPads: muted, padVols: vols } =
      stateRef.current;
    const step = stepRef.current;
    setCurrentStep(step);

    const ctx = getAudioContext();
    const now = ctx.currentTime + 0.01;
    DRUM_PADS.forEach(p => {
      if (muted.has(p.id)) return;
      const val = g[p.id][step];
      if (val > 0) {
        triggerDrumPad(p.id, k, vols[p.id], val === 2, now);
        flashPad(p.id);
      }
    });

    const base16Ms = (60 / Math.max(40, curBpm)) * 250;
    const swingFactor = (curSwing / 100) * 0.45;
    const delayMs = step % 2 === 0 ? base16Ms * (1 + swingFactor) : base16Ms * (1 - swingFactor);

    stepRef.current = (step + 1) % 16;
    timerRef.current = window.setTimeout(scheduleNextStep, Math.max(45, Math.round(delayMs)));
  };

  const togglePlay = () => {
    if (playing) {
      stopSequencer();
      return;
    }
    getAudioContext().resume().catch(() => {});
    stepRef.current = 0;
    setPlaying(true);
    scheduleNextStep();
  };

  useEffect(() => () => stopSequencer(), []);

  // Laptop keys 1–8 trigger the 8 pads/drums
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const idx = Number(e.key) - 1;
      if (idx >= 0 && idx < DRUM_PADS.length) {
        e.preventDefault();
        handlePadHit(DRUM_PADS[idx].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const toggleCell = (pad: DrumPadId, stepIdx: number) => {
    setGrid(prev => ({
      ...prev,
      [pad]: prev[pad].map((v, i) => (i === stepIdx ? (v + 1) % 3 : v)),
    }));
  };

  const loadPreset = (preset: DrumPreset) => {
    setKit(preset.kit);
    setBpm(preset.bpm);
    setSwing(preset.swing);
    setGrid(JSON.parse(JSON.stringify(preset.grid)) as DrumGrid);
    setBeatName(preset.name);
    setNotice(null);
  };

  const saveCustomBeat = () => {
    const entry: DrumPreset = {
      id: `beat-${Date.now()}`,
      name: beatName.trim() || `Custom Beat ${savedBeats.length + 1}`,
      kit,
      bpm,
      swing,
      grid: JSON.parse(JSON.stringify(grid)) as DrumGrid,
    };
    const next = [entry, ...savedBeats];
    setSavedBeats(next);
    try {
      localStorage.setItem(CUSTOM_BEATS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    setNotice(`Saved "${entry.name}" offline!`);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white flex items-center gap-2">
            <Disc3 className="w-5 h-5 text-cyan-400" />
            Drum Machine, MPC Beat Pads &amp; Acoustic Drum Kit
          </h1>
          <p className="text-xs text-slate-400">
            Play live with Digital MPC Pads or the Visual Acoustic Drum Kit (keys 1–8), build 16-step grooves, and loop in the background across tabs
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Dual View Switcher: Digital Pads vs Acoustic Drums */}
          <div className="glass-subtle rounded-xl p-1 flex gap-1">
            <button
              onClick={() => setViewMode('pads')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'pads' ? 'pill-active border' : 'text-slate-400'
              }`}
            >
              <Grid3X3 className="w-3.5 h-3.5" />
              Digital Beat Pads
            </button>
            <button
              onClick={() => {
                setViewMode('acoustic');
                setKit('acoustic');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'acoustic' ? 'pill-active border' : 'text-slate-400'
              }`}
            >
              <Disc3 className="w-3.5 h-3.5" />
              Acoustic Drum Kit
            </button>
          </div>

          <button
            onClick={togglePlay}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer border ${
              playing
                ? 'border-rose-400 bg-rose-500/20 text-rose-200'
                : 'btn-neon'
            }`}
          >
            {playing ? <Square className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
            {playing ? 'Stop Beat' : 'Play Beat'}
          </button>
        </div>
      </div>

      {/* Kit, Preset & Swing Controls */}
      <div className="glass rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={kit}
            onChange={e => setKit(e.target.value as DrumKitId)}
            className="bg-[#060a14] border border-cyan-500/35 rounded-xl px-3 py-1.5 text-xs text-cyan-200 outline-none"
          >
            {DRUM_KITS.map(k => (
              <option key={k.id} value={k.id}>
                Kit: {k.label}
              </option>
            ))}
          </select>

          <select
            onChange={e => {
              const found = [...savedBeats, ...DRUM_PRESETS].find(p => p.id === e.target.value);
              if (found) loadPreset(found);
            }}
            defaultValue={DRUM_PRESETS[0].id}
            className="bg-[#060a14] border border-fuchsia-500/35 rounded-xl px-3 py-1.5 text-xs text-fuchsia-200 outline-none"
          >
            {savedBeats.length > 0 && (
              <optgroup label="My Saved Beats">
                {savedBeats.map(b => (
                  <option key={b.id} value={b.id}>
                    ★ {b.name} ({b.bpm} BPM)
                  </option>
                ))}
              </optgroup>
            )}
            <optgroup label="10 Built-In Grooves">
              {DRUM_PRESETS.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.bpm} BPM)
                </option>
              ))}
            </optgroup>
          </select>

          <label className="text-xs text-slate-300 flex items-center gap-2 ml-1">
            <span className="font-mono">Swing: {swing}%</span>
            <input
              type="range"
              min={0}
              max={65}
              value={swing}
              onChange={e => setSwing(Number(e.target.value))}
              className="w-24"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={beatName}
            onChange={e => setBeatName(e.target.value)}
            placeholder="Beat name..."
            className="w-36 rounded-xl bg-[#060a14] border border-slate-700 px-2.5 py-1.5 text-xs text-white outline-none"
          />
          <button
            onClick={saveCustomBeat}
            className="px-3 py-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-xs font-semibold text-emerald-200 flex items-center gap-1 cursor-pointer"
          >
            <BookmarkPlus className="w-3.5 h-3.5" /> Save Beat
          </button>
          <button
            onClick={() => setGrid(createEmptyGrid())}
            className="px-2.5 py-1.5 rounded-xl border border-slate-700 hover:border-rose-400 text-xs text-slate-300 flex items-center gap-1 cursor-pointer"
            title="Clear all steps"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {/* LIVE PLAYABLE SURFACE: DIGITAL MPC PADS OR VISUAL ACOUSTIC DRUM KIT */}
      <div className="glass rounded-2xl p-4">
        {viewMode === 'pads' ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {DRUM_PADS.map(pad => {
              const lit = activePads.has(pad.id);
              return (
                <button
                  key={pad.id}
                  onMouseDown={() => handlePadHit(pad.id)}
                  className="rounded-2xl p-5 border-2 text-left transition-all cursor-pointer relative overflow-hidden"
                  style={{
                    borderColor: lit ? pad.color : `${pad.color}55`,
                    backgroundColor: lit ? `${pad.color}33` : 'rgba(6, 10, 20, 0.85)',
                    boxShadow: lit ? `0 0 24px ${pad.color}88` : 'inset 0 1px 0 rgba(255,255,255,0.08)',
                    transform: lit ? 'scale(0.97)' : undefined,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-black tracking-wider text-white">{pad.short}</span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/50 text-slate-300">
                      Key {pad.keyHint}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 mt-2">{pad.label}</div>
                </button>
              );
            })}
          </div>
        ) : (
          <AcousticDrumKitSVG activePads={activePads} onHit={handlePadHit} />
        )}
      </div>

      {/* 16-STEP SEQUENCER GRID */}
      <div className="glass rounded-2xl p-4 space-y-2 overflow-x-auto">
        <div className="flex items-center justify-between text-xs mb-1">
          <span className="font-bold uppercase tracking-wider text-cyan-300">
            16-Step Sequencer Grid ({bpm} BPM)
          </span>
          <span className="text-[11px] text-slate-400">
            Click step: Off → Hit → Bright Accent
          </span>
        </div>

        <div className="min-w-[680px] space-y-1.5">
          {DRUM_PADS.map(pad => {
            const muted = mutedPads.has(pad.id);
            return (
              <div key={pad.id} className="flex items-center gap-2">
                <button
                  onClick={() => handlePadHit(pad.id)}
                  className="w-16 text-left text-[11px] font-bold font-mono text-white hover:text-cyan-300 shrink-0 cursor-pointer"
                >
                  {pad.short}
                </button>
                <button
                  onClick={() =>
                    setMutedPads(prev => {
                      const next = new Set(prev);
                      if (next.has(pad.id)) next.delete(pad.id);
                      else next.add(pad.id);
                      return next;
                    })
                  }
                  className={`p-1 rounded border shrink-0 cursor-pointer ${
                    muted
                      ? 'border-amber-400/50 text-amber-300'
                      : 'border-slate-800 text-slate-400 hover:text-white'
                  }`}
                  title={muted ? 'Unmute' : 'Mute'}
                >
                  {muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                </button>
                <input
                  type="range"
                  min={0.1}
                  max={1}
                  step={0.05}
                  value={padVols[pad.id]}
                  onChange={e =>
                    setPadVols(prev => ({ ...prev, [pad.id]: Number(e.target.value) }))
                  }
                  className="w-14 shrink-0"
                  title={`${pad.label} volume`}
                />

                <div className="grid grid-cols-16 gap-1 flex-1">
                  {grid[pad.id].map((val, stepIdx) => {
                    const isPlayhead = currentStep === stepIdx;
                    const isBeatStart = stepIdx % 4 === 0;
                    return (
                      <button
                        key={stepIdx}
                        onClick={() => toggleCell(pad.id, stepIdx)}
                        className={`h-7 rounded-md border transition cursor-pointer ${
                          isPlayhead ? 'ring-2 ring-white' : ''
                        }`}
                        style={{
                          borderColor:
                            val === 2
                              ? pad.color
                              : val === 1
                                ? `${pad.color}99`
                                : isBeatStart
                                  ? 'rgba(148,163,184,0.35)'
                                  : 'rgba(51,65,85,0.55)',
                          backgroundColor:
                            val === 2
                              ? pad.color
                              : val === 1
                                ? `${pad.color}55`
                                : isBeatStart
                                  ? 'rgba(30,41,59,0.55)'
                                  : 'rgba(9,14,27,0.75)',
                        }}
                        aria-label={`${pad.label} step ${stepIdx + 1}`}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

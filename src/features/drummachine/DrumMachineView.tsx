import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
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
import { Button, Knob, Notice, Panel, Select, Transport } from '../../components/ui';
import { useStudio } from '../../context/AppContext';
import { LIVE_DRUM_KEY } from '../../studio/currentMidi';
import { useSyncRefresh } from '../../sync/refresh';

const CUSTOM_BEATS_KEY = 'sonic-os-custom-beats-v1';

function loadSavedBeats(): DrumPreset[] {
  try {
    const raw = localStorage.getItem(CUSTOM_BEATS_KEY);
    return raw ? (JSON.parse(raw) as DrumPreset[]) : [];
  } catch {
    return [];
  }
}

export const DrumMachineView: React.FC = () => {
  const { bpm, setBpm, activeTab } = useStudio();

  const [viewMode, setViewMode] = useState<'pads' | 'acoustic'>('pads');
  const [kit, setKit] = useState<DrumKitId>(DRUM_PRESETS[0].kit);
  const [grid, setGrid] = useState<DrumGrid>(() => {
    try {
      const raw = localStorage.getItem(LIVE_DRUM_KEY);
      if (raw) return JSON.parse(raw) as DrumGrid;
    } catch {
      // fall through to the starter beat
    }
    return JSON.parse(JSON.stringify(DRUM_PRESETS[0].grid)) as DrumGrid;
  });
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
  const [savedBeats, setSavedBeats] = useState<DrumPreset[]>(() => loadSavedBeats());
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(LIVE_DRUM_KEY, JSON.stringify(grid));
    } catch {
      // ignore storage quota or private-mode errors
    }
  }, [grid]);

  useSyncRefresh(() => {
    setSavedBeats(loadSavedBeats());
  });

  // Refs so live sequencer always reads latest state with zero restart glitches
  const stateRef = useRef({ grid, kit, bpm, swing, mutedPads, padVols });
  stateRef.current = { grid, kit, bpm, swing, mutedPads, padVols };
  const timerRef = useRef<number | null>(null);
  const stepRef = useRef<number>(0);

  const flashTimersRef = useRef<Map<DrumPadId, number>>(new Map());

  const flashPad = useCallback((pad: DrumPadId) => {
    const prevTimer = flashTimersRef.current.get(pad);
    if (prevTimer !== undefined) window.clearTimeout(prevTimer);
    setActivePads(prev => {
      const next = new Set(prev);
      next.add(pad);
      return next;
    });
    const tid = window.setTimeout(() => {
      flashTimersRef.current.delete(pad);
      setActivePads(prev => {
        const next = new Set(prev);
        next.delete(pad);
        return next;
      });
    }, 150);
    flashTimersRef.current.set(pad, tid);
  }, []);

  const handlePadHit = useCallback((pad: DrumPadId) => {
    getAudioContext().resume().catch(() => {});
    triggerDrumPad(pad, stateRef.current.kit, stateRef.current.padVols[pad], true);
    flashPad(pad);
  }, [flashPad]);

  const nextStepTimeRef = useRef<number>(0);
  const uiTimersRef = useRef<Set<number>>(new Set());

  const stopSequencer = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    uiTimersRef.current.forEach(id => window.clearTimeout(id));
    uiTimersRef.current.clear();
    setPlaying(false);
    setCurrentStep(-1);
  };

  // Drift-free 25ms lookahead Web Audio clock (matches MetronomeEngine precision)
  const runLookaheadScheduler = () => {
    const ctx = getAudioContext();
    const lookaheadSec = 0.1;
    if (nextStepTimeRef.current < ctx.currentTime - 0.15) {
      nextStepTimeRef.current = ctx.currentTime + 0.03;
    }
    while (nextStepTimeRef.current < ctx.currentTime + lookaheadSec) {
      const { grid: g, kit: k, bpm: curBpm, swing: curSwing, mutedPads: muted, padVols: vols } =
        stateRef.current;
      const step = stepRef.current;
      const hitTime = nextStepTimeRef.current;
      const triggeredPads: DrumPadId[] = [];

      DRUM_PADS.forEach(p => {
        if (muted.has(p.id)) return;
        const val = g[p.id][step];
        if (val > 0) {
          triggerDrumPad(p.id, k, vols[p.id], val === 2, hitTime);
          triggeredPads.push(p.id);
        }
      });

      const uiDelayMs = Math.max(0, (hitTime - ctx.currentTime) * 1000);
      const id = window.setTimeout(() => {
        uiTimersRef.current.delete(id);
        setCurrentStep(step);
        triggeredPads.forEach(flashPad);
      }, uiDelayMs);
      uiTimersRef.current.add(id);

      const base16Sec = (60 / Math.max(40, curBpm)) * 0.25;
      const swingFactor = (curSwing / 100) * 0.45;
      const stepDurSec = step % 2 === 0 ? base16Sec * (1 + swingFactor) : base16Sec * (1 - swingFactor);
      nextStepTimeRef.current += Math.max(0.03, stepDurSec);
      stepRef.current = (step + 1) % 16;
    }
  };

  const togglePlay = async () => {
    if (playing) {
      stopSequencer();
      return;
    }
    const ctx = getAudioContext();
    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }
    stepRef.current = 0;
    nextStepTimeRef.current = ctx.currentTime + 0.04;
    setPlaying(true);
    runLookaheadScheduler();
    timerRef.current = window.setInterval(runLookaheadScheduler, 25);
  };

  useEffect(
    () => () => {
      stopSequencer();
      flashTimersRef.current.forEach(id => window.clearTimeout(id));
      flashTimersRef.current.clear();
    },
    []
  );

  // Laptop keys 1–8 trigger the 8 pads/drums (only when Drum Machine is active)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (activeTab !== 'drummachine') return;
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
  }, [activeTab, handlePadHit]);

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
          <Panel subtle className="p-1 flex gap-1">
            <Button variant="tab" active={viewMode === 'pads'} onClick={() => setViewMode('pads')}>
              <Grid3X3 className="w-3.5 h-3.5" />
              Digital Beat Pads
            </Button>
            <Button
              variant="tab"
              active={viewMode === 'acoustic'}
              onClick={() => {
                setViewMode('acoustic');
                setKit('acoustic');
              }}
            >
              <Disc3 className="w-3.5 h-3.5" />
              Acoustic Drum Kit
            </Button>
          </Panel>

          <Transport
            playing={playing}
            onToggle={togglePlay}
            playLabel="Play Beat"
            stopLabel="Stop Beat"
            filledIcons
            stopVariant="danger"
            className={playing ? '' : 'font-bold border'}
          />
        </div>
      </div>

      {/* Kit, Preset & Swing Controls */}
      <Panel className="p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={kit}
            onChange={e => setKit(e.target.value as DrumKitId)}
            className="bg-[#060a14]"
          >
            {DRUM_KITS.map(k => (
              <option key={k.id} value={k.id}>
                Kit: {k.label}
              </option>
            ))}
          </Select>

          <Select
            onChange={e => {
              const found = [...savedBeats, ...DRUM_PRESETS].find(p => p.id === e.target.value);
              if (found) loadPreset(found);
            }}
            defaultValue={DRUM_PRESETS[0].id}
            className="bg-[#060a14] border-fuchsia-500/35 text-fuchsia-200"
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
          </Select>

          <Knob
            label={`Swing: ${swing}%`}
            labelClassName="font-mono"
            value={swing}
            min={0}
            max={65}
            onChange={setSwing}
            className="ml-1"
            inputClassName="w-24"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            value={beatName}
            onChange={e => setBeatName(e.target.value)}
            placeholder="Beat name..."
            className="w-36 rounded-xl bg-[#060a14] border border-slate-700 px-2.5 py-1.5 text-xs text-white outline-none"
          />
          <Button variant="success" onClick={saveCustomBeat} className="gap-1">
            <BookmarkPlus className="w-3.5 h-3.5" /> Save Beat
          </Button>
          <Button
            onClick={() => setGrid(createEmptyGrid())}
            className="px-2.5 hover:border-rose-400 text-slate-300 flex items-center gap-1"
            title="Clear all steps"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear
          </Button>
        </div>
      </Panel>

      {notice && <Notice className="px-4 py-2">{notice}</Notice>}

      {/* LIVE PLAYABLE SURFACE: DIGITAL MPC PADS OR VISUAL ACOUSTIC DRUM KIT */}
      <Panel className="p-4">
        {viewMode === 'pads' ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {DRUM_PADS.map(pad => {
              const lit = activePads.has(pad.id);
              return (
                <button
                  key={pad.id}
                  onPointerDown={e => {
                    e.preventDefault();
                    handlePadHit(pad.id);
                  }}
                  className="touch-none rounded-2xl p-5 border-2 text-left transition-all cursor-pointer relative overflow-hidden"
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
      </Panel>

      {/* 16-STEP SEQUENCER GRID */}
      <Panel className="p-4 space-y-2 overflow-x-auto">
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
                <Knob
                  value={padVols[pad.id]}
                  min={0.1}
                  max={1}
                  step={0.05}
                  onChange={v => setPadVols(prev => ({ ...prev, [pad.id]: v }))}
                  className="shrink-0"
                  inputClassName="w-14"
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
      </Panel>
    </div>
  );
};

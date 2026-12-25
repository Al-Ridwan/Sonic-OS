import React, { useEffect, useState } from 'react';
import { Square, Minus, Plus, Radio, SlidersHorizontal, Play, X } from 'lucide-react';
import { setMasterSynthVolume } from '../audio/synth';
import {
  MIXER_CHANNELS,
  getMixerState,
  setChannelMix,
  setMasterMix,
  subscribeMixer,
  type StudioMixerState,
} from '../audio/studioBus';
import { useStudio, useTransport } from '../context/AppContext';
import { registerLearnControl, subscribeMidiLearnValues } from '../studio/midiLearn';
import { SHARP_NOTES } from '../theory/notes';
import { Knob } from './ui';

export const FloatingMetronome: React.FC = () => {
  const {
    activeTab,
    bpm,
    setBpm,
    toggleMetronome,
    setActiveTab,
    droneOn,
    droneRoot,
    droneVol,
    setDroneVol,
    toggleDrone,
  } = useStudio();
  const { metroRunning, metroBeat, beatPulseKey } = useTransport();

  const [mixerOpen, setMixerOpen] = useState(false);
  const [mixer, setMixer] = useState<StudioMixerState>(() => getMixerState());

  useEffect(() => subscribeMixer(setMixer), []);
  useEffect(() => {
    registerLearnControl('mixer.master', 0, 1);
    MIXER_CHANNELS.forEach(ch => {
      registerLearnControl(`mixer.${ch.id}.volume`, 0, 1);
      registerLearnControl(`mixer.${ch.id}.pan`, -1, 1);
    });
    registerLearnControl('mixer.legacySynth', 0, 1);
    registerLearnControl('mixer.droneVol', 0.05, 1);
    return subscribeMidiLearnValues((id, value) => {
      if (id === 'mixer.master') setMasterMix(value);
      else if (id === 'mixer.legacySynth') {
        setMasterSynthVolume(value);
      } else if (id === 'mixer.droneVol') setDroneVol(value);
      else {
        const match = /^mixer\.(synth|drums|metronome|drone|looper|other)\.(volume|pan)$/.exec(id);
        if (!match) return;
        const channel = match[1] as (typeof MIXER_CHANNELS)[number]['id'];
        if (match[2] === 'volume') setChannelMix(channel, { volume: value });
        else setChannelMix(channel, { pan: value });
      }
    });
  }, [setDroneVol]);

  const showMetro = metroRunning && activeTab !== 'metronome';
  const showDrone = droneOn && activeTab !== 'practice';

  const handleSynthVol = (v: number) => {
    setMasterSynthVolume(v);
  };

  return (
    <div className="fixed bottom-[5.75rem] md:bottom-5 right-4 z-50 flex flex-col items-end gap-2">
      {/* Live Global Studio Mixer Drawer */}
      {mixerOpen && (
        <div
          className="glass rounded-2xl p-3.5 w-[min(22rem,calc(100vw-2rem))] max-h-[70vh] overflow-y-auto border-cyan-400/50 space-y-4"
          style={{ boxShadow: '0 10px 32px rgba(0,0,0,0.7), 0 0 22px rgba(0,240,255,0.2)' }}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-widest text-cyan-300 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Global Studio Mixer
            </span>
            <button
              onClick={() => setMixerOpen(false)}
              className="p-0.5 rounded text-slate-400 hover:text-white cursor-pointer"
              aria-label="Close Studio Mixer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="rounded-xl border border-cyan-500/25 bg-black/30 p-3 space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Master</div>
            <Knob
              learnId="mixer.master"
              label="Level"
              title={`Master ${Math.round(mixer.master * 100)}%`}
              value={mixer.master}
              min={0}
              max={1}
              step={0.02}
              onChange={setMasterMix}
              formatValue={v => `${Math.round(v * 100)}%`}
              className="w-full justify-between"
              inputClassName="flex-1 accent-cyan-400"
            />
          </div>

          <div className="space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Channels</div>
            {MIXER_CHANNELS.map(ch => (
              <div key={ch.id} className="rounded-xl border border-slate-800 bg-black/25 p-2.5 space-y-1.5">
                <div className="flex justify-between items-center text-xs text-slate-200">
                  <span className="font-semibold">{ch.label}</span>
                  <button
                    onClick={() => setChannelMix(ch.id, { mute: !mixer.channels[ch.id].mute })}
                    className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold cursor-pointer ${
                      mixer.channels[ch.id].mute
                        ? 'border-rose-400/50 bg-rose-500/15 text-rose-200'
                        : 'border-emerald-400/40 text-emerald-200'
                    }`}
                  >
                    {mixer.channels[ch.id].mute ? 'Muted' : 'Live'}
                  </button>
                </div>
                <Knob
                  learnId={`mixer.${ch.id}.volume`}
                  label="Vol"
                  value={mixer.channels[ch.id].volume}
                  min={0}
                  max={1}
                  step={0.02}
                  onChange={volume => {
                    setChannelMix(ch.id, { volume });
                    if (ch.id === 'synth') handleSynthVol(volume);
                  }}
                  formatValue={v => `${Math.round(v * 100)}%`}
                  className="w-full"
                  inputClassName="flex-1 accent-cyan-400"
                />
                <Knob
                  learnId={`mixer.${ch.id}.pan`}
                  label="Pan"
                  value={mixer.channels[ch.id].pan}
                  min={-1}
                  max={1}
                  step={0.05}
                  onChange={pan => setChannelMix(ch.id, { pan })}
                  formatValue={v => (v === 0 ? 'C' : v < 0 ? `L${Math.round(Math.abs(v) * 100)}` : `R${Math.round(v * 100)}`)}
                  className="w-full"
                  inputClassName="flex-1 accent-fuchsia-400"
                />
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-fuchsia-500/20 bg-black/25 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-200">
              <span className="font-semibold">Drone ({SHARP_NOTES[droneRoot]})</span>
              <button
                onClick={toggleDrone}
                className={`px-2 py-0.5 rounded text-[10px] font-semibold border cursor-pointer ${
                  droneOn
                    ? 'border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-200'
                    : 'border-slate-700 text-slate-400'
                }`}
              >
                {droneOn ? 'ON' : 'OFF'}
              </button>
            </div>
            <Knob
              learnId="mixer.droneVol"
              label="Level"
              value={droneVol}
              min={0.05}
              max={1}
              step={0.05}
              onChange={setDroneVol}
              formatValue={v => `${Math.round(v * 100)}%`}
              className="w-full"
              inputClassName="flex-1 accent-fuchsia-400"
            />
          </div>

          <div className="flex items-center justify-between pt-1 border-t border-slate-800 text-xs">
            <span className="font-mono text-cyan-200">{bpm} BPM</span>
            <button
              onClick={toggleMetronome}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 border cursor-pointer ${
                metroRunning
                  ? 'border-rose-400/50 bg-rose-500/20 text-rose-200'
                  : 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
              }`}
            >
              {metroRunning ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
              {metroRunning ? 'Stop Click' : 'Start Click'}
            </button>
          </div>
          <div className="text-[11px] text-slate-400 font-mono">
            Hotkeys: Alt+M Metro · Alt+D Drone · Alt+S Split
          </div>
        </div>
      )}

      {showDrone && (
        <div
          className="glass rounded-2xl px-3.5 py-2 border-fuchsia-400/50 flex items-center gap-3"
          style={{ boxShadow: '0 8px 24px rgba(0,0,0,0.55), 0 0 18px rgba(208,120,255,0.22)' }}
        >
          <Radio className="w-4 h-4 text-fuchsia-400 animate-pulse" />
          <button
            onClick={() => setActiveTab('practice')}
            className="text-left cursor-pointer"
          >
            <div className="text-[10px] uppercase tracking-wider text-slate-400 leading-none">
              Drone Pad
            </div>
            <div className="text-sm font-mono font-bold neon-violet leading-tight">
              Key: {SHARP_NOTES[droneRoot]}
            </div>
          </button>
          <button
            onClick={toggleDrone}
            className="px-2.5 h-7 rounded-lg bg-rose-500/20 border border-rose-400/50 text-rose-300 text-xs font-semibold hover:bg-rose-500/30 cursor-pointer"
          >
            Stop
          </button>
        </div>
      )}

      <div className="flex items-center gap-2">
        {showMetro && (
          <div
            className="glass rounded-2xl px-3.5 py-2.5 border-cyan-400/50 flex items-center gap-3"
            style={{ boxShadow: '0 8px 28px rgba(0,0,0,0.6), 0 0 20px rgba(0,240,255,0.22)' }}
          >
            <div
              key={beatPulseKey}
              className={`w-3.5 h-3.5 rounded-full animate-beat ${
                metroBeat === 0
                  ? 'bg-fuchsia-400 shadow-[0_0_12px_#d078ff]'
                  : 'bg-emerald-400 shadow-[0_0_12px_#00ff9d]'
              }`}
            />
            <button
              onClick={() => setActiveTab('metronome')}
              className="text-left hover:opacity-90 transition cursor-pointer"
              title="Open Metronome"
            >
              <div className="text-[10px] uppercase tracking-wider text-slate-400 leading-none">
                Metronome
              </div>
              <div className="text-sm font-mono font-bold neon-cyan leading-tight">{bpm} BPM</div>
            </button>

            <div className="flex items-center gap-1 border-l border-slate-700/80 pl-2.5">
              <button
                onClick={() => setBpm(bpm - 5)}
                className="w-7 h-7 rounded-lg bg-slate-800/90 hover:bg-slate-700 flex items-center justify-center text-slate-200 cursor-pointer"
                aria-label="Decrease BPM by 5"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setBpm(bpm + 5)}
                className="w-7 h-7 rounded-lg bg-slate-800/90 hover:bg-slate-700 flex items-center justify-center text-slate-200 cursor-pointer"
                aria-label="Increase BPM by 5"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={toggleMetronome}
                className="ml-1 w-7 h-7 rounded-lg bg-rose-500/20 border border-rose-400/50 hover:bg-rose-500/30 flex items-center justify-center text-rose-300 cursor-pointer"
                aria-label="Stop Metronome"
              >
                <Square className="w-3 h-3 fill-current" />
              </button>
            </div>
          </div>
        )}

        {/* Compact Studio Mixer Toggle Pill */}
        <button
          onClick={() => setMixerOpen(o => !o)}
          className={`glass rounded-full p-2.5 border transition cursor-pointer ${
            mixerOpen
              ? 'border-cyan-400 text-cyan-200 shadow-[0_0_16px_rgba(0,240,255,0.35)]'
              : 'border-cyan-500/35 text-slate-300 hover:text-cyan-200'
          }`}
          title="Open Global Studio Mixer (Synth / Drone / Metronome)"
          aria-label="Toggle Global Studio Mixer"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};

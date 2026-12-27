import React, { useEffect, useRef, useState } from 'react';
import { triggerDrumPad, DRUM_PADS, type DrumPadId } from '../../audio/drumMachine';
import { playChordAudio, playSingleNote } from '../../audio/synth';
import { Button, Panel, Select, Transport } from '../../components/ui';
import { useStudio } from '../../context/AppContext';
import { LIVE_PROGRESSION_KEY } from '../../studio/currentMidi';
import { buildProgression, type BuiltProgression } from '../../studio/progressionBuilder';

export const ProgressionView: React.FC = () => {
  const { bpm, instrument } = useStudio();
  const [text, setText] = useState(() => localStorage.getItem(LIVE_PROGRESSION_KEY) || 'C G Am F');
  const [style, setStyle] = useState<'pop' | 'rock' | 'ballad'>('pop');
  const [built, setBuilt] = useState<BuiltProgression>(() =>
    buildProgression(localStorage.getItem(LIVE_PROGRESSION_KEY) || 'C G Am F')
  );
  const [playing, setPlaying] = useState(false);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach(id => window.clearTimeout(id));
      timersRef.current = [];
    };
  }, []);

  const persistLive = (nextText: string) => {
    try {
      localStorage.setItem(LIVE_PROGRESSION_KEY, nextText);
    } catch {
      // ignore storage errors
    }
  };

  const generate = () => {
    persistLive(text);
    setBuilt(buildProgression(text, style));
  };

  const play = () => {
    timersRef.current.forEach(id => window.clearTimeout(id));
    timersRef.current = [];
    persistLive(text);
    const next = buildProgression(text, style);
    setBuilt(next);
    if (next.chords.length === 0) {
      setPlaying(false);
      return;
    }
    setPlaying(true);
    const stepMs = 60_000 / Math.max(30, bpm);
    next.chords.forEach((_, idx) => {
      const tId = window.setTimeout(() => {
        playChordAudio(next.chordMidi[idx], instrument, stepMs / 1000);
        playSingleNote(next.bassMidi[idx], 'piano', stepMs / 1000, 0.16);
        for (let s = 0; s < 4; s++) {
          const sId = window.setTimeout(() => {
            DRUM_PADS.forEach(pad => {
              const cell = next.drums[pad.id][idx * 4 + s] ?? 0;
              if (cell) triggerDrumPad(pad.id as DrumPadId, 'acoustic', 0.85, cell === 2);
            });
          }, s * (stepMs / 4));
          timersRef.current.push(sId);
        }
        if (idx === next.chords.length - 1) {
          const endId = window.setTimeout(() => setPlaying(false), stepMs);
          timersRef.current.push(endId);
        }
      }, idx * stepMs);
      timersRef.current.push(tId);
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-white">Chord Progression Builder</h1>
        <p className="text-sm text-slate-300">Type a progression, pick a kit, then generate bass and drums you can hear and see.</p>
      </div>
      <Panel className="p-4 space-y-3">
        <label className="block space-y-1 text-xs text-slate-300">
          <span>Chords</span>
          <textarea
            value={text}
            onChange={e => {
              setText(e.target.value);
              persistLive(e.target.value);
            }}
            className="w-full min-h-20 rounded-xl bg-[#060a14] border border-slate-700 px-3 py-2 text-sm text-white outline-none"
          />
        </label>
        <label className="block space-y-1 text-xs text-slate-300">
          <span>Drum kit</span>
          <Select aria-label="Drum kit style" value={style} onChange={e => setStyle(e.target.value as 'pop' | 'rock' | 'ballad')}>
            <option value="pop">Pop kit</option>
            <option value="rock">Rock kit</option>
            <option value="ballad">Ballad kit</option>
          </Select>
        </label>
        <div className="flex flex-wrap gap-2">
          <Button onClick={generate}>Generate bass &amp; drums</Button>
          <Transport playing={playing} onToggle={play} playLabel="Play progression" stopLabel="Playing…" disabled={playing} />
        </div>
        <div className="flex flex-wrap gap-2">
          {built.chords.map((chord, idx) => (
            <span key={`${chord}-${idx}`} className="px-3 py-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-sm font-semibold text-cyan-100">
              {chord}
            </span>
          ))}
        </div>
        <div className="space-y-1">
          {DRUM_PADS.map(pad => (
            <div key={pad.id} className="flex items-center gap-2">
              <span className="w-10 text-[10px] font-mono text-slate-400">{pad.short}</span>
              <div className="grid grid-cols-16 gap-0.5 flex-1" style={{ gridTemplateColumns: 'repeat(16, minmax(0, 1fr))' }}>
                {built.drums[pad.id].map((cell, idx) => (
                  <span
                    key={`${pad.id}-${idx}`}
                    className={`h-4 rounded-sm ${cell === 2 ? 'bg-cyan-300' : cell ? 'bg-cyan-500/50' : 'bg-slate-800'}`}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
};

import React, { useState } from 'react';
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

  const persistLive = (nextText: string) => {
    localStorage.setItem(LIVE_PROGRESSION_KEY, nextText);
  };

  const generate = () => {
    persistLive(text);
    setBuilt(buildProgression(text, style));
  };

  const play = () => {
    persistLive(text);
    const next = buildProgression(text, style);
    setBuilt(next);
    setPlaying(true);
    const stepMs = (60_000 / bpm);
    next.chords.forEach((_, idx) => {
      window.setTimeout(() => {
        playChordAudio(next.chordMidi[idx], instrument, stepMs / 1000);
        playSingleNote(next.bassMidi[idx], 'piano', stepMs / 1000, 0.16);
        for (let s = 0; s < 4; s++) {
          window.setTimeout(() => {
            DRUM_PADS.forEach(pad => {
              const cell = next.drums[pad.id][idx * 4 + s] ?? 0;
              if (cell) triggerDrumPad(pad.id as DrumPadId, 'acoustic', 0.85, cell === 2);
            });
          }, s * (stepMs / 4));
        }
        if (idx === next.chords.length - 1) {
          window.setTimeout(() => setPlaying(false), stepMs);
        }
      }, idx * stepMs);
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-white">Chord Progression Builder</h1>
        <p className="text-xs text-slate-400">Choose chords and auto-generate a bassline plus drum pattern.</p>
      </div>
      <Panel className="p-4 space-y-3">
        <textarea
          value={text}
          onChange={e => {
            setText(e.target.value);
            persistLive(e.target.value);
          }}
          className="w-full min-h-20 rounded-xl bg-[#060a14] border border-slate-700 px-3 py-2 text-xs text-white outline-none"
        />
        <Select value={style} onChange={e => setStyle(e.target.value as 'pop' | 'rock' | 'ballad')}>
          <option value="pop">Pop kit</option>
          <option value="rock">Rock kit</option>
          <option value="ballad">Ballad kit</option>
        </Select>
        <div className="flex flex-wrap gap-2">
          <Button onClick={generate}>Generate bass &amp; drums</Button>
          <Transport playing={playing} onToggle={play} playLabel="Play progression" stopLabel="Playing…" disabled={playing} />
        </div>
        <div className="text-xs text-slate-300">Chords: {built.chords.join(' · ') || 'None'}</div>
        <div className="text-xs text-slate-300">Bass MIDI: {built.bassMidi.join(', ')}</div>
        <div className="text-xs font-mono text-cyan-200">Kick: {built.drums.kick.join('')}</div>
      </Panel>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { Search, Command } from 'lucide-react';
import { useStudio, type AppTab } from '../context/AppContext';
import { parseChordSymbol } from '../theory/chords';
import { normalizePitchClass } from '../theory/notes';
import { SCALE_DEFINITIONS } from '../theory/scales';

interface CommandAction {
  id: string;
  label: string;
  hint: string;
  run: () => void;
}

const TAB_COMMANDS: { tab: AppTab; label: string }[] = [
  { tab: 'home', label: 'Studio Cockpit Dashboard (Home)' },
  { tab: 'tuner', label: 'Tuner & Spectrum Analyzer' },
  { tab: 'chords', label: 'Chord Dictionary & Reverse Finder' },
  { tab: 'chordbook', label: 'Personal Chord Book & 30 Public-Domain Songs' },
  { tab: 'transposer', label: 'Transposer, Backing Band & Capo' },
  { tab: 'circle', label: 'Circle of Fifths' },
  { tab: 'scales', label: 'Scale Dictionary (CAGED & Modes)' },
  { tab: 'metronome', label: 'Metronome, Speed & Polyrhythm Lab' },
  { tab: 'looper', label: '4-Track Quantized Riff Looper' },
  { tab: 'songwriter', label: 'Visual Songwriter & MIDI Arranger' },
  { tab: 'slowdowner', label: 'Offline Audio Slowdowner & A-B Looper' },
  { tab: 'trainer', label: 'Note Mastery Trainer (88-Key & 22-Fret)' },
  { tab: 'midi', label: 'Learn Piano & Global MIDI Coach' },
  { tab: 'kalimba', label: 'Kalimba Studio, Chords, 20 Lessons & KTab Player' },
  { tab: 'practice', label: 'Ear Trainer & Key Drone Pad' },
  { tab: 'reference', label: 'Music Theory Quick Reference' },
  { tab: 'songbook', label: 'Songbook & OLED Stage Mode' },
  { tab: 'fxrack', label: 'Modular FX Pedalboard, Convolution IR & 3D Binaural' },
  { tab: 'transcriber', label: 'Live Audio-to-MIDI, Guitar TAB & Kalimba Transcriber' },
  { tab: 'microtonal', label: 'Microtonal & Scala (.scl) Tuning Lab' },
  { tab: 'resynth', label: 'Granular Resynth & Riff Reel Video Exporter' },
  { tab: 'bandsync', label: 'Zero-Server Band Sync Mesh & Hardware MIDI SysEx' },
  { tab: 'telemetry', label: 'Groove Extractor, Reactive Jam & Practice Telemetry' },
  { tab: 'ailabs', label: 'Harmonic Waterfall, RT60, Posture Cam & Modular AI Pack Hub' },
  { tab: 'aicoach', label: 'Offline AI Practice Coach, Songwriter & Lyric Composer' },
  { tab: 'academy', label: 'Music Academy (Wait-Mode Songs, Sight-Reading, Rhythm, Vocal Pitch, Ear & Theory)' },
  { tab: 'drummachine', label: 'Drum Machine, MPC Beat Pads & Acoustic Drum Kit' },
  { tab: 'profile', label: 'Profile, Sign-in & Cloud Sync' },
  { tab: 'synthfx', label: 'Subtractive Synth & Studio FX Rack' },
  { tab: 'takes', label: 'Timing Practice Takes & Grid Score' },
  { tab: 'session', label: 'Multitrack Session Recorder & Bounce' },
  { tab: 'snapshots', label: 'Full Studio Snapshots & Presets' },
  { tab: 'progression', label: 'Chord Progression Builder with Bass & Drums' },
  { tab: 'midilearn', label: 'MIDI Learn Controller Mapping' },
  { tab: 'deconstructor', label: 'Song Deconstructor — What Makes This Song Great? (MP3 & Solo Analyzer)' },
];

export const CommandPalette: React.FC = () => {
  const { setActiveTab, openChord, openScale, setBpm } = useStudio();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(o => !o);
        setQuery('');
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const actions = useMemo<CommandAction[]>(() => {
    const q = query.trim();
    const list: CommandAction[] = [];

    // Check BPM command (e.g. "120 bpm" or "95")
    const bpmMatch = q.match(/^(\d{2,3})\s*(?:bpm)?$/i);
    if (bpmMatch) {
      const val = Number(bpmMatch[1]);
      if (val >= 30 && val <= 240) {
        list.push({
          id: `bpm-${val}`,
          label: `Set Global Tempo to ${val} BPM`,
          hint: 'Metronome & Jam',
          run: () => setBpm(val),
        });
      }
    }

    // Check Chord symbol (e.g. "Cadd9", "F#m7b5")
    const parsedChord = parseChordSymbol(q);
    if (parsedChord) {
      list.push({
        id: `chord-${q}`,
        label: `Open Chord: ${q}`,
        hint: 'Chord Dictionary',
        run: () => openChord(parsedChord.rootPc, parsedChord.qualityId),
      });
    }

    // Check Scale query (e.g. "D Dorian", "A Minor Pentatonic")
    const parts = q.split(/\s+/);
    if (parts.length >= 2) {
      const rootPc = normalizePitchClass(parts[0]);
      const rest = parts.slice(1).join(' ').toLowerCase();
      if (rootPc !== -1) {
        Object.values(SCALE_DEFINITIONS)
          .filter(s => s.name.toLowerCase().includes(rest) || s.key.toLowerCase().includes(rest))
          .slice(0, 4)
          .forEach(s => {
            list.push({
              id: `scale-${rootPc}-${s.key}`,
              label: `Open Scale: ${parts[0].toUpperCase()} ${s.name}`,
              hint: 'Scale Dictionary',
              run: () => openScale(rootPc, s.key),
            });
          });
      }
    }

    // Filter tabs
    TAB_COMMANDS.filter(t => !q || t.label.toLowerCase().includes(q.toLowerCase())).forEach(t => {
      list.push({
        id: `tab-${t.tab}`,
        label: t.label,
        hint: 'Tool',
        run: () => setActiveTab(t.tab),
      });
    });

    return list.slice(0, 40);
  }, [query, setActiveTab, openChord, openScale, setBpm]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-sm flex items-start justify-center pt-20 px-4"
      onClick={() => setOpen(false)}
    >
      <div
        className="glass rounded-2xl w-full max-w-lg overflow-hidden border-cyan-400/50"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-slate-800">
          <Search className="w-4 h-4 text-cyan-400" />
          <input
            autoFocus
            value={query}
            onChange={e => setQuery(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Enter' && actions[0]) {
                actions[0].run();
                setOpen(false);
              }
            }}
            placeholder='Jump anywhere: "Cadd9", "D Dorian", "128 bpm", "Looper"...'
            className="flex-1 bg-transparent outline-none text-sm text-white placeholder-slate-500 font-mono"
          />
          <span className="text-[10px] font-mono text-slate-500 border border-slate-700 rounded px-1.5 py-0.5 flex items-center gap-0.5">
            <Command className="w-2.5 h-2.5" />K
          </span>
        </div>

        <div className="max-h-72 overflow-y-auto p-2 space-y-1">
          {actions.map(a => (
            <button
              key={a.id}
              onClick={() => {
                a.run();
                setOpen(false);
              }}
              className="w-full px-3 py-2.5 rounded-xl hover:bg-cyan-500/15 flex items-center justify-between text-left cursor-pointer transition"
            >
              <span className="text-xs font-medium text-slate-100">{a.label}</span>
              <span className="text-[10px] font-mono text-cyan-300">{a.hint}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

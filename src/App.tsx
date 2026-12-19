import React from 'react';
import {
  Activity,
  Music,
  ArrowLeftRight,
  Compass,
  Sliders,
  Timer,
  Headphones,
  BookMarked,
  FileText,
  Disc,
  Layers,
  Gauge,
  Target,
  GraduationCap,
  BookHeart,
  Sparkles,
} from 'lucide-react';
import { SOUND_VOICE_OPTIONS, type SoundVoice } from './audio/synth';
import { CommandPalette } from './components/CommandPalette';
import { FloatingMetronome } from './components/FloatingMetronome';
import { AppProvider, useApp, type AppTab } from './context/AppContext';
import { ChordBookView } from './features/chordbook/ChordBookView';
import { ChordDictionaryView } from './features/chords/ChordDictionaryView';
import { CircleView } from './features/circle/CircleView';
import { KalimbaView } from './features/kalimba/KalimbaView';
import { LooperView } from './features/looper/LooperView';
import { MetronomeView } from './features/metronome/MetronomeView';
import { PianoCoachView } from './features/midi/PianoCoachView';
import { PracticeView } from './features/practice/PracticeView';
import { ReferenceView } from './features/reference/ReferenceView';
import { ScaleDictionaryView } from './features/scales/ScaleDictionaryView';
import { SlowdownerView } from './features/slowdowner/SlowdownerView';
import { SongbookView } from './features/songbook/SongbookView';
import { SongwriterView } from './features/songwriter/SongwriterView';
import { TrainerView } from './features/trainer/TrainerView';
import { TransposerView } from './features/transposer/TransposerView';
import { TunerView } from './features/tuner/TunerView';

const NAV_ITEMS: { id: AppTab; label: string; short: string; icon: React.FC<{ className?: string }> }[] = [
  { id: 'tuner', label: 'Tuner & Live Chord', short: 'Tuner', icon: Activity },
  { id: 'chords', label: 'Chord Dictionary', short: 'Chords', icon: Music },
  { id: 'chordbook', label: 'Chord Book & 30 Songs', short: 'Book', icon: BookHeart },
  { id: 'transposer', label: 'Transposer & Band', short: 'Band', icon: ArrowLeftRight },
  { id: 'circle', label: 'Circle of Fifths', short: 'Circle', icon: Compass },
  { id: 'scales', label: 'Scale Dictionary', short: 'Scales', icon: Sliders },
  { id: 'metronome', label: 'Metronome Lab', short: 'Metro', icon: Timer },
  { id: 'looper', label: '4-Track Looper', short: 'Looper', icon: Disc },
  { id: 'songwriter', label: 'Songwriter & MIDI', short: 'Write', icon: Layers },
  { id: 'slowdowner', label: 'Audio Slowdowner', short: 'Slow', icon: Gauge },
  { id: 'midi', label: 'Learn Piano & MIDI', short: 'Learn', icon: GraduationCap },
  { id: 'kalimba', label: 'Kalimba Studio & Coach', short: 'Kalimba', icon: Sparkles },
  { id: 'trainer', label: 'Note Trainer (88-Key)', short: 'Train', icon: Target },
  { id: 'practice', label: 'Ear & Drone Pad', short: 'Ear', icon: Headphones },
  { id: 'reference', label: 'Theory Guide', short: 'Theory', icon: BookMarked },
  { id: 'songbook', label: 'Songbook & Stage', short: 'Songs', icon: FileText },
];

const AppShell: React.FC = () => {
  const {
    activeTab,
    setActiveTab,
    instrument,
    setInstrument,
    soundVoice,
    setSoundVoice,
    metroRunning,
    droneOn,
    midiConnected,
  } = useApp();

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex md:w-64 shrink-0 flex-col border-r border-cyan-500/15 bg-[#070b15]/92 backdrop-blur-md p-4 gap-3 sticky top-0 h-screen">
        <div className="flex items-center justify-between px-1">
          <div>
            <div className="text-lg font-black tracking-widest neon-cyan">
              SONIC<span className="neon-violet">.OS</span>
            </div>
            <div className="text-[10px] uppercase tracking-widest text-slate-400">
              Musical Swiss Army Knife
            </div>
          </div>
          <span className="text-[10px] px-2 py-0.5 rounded-full border border-emerald-400/40 bg-emerald-400/10 text-emerald-300 font-mono">
            OFFLINE
          </span>
        </div>

        {/* Synced Instrument Mode & Global Sound Voice */}
        <div className="glass-subtle rounded-xl p-2 space-y-2">
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400 px-1">
            <span>View Mode</span>
            <span className="font-mono text-cyan-400">Ctrl+K</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              onClick={() => setInstrument('guitar')}
              className={`py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                instrument === 'guitar' ? 'pill-active' : 'border-slate-700/80 text-slate-400'
              }`}
            >
              Guitar
            </button>
            <button
              onClick={() => setInstrument('piano')}
              className={`py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                instrument === 'piano' ? 'pill-active' : 'border-slate-700/80 text-slate-400'
              }`}
            >
              Piano
            </button>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1 px-1">
              Playback Sound ({SOUND_VOICE_OPTIONS.length})
            </div>
            <select
              value={soundVoice}
              onChange={e => setSoundVoice(e.target.value as SoundVoice)}
              className="w-full bg-[#060912] border border-cyan-500/30 rounded-lg px-2 py-1.5 text-xs text-cyan-200 outline-none"
            >
              {SOUND_VOICE_OPTIONS.map(opt => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <nav className="flex flex-col gap-1 flex-1 overflow-y-auto pr-1">
          {NAV_ITEMS.map(item => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`text-left px-3 py-2 rounded-xl border border-transparent text-xs font-medium flex items-center justify-between cursor-pointer transition ${
                  active
                    ? 'nav-active'
                    : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`w-4 h-4 ${active ? 'text-cyan-300' : 'text-slate-400'}`} />
                  {item.label}
                </span>
                {item.id === 'metronome' && metroRunning && (
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#00ff9d]" />
                )}
                {item.id === 'practice' && droneOn && (
                  <span className="w-2 h-2 rounded-full bg-fuchsia-400 shadow-[0_0_8px_#d078ff]" />
                )}
                {item.id === 'midi' && midiConnected && (
                  <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300">
                    MIDI
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="text-[10px] text-slate-500 border-t border-slate-800/80 pt-2.5">
          100% Offline PWA &bull; 15 Pro Studio Tools
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden flex items-center justify-between px-4 py-3 border-b border-cyan-500/15 bg-[#070b15]/95 backdrop-blur-md sticky top-0 z-30">
        <div className="flex items-center gap-2">
          <span className="text-base font-black tracking-widest neon-cyan">
            SONIC<span className="neon-violet">.OS</span>
          </span>
          <span className="text-[9px] px-1.5 py-0.5 rounded-full border border-emerald-400/40 bg-emerald-400/10 text-emerald-300 font-mono">
            OFFLINE
          </span>
        </div>
        <div className="flex gap-1">
          <button
            onClick={() => setInstrument('guitar')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
              instrument === 'guitar' ? 'pill-active' : 'border-slate-700 text-slate-400'
            }`}
          >
            Guitar
          </button>
          <button
            onClick={() => setInstrument('piano')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border ${
              instrument === 'piano' ? 'pill-active' : 'border-slate-700 text-slate-400'
            }`}
          >
            Piano
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 md:p-6 pb-24 md:pb-10 max-w-6xl w-full mx-auto">
        {activeTab === 'tuner' && <TunerView />}
        {activeTab === 'chords' && <ChordDictionaryView />}
        {activeTab === 'chordbook' && <ChordBookView />}
        {activeTab === 'transposer' && <TransposerView />}
        {activeTab === 'circle' && <CircleView />}
        {activeTab === 'scales' && <ScaleDictionaryView />}
        {activeTab === 'metronome' && <MetronomeView />}
        {activeTab === 'looper' && <LooperView />}
        {activeTab === 'songwriter' && <SongwriterView />}
        {activeTab === 'slowdowner' && <SlowdownerView />}
        {activeTab === 'midi' && <PianoCoachView />}
        {activeTab === 'kalimba' && <KalimbaView />}
        {activeTab === 'trainer' && <TrainerView />}
        {activeTab === 'practice' && <PracticeView />}
        {activeTab === 'reference' && <ReferenceView />}
        {activeTab === 'songbook' && <SongbookView />}
      </main>

      {/* Global Overlays */}
      <FloatingMetronome />
      <CommandPalette />

      {/* Mobile Bottom Scrollable Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#070b15]/95 backdrop-blur-md border-t border-cyan-500/20 flex overflow-x-auto px-1.5 py-1.5 gap-1">
        {NAV_ITEMS.map(item => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`shrink-0 px-2.5 py-1.5 rounded-xl border border-transparent flex flex-col items-center gap-0.5 text-[10px] ${
                active ? 'nav-active' : 'text-slate-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.short}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}

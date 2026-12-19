import React, { Suspense, lazy, useEffect, useState } from 'react';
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
  Flame,
  RefreshCw,
} from 'lucide-react';
import { SOUND_VOICE_OPTIONS, type SoundVoice } from './audio/synth';
import { CommandPalette } from './components/CommandPalette';
import { FloatingMetronome } from './components/FloatingMetronome';
import { AppProvider, useMidi, useStudio, type AppTab } from './context/AppContext';

// Code-split all 16 studio modules for fast initial load + offline PWA precaching
const TunerView = lazy(() =>
  import('./features/tuner/TunerView').then(m => ({ default: m.TunerView }))
);
const ChordDictionaryView = lazy(() =>
  import('./features/chords/ChordDictionaryView').then(m => ({ default: m.ChordDictionaryView }))
);
const ChordBookView = lazy(() =>
  import('./features/chordbook/ChordBookView').then(m => ({ default: m.ChordBookView }))
);
const TransposerView = lazy(() =>
  import('./features/transposer/TransposerView').then(m => ({ default: m.TransposerView }))
);
const CircleView = lazy(() =>
  import('./features/circle/CircleView').then(m => ({ default: m.CircleView }))
);
const ScaleDictionaryView = lazy(() =>
  import('./features/scales/ScaleDictionaryView').then(m => ({ default: m.ScaleDictionaryView }))
);
const MetronomeView = lazy(() =>
  import('./features/metronome/MetronomeView').then(m => ({ default: m.MetronomeView }))
);
const LooperView = lazy(() =>
  import('./features/looper/LooperView').then(m => ({ default: m.LooperView }))
);
const SongwriterView = lazy(() =>
  import('./features/songwriter/SongwriterView').then(m => ({ default: m.SongwriterView }))
);
const SlowdownerView = lazy(() =>
  import('./features/slowdowner/SlowdownerView').then(m => ({ default: m.SlowdownerView }))
);
const PianoCoachView = lazy(() =>
  import('./features/midi/PianoCoachView').then(m => ({ default: m.PianoCoachView }))
);
const KalimbaView = lazy(() =>
  import('./features/kalimba/KalimbaView').then(m => ({ default: m.KalimbaView }))
);
const TrainerView = lazy(() =>
  import('./features/trainer/TrainerView').then(m => ({ default: m.TrainerView }))
);
const PracticeView = lazy(() =>
  import('./features/practice/PracticeView').then(m => ({ default: m.PracticeView }))
);
const ReferenceView = lazy(() =>
  import('./features/reference/ReferenceView').then(m => ({ default: m.ReferenceView }))
);
const SongbookView = lazy(() =>
  import('./features/songbook/SongbookView').then(m => ({ default: m.SongbookView }))
);

interface NavItem {
  id: AppTab;
  label: string;
  short: string;
  icon: React.FC<{ className?: string }>;
}

const NAV_GROUPS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Play & Tune',
    items: [
      { id: 'tuner', label: 'Tuner & Live Chord', short: 'Tuner', icon: Activity },
      { id: 'kalimba', label: 'Kalimba Studio & Coach', short: 'Kalimba', icon: Sparkles },
      { id: 'midi', label: 'Learn Piano & MIDI', short: 'Piano', icon: GraduationCap },
    ],
  },
  {
    title: 'Chords & Theory',
    items: [
      { id: 'chords', label: 'Chord Dictionary', short: 'Chords', icon: Music },
      { id: 'chordbook', label: 'Chord Book & 30 Songs', short: 'Book', icon: BookHeart },
      { id: 'circle', label: 'Circle of Fifths', short: 'Circle', icon: Compass },
      { id: 'scales', label: 'Scale Dictionary', short: 'Scales', icon: Sliders },
      { id: 'reference', label: 'Theory Guide', short: 'Theory', icon: BookMarked },
    ],
  },
  {
    title: 'Learn & Practice',
    items: [
      { id: 'trainer', label: 'Note Trainer (88-Key)', short: 'Train', icon: Target },
      { id: 'practice', label: 'Ear & Drone Pad', short: 'Ear', icon: Headphones },
      { id: 'metronome', label: 'Metronome Lab', short: 'Metro', icon: Timer },
      { id: 'slowdowner', label: 'Audio Slowdowner', short: 'Slow', icon: Gauge },
    ],
  },
  {
    title: 'Create & Perform',
    items: [
      { id: 'transposer', label: 'Transposer & Band', short: 'Band', icon: ArrowLeftRight },
      { id: 'looper', label: '4-Track Looper', short: 'Looper', icon: Disc },
      { id: 'songwriter', label: 'Songwriter & MIDI', short: 'Write', icon: Layers },
      { id: 'songbook', label: 'Songbook & Stage', short: 'Songs', icon: FileText },
    ],
  },
];

const ALL_NAV_ITEMS: NavItem[] = NAV_GROUPS.flatMap(g => g.items);

const ModuleFallback: React.FC = () => (
  <div className="glass rounded-2xl p-8 flex items-center justify-center gap-3 text-xs text-cyan-300 font-mono">
    <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping" />
    Loading Studio Module...
  </div>
);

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
    practiceStreak,
  } = useStudio();
  const { midiConnected } = useMidi();

  const [updateReady, setUpdateReady] = useState(false);

  // Detect new PWA Service Worker updates so users never have to guess Ctrl+Shift+R
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let refreshing = false;
    const onControllerChange = () => {
      if (!refreshing) {
        refreshing = true;
        setUpdateReady(true);
      }
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    navigator.serviceWorker.getRegistration?.().then(reg => {
      if (!reg) return;
      if (reg.waiting) setUpdateReady(true);
      reg.addEventListener('updatefound', () => {
        const sw = reg.installing;
        if (!sw) return;
        sw.addEventListener('statechange', () => {
          if (sw.state === 'installed' && navigator.serviceWorker.controller) {
            setUpdateReady(true);
          }
        });
      });
    });
    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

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
              16 Pro Studio Tools
            </div>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className="text-[10px] px-2 py-0.5 rounded-full border border-emerald-400/40 bg-emerald-400/10 text-emerald-300 font-mono">
              OFFLINE
            </span>
            <span
              className="text-[10px] px-2 py-0.5 rounded-full border border-amber-400/35 bg-amber-500/10 text-amber-300 font-mono flex items-center gap-1"
              title={`Daily Practice Streak (${practiceStreak.totalSessions} total sessions)`}
            >
              <Flame className="w-2.5 h-2.5" />
              {practiceStreak.currentDays}d streak
            </span>
          </div>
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
              {SOUND_VOICE_OPTIONS.map(v => (
                <option key={v.id} value={v.id}>
                  {v.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Grouped Navigation (4 Studio Sections) */}
        <nav className="flex-1 overflow-y-auto space-y-3 pr-1">
          {NAV_GROUPS.map(group => (
            <div key={group.title} className="space-y-1">
              <div className="px-2 text-[10px] font-bold uppercase tracking-widest text-slate-500">
                {group.title}
              </div>
              {group.items.map(item => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-1.5 rounded-xl border border-transparent text-xs font-medium transition cursor-pointer ${
                      active
                        ? 'nav-active'
                        : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {item.id === 'metronome' && metroRunning && (
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    )}
                    {item.id === 'practice' && droneOn && (
                      <span className="w-2 h-2 rounded-full bg-fuchsia-400 animate-pulse" />
                    )}
                    {item.id === 'midi' && midiConnected && (
                      <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="text-[10px] text-slate-500 px-1 pt-2 border-t border-slate-800/80">
          100% Offline PWA &bull; Zero Cloud
        </div>
      </aside>

      {/* Mobile Top Header */}
      <header className="md:hidden flex items-center justify-between px-4 py-3 border-b border-cyan-500/15 bg-[#070b15]/95 backdrop-blur-md sticky top-0 z-30">
        <div className="flex items-center gap-2">
          <span className="text-base font-black tracking-widest neon-cyan">
            SONIC<span className="neon-violet">.OS</span>
          </span>
          <span className="text-[9px] px-1.5 py-0.5 rounded-full border border-amber-400/40 bg-amber-400/10 text-amber-300 font-mono">
            {practiceStreak.currentDays}d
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
        {updateReady && (
          <div className="mb-4 rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-cyan-100">
            <span>A newer version of SONIC.OS is ready offline!</span>
            <button
              onClick={() => window.location.reload()}
              className="btn-neon px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              Refresh Now
            </button>
          </div>
        )}

        <Suspense fallback={<ModuleFallback />}>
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
        </Suspense>
      </main>

      {/* Global Overlays */}
      <FloatingMetronome />
      <CommandPalette />

      {/* Mobile Bottom Scrollable Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#070b15]/95 backdrop-blur-md border-t border-cyan-500/20 flex overflow-x-auto px-1.5 py-1.5 gap-1">
        {ALL_NAV_ITEMS.map(item => {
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

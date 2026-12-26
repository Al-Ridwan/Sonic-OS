import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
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
  Search,
  X,
  Columns2,
  Wand2,
  Globe,
  Cpu,
  Wifi,
  Video,
  BarChart3,
  HardDrive,
  Home,
  Disc3,
  UserRound,
  AudioWaveform,
  ChevronDown,
  PanelLeftClose,
  PanelLeftOpen,
  Clock,
} from 'lucide-react';
import { SOUND_VOICE_OPTIONS, type SoundVoice } from './audio/synth';
import { CommandPalette } from './components/CommandPalette';
import { FloatingMetronome } from './components/FloatingMetronome';
import { ModuleErrorBoundary } from './components/ModuleErrorBoundary';
import { ReactiveStudioBackdrop } from './components/ReactiveStudioBackdrop';
import { StudioDialogHost } from './components/StudioDialogHost';
import { requestConfirm, showToast } from './components/studioDialogBus';
import { StudioTransportBar } from './components/StudioTransportBar';
import { SyncConflictPrompt } from './components/SyncConflictPrompt';
import { BeatGridOverlay } from './components/BeatGridOverlay';
import { ExportDock } from './components/ExportDock';
import { OnboardingTour } from './components/OnboardingTour';
import { MidiLearnHost } from './components/MidiLearnHost';
import { emitSyncApplied, SYNC_APPLIED_EVENT } from './sync/refresh';
import {
  decodeSharePayload,
  loadSnapshots,
  recallSnapshot,
  validateSharedSnapshot,
  type StudioSnapshot,
} from './studio/snapshots';
import { AppProvider, useMidi, useStudio, type AppTab } from './context/AppContext';

// Code-split all studio modules for fast initial load + offline PWA precaching
const StudioDashboardView = lazy(() =>
  import('./features/home/StudioDashboardView').then(m => ({ default: m.StudioDashboardView }))
);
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
const FxRackView = lazy(() =>
  import('./features/fxrack/FxRackView').then(m => ({ default: m.FxRackView }))
);
const TranscriberView = lazy(() =>
  import('./features/transcriber/TranscriberView').then(m => ({ default: m.TranscriberView }))
);
const SongDeconstructorView = lazy(() =>
  import('./features/deconstructor/SongDeconstructorView').then(m => ({
    default: m.SongDeconstructorView,
  }))
);
const MicrotonalView = lazy(() =>
  import('./features/microtonal/MicrotonalView').then(m => ({ default: m.MicrotonalView }))
);
const ResynthReelView = lazy(() =>
  import('./features/resynth/ResynthReelView').then(m => ({ default: m.ResynthReelView }))
);
const BandSyncView = lazy(() =>
  import('./features/bandsync/BandSyncView').then(m => ({ default: m.BandSyncView }))
);
const TelemetryGrooveView = lazy(() =>
  import('./features/telemetry/TelemetryGrooveView').then(m => ({ default: m.TelemetryGrooveView }))
);
const AiLabsView = lazy(() =>
  import('./features/ailabs/AiLabsView').then(m => ({ default: m.AiLabsView }))
);
const AiCoachView = lazy(() =>
  import('./features/aicoach/AiCoachView').then(m => ({ default: m.AiCoachView }))
);
const AcademyView = lazy(() =>
  import('./features/academy/AcademyView').then(m => ({ default: m.AcademyView }))
);
const DrumMachineView = lazy(() =>
  import('./features/drummachine/DrumMachineView').then(m => ({ default: m.DrumMachineView }))
);
const ProfileView = lazy(() =>
  import('./features/profile/ProfileView').then(m => ({ default: m.ProfileView }))
);
const SynthFxView = lazy(() =>
  import('./features/synthfx/SynthFxView').then(m => ({ default: m.SynthFxView }))
);
const TimingPracticeView = lazy(() =>
  import('./features/takes/TimingPracticeView').then(m => ({ default: m.TimingPracticeView }))
);
const SessionView = lazy(() =>
  import('./features/session/SessionView').then(m => ({ default: m.SessionView }))
);
const SnapshotsView = lazy(() =>
  import('./features/snapshots/SnapshotsView').then(m => ({ default: m.SnapshotsView }))
);
const ProgressionView = lazy(() =>
  import('./features/progression/ProgressionView').then(m => ({ default: m.ProgressionView }))
);
const MidiLearnView = lazy(() =>
  import('./features/midilearn/MidiLearnView').then(m => ({ default: m.MidiLearnView }))
);

interface NavItem {
  id: AppTab;
  label: string;
  short: string;
  icon: React.FC<{ className?: string }>;
  section?: string;
}

interface NavGroup {
  id: string;
  title: string;
  shortTitle: string;
  icon: React.FC<{ className?: string }>;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    id: 'play',
    title: 'Play & Stage',
    shortTitle: 'Play',
    icon: Activity,
    items: [
      { id: 'home', label: 'Studio Cockpit (Home)', short: 'Home', icon: Home },
      { id: 'tuner', label: 'Tuner & Live Chord', short: 'Tuner', icon: Activity },
      { id: 'drummachine', label: 'Drum Machine & Pads', short: 'Drums', icon: Disc3 },
      { id: 'synthfx', label: 'Synth & Studio FX', short: 'Synth', icon: AudioWaveform },
      { id: 'fxrack', label: 'FX Pedalboard & 3D', short: 'FX', icon: Cpu },
      { id: 'songbook', label: 'Songbook & Stage', short: 'Songs', icon: FileText },
      { id: 'bandsync', label: 'Band Mesh & SysEx', short: 'Mesh', icon: Wifi },
    ],
  },
  {
    id: 'practice',
    title: 'Academy & Practice',
    shortTitle: 'Learn',
    icon: GraduationCap,
    items: [
      { id: 'academy', label: 'Music Academy (10 Labs)', short: 'Academy', icon: GraduationCap },
      { id: 'kalimba', label: 'Kalimba Studio & Coach', short: 'Kalimba', icon: Sparkles },
      { id: 'midi', label: 'Learn Piano & MIDI', short: 'Piano', icon: GraduationCap },
      { id: 'trainer', label: 'Note Trainer (88-Key)', short: 'Train', icon: Target },
      { id: 'practice', label: 'Ear & Drone Pad', short: 'Ear', icon: Headphones },
      { id: 'metronome', label: 'Metronome Lab', short: 'Metro', icon: Timer },
      { id: 'takes', label: 'Timing Practice Takes', short: 'Takes', icon: Target },
      { id: 'telemetry', label: 'Groove & Telemetry Lab', short: 'Groove', icon: BarChart3 },
      { id: 'slowdowner', label: 'Audio Slowdowner & Stems', short: 'Stems', icon: Gauge },
    ],
  },
  {
    id: 'theory',
    title: 'Chords & Theory',
    shortTitle: 'Theory',
    icon: Music,
    items: [
      { id: 'chords', label: 'Chord Dictionary', short: 'Chords', icon: Music },
      { id: 'chordbook', label: 'Chord Book & 30 Songs', short: 'Book', icon: BookHeart },
      { id: 'circle', label: 'Circle of Fifths', short: 'Circle', icon: Compass },
      { id: 'scales', label: 'Scale Dictionary', short: 'Scales', icon: Sliders },
      { id: 'transposer', label: 'Transposer & Band', short: 'Band', icon: ArrowLeftRight },
      { id: 'microtonal', label: 'Microtonal & .SCL', short: 'Micro', icon: Globe },
      { id: 'reference', label: 'Theory Guide', short: 'Theory', icon: BookMarked },
    ],
  },
  {
    id: 'create',
    title: 'Create & Record',
    shortTitle: 'Create',
    icon: Layers,
    items: [
      { id: 'looper', label: '4-Track Looper', short: 'Looper', icon: Disc },
      { id: 'songwriter', label: 'Songwriter & MIDI', short: 'Write', icon: Layers },
      { id: 'progression', label: 'Progression Builder', short: 'Prog', icon: Music },
      { id: 'session', label: 'Session Recorder', short: 'Session', icon: Disc },
      { id: 'transcriber', label: 'Audio→MIDI & TAB', short: 'TAB', icon: Wand2 },
      { id: 'resynth', label: 'Resynth & Riff Reel', short: 'Reel', icon: Video },
    ],
  },
  {
    id: 'deconstruct',
    title: 'Song Deconstructor',
    shortTitle: 'Analyze',
    icon: AudioWaveform,
    items: [
      { id: 'deconstructor', label: 'Song Deconstructor', short: 'Analyze', icon: AudioWaveform },
    ],
  },
  {
    id: 'studiolab',
    title: 'AI & Studio Lab',
    shortTitle: 'AI & Lab',
    icon: Sparkles,
    items: [
      { id: 'aicoach', label: 'AI Coach & Songwriter', short: 'Coach', icon: Sparkles },
      { id: 'ailabs', label: 'Waterfall, Cam & AI Hub', short: 'AI Hub', icon: HardDrive },
      { id: 'snapshots', label: 'Studio Snapshots', short: 'Snaps', icon: HardDrive },
      { id: 'midilearn', label: 'MIDI Learn', short: 'Learn', icon: Sliders },
      { id: 'profile', label: 'Profile & Cloud Sync', short: 'Profile', icon: UserRound },
    ],
  },
];

// Audio-active modules stay mounted once visited so switching tabs never kills loops/beats/playback
const PERSISTENT_AUDIO_TABS: AppTab[] = ['looper', 'slowdowner', 'songwriter', 'drummachine', 'deconstructor'];

const renderModuleView = (tab: AppTab) => {
  switch (tab) {
    case 'home':
      return <StudioDashboardView />;
    case 'tuner':
      return <TunerView />;
    case 'chords':
      return <ChordDictionaryView />;
    case 'chordbook':
      return <ChordBookView />;
    case 'transposer':
      return <TransposerView />;
    case 'circle':
      return <CircleView />;
    case 'scales':
      return <ScaleDictionaryView />;
    case 'metronome':
      return <MetronomeView />;
    case 'looper':
      return <LooperView />;
    case 'songwriter':
      return <SongwriterView />;
    case 'slowdowner':
      return <SlowdownerView />;
    case 'midi':
      return <PianoCoachView />;
    case 'kalimba':
      return <KalimbaView />;
    case 'trainer':
      return <TrainerView />;
    case 'practice':
      return <PracticeView />;
    case 'reference':
      return <ReferenceView />;
    case 'songbook':
      return <SongbookView />;
    case 'fxrack':
      return <FxRackView />;
    case 'transcriber':
      return <TranscriberView />;
    case 'microtonal':
      return <MicrotonalView />;
    case 'resynth':
      return <ResynthReelView />;
    case 'bandsync':
      return <BandSyncView />;
    case 'telemetry':
      return <TelemetryGrooveView />;
    case 'ailabs':
      return <AiLabsView />;
    case 'aicoach':
      return <AiCoachView />;
    case 'academy':
      return <AcademyView />;
    case 'drummachine':
      return <DrumMachineView />;
    case 'profile':
      return <ProfileView />;
    case 'synthfx':
      return <SynthFxView />;
    case 'takes':
      return <TimingPracticeView />;
    case 'session':
      return <SessionView />;
    case 'snapshots':
      return <SnapshotsView />;
    case 'progression':
      return <ProgressionView />;
    case 'midilearn':
      return <MidiLearnView />;
    case 'deconstructor':
      return <SongDeconstructorView />;
  }
};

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
    toggleMetronome,
    droneOn,
    toggleDrone,
    practiceStreak,
  } = useStudio();
  const { midiConnected } = useMidi();

  const [updateReady, setUpdateReady] = useState(false);
  const [syncEpoch, setSyncEpoch] = useState(0);
  const [beatGridOpen, setBeatGridOpen] = useState(false);
  const [mobileGroupId, setMobileGroupId] = useState<string | null>(null);
  const [splitTab, setSplitTab] = useState<AppTab | null>(null);
  const [visitedPersistent, setVisitedPersistent] = useState<Set<AppTab>>(() => new Set());
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('sonic-os-sidebar-collapsed-v1') === '1';
    } catch {
      return false;
    }
  });
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [recentTabs, setRecentTabs] = useState<AppTab[]>(() => {
    try {
      const raw = localStorage.getItem('sonic-os-recent-tabs-v1');
      const parsed = raw ? (JSON.parse(raw) as AppTab[]) : [];
      return Array.isArray(parsed) ? parsed.slice(0, 4) : [];
    } catch {
      return [];
    }
  });
  const drawerTouchStartY = useRef<number | null>(null);
  const waitingSwRef = useRef<ServiceWorker | null>(null);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('sonic-os-sidebar-collapsed-v1', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  const toggleNavGroup = (groupId: string) => {
    setCollapsedGroups(prev => ({ ...prev, [groupId]: !prev[groupId] }));
  };

  useEffect(() => {
    if (activeTab === 'home') return;
    setRecentTabs(prev => {
      const next = [activeTab, ...prev.filter(t => t !== activeTab)].slice(0, 4);
      try {
        localStorage.setItem('sonic-os-recent-tabs-v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, [activeTab]);

  const toggleSplitView = () => {
    setSplitTab(prev => (prev ? null : activeTab === 'chords' ? 'scales' : 'chords'));
  };

  useEffect(() => {
    const onSyncApplied = () => setSyncEpoch(n => n + 1);
    window.addEventListener(SYNC_APPLIED_EVENT, onSyncApplied);
    return () => window.removeEventListener(SYNC_APPLIED_EVENT, onSyncApplied);
  }, []);

  useEffect(() => {
    const raw = window.location.hash.split('share=')[1];
    if (!raw) return;
    // Strip ?share=... immediately so reloading never loops
    const cleanHash = window.location.hash.split('?')[0] || '#/home';
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${cleanHash}`);
    void requestConfirm({
      title: 'Restore Shared Studio Snapshot?',
      message: 'This link contains shared synth, mixer, and beat settings. Your private songbook will not be overwritten.',
      confirmLabel: 'Restore Snapshot',
    }).then(ok => {
      if (!ok) return;
      const payload = decodeSharePayload<{ snapshot?: StudioSnapshot }>(raw);
      const validSnap = validateSharedSnapshot(payload?.snapshot);
      if (!validSnap) {
        showToast('Shared snapshot link was invalid or too large.', 'danger');
        return;
      }
      try {
        const existing = loadSnapshots().filter(s => s.id !== validSnap.id);
        localStorage.setItem('sonic-os-studio-snapshots-v1', JSON.stringify([validSnap, ...existing]));
      } catch {
        // ignore quota overflow
      }
      recallSnapshot(validSnap.id);
      emitSyncApplied();
      showToast(`Restored snapshot "${validSnap.name}".`, 'success');
    });
  }, []);

  // Global Hands-Free Stage Hotkeys (Alt+M Metronome, Alt+D Drone, Alt+S Split Workbench)
  useEffect(() => {
    const onHotkey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const k = e.key.toLowerCase();
      if (k === 'm') {
        e.preventDefault();
        toggleMetronome();
      } else if (k === 'd') {
        e.preventDefault();
        toggleDrone();
      } else if (k === 's') {
        e.preventDefault();
        setSplitTab(prev => (prev ? null : activeTab === 'chords' ? 'scales' : 'chords'));
      }
    };
    window.addEventListener('keydown', onHotkey);
    return () => window.removeEventListener('keydown', onHotkey);
  }, [toggleMetronome, toggleDrone, activeTab]);

  const unloadPersistentTab = (tabId: AppTab, label: string) => {
    setVisitedPersistent(prev => {
      if (!prev.has(tabId)) return prev;
      const next = new Set(prev);
      next.delete(tabId);
      return next;
    });
    showToast(`Unloaded ${label} from memory.`, 'info');
  };

  // Track visited audio-active tabs so they stay mounted in the background once opened
  useEffect(() => {
    if (PERSISTENT_AUDIO_TABS.includes(activeTab)) {
      setVisitedPersistent(prev => {
        if (prev.has(activeTab)) return prev;
        const next = new Set(prev);
        next.add(activeTab);
        return next;
      });
    }
  }, [activeTab]);

  // Detect new PWA Service Worker updates and activate cleanly via SKIP_WAITING
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let reloaded = false;
    const onControllerChange = () => {
      if (!reloaded && waitingSwRef.current) {
        reloaded = true;
        window.location.reload();
      }
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    navigator.serviceWorker.getRegistration?.().then(reg => {
      if (!reg) return;
      if (reg.waiting) {
        waitingSwRef.current = reg.waiting;
        setUpdateReady(true);
      }
      reg.addEventListener('updatefound', () => {
        const sw = reg.installing;
        if (!sw) return;
        sw.addEventListener('statechange', () => {
          if (sw.state === 'installed' && navigator.serviceWorker.controller) {
            waitingSwRef.current = sw;
            setUpdateReady(true);
          }
        });
      });
    });
    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  const handleApplyPwaUpdate = () => {
    if (waitingSwRef.current) {
      waitingSwRef.current.postMessage({ type: 'SKIP_WAITING' });
      window.setTimeout(() => window.location.reload(), 400);
    } else {
      window.location.reload();
    }
  };

  const openCommandPalette = () => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }));
  };

  const activeGroupId =
    NAV_GROUPS.find(g => g.items.some(i => i.id === activeTab))?.id ?? 'play';
  const openMobileGroup = NAV_GROUPS.find(g => g.id === mobileGroupId) ?? null;

  return (
    <div className="min-h-screen flex flex-col md:flex-row relative">
      {/* Live 60fps Beat-Reactive Aurora & Perspective Synth Grid Backdrop */}
      <ReactiveStudioBackdrop />

      {/* Desktop Sidebar (Collapsible full 256px or compact 72px icon rail) */}
      <aside
        className={`hidden md:flex shrink-0 flex-col border-r sonic-chrome backdrop-blur-md gap-3 sticky top-0 h-screen transition-all duration-200 ${
          sidebarCollapsed ? 'md:w-[74px] p-2.5 items-center' : 'md:w-64 p-4'
        }`}
      >
        <div className={`flex items-center w-full ${sidebarCollapsed ? 'flex-col gap-2' : 'justify-between px-1'}`}>
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded-lg"
            title="Go to Studio Cockpit Dashboard"
          >
            {sidebarCollapsed ? (
              <div className="text-sm font-black tracking-tight neon-cyan group-hover:opacity-85 transition">
                S<span className="neon-violet">.OS</span>
              </div>
            ) : (
              <>
                <div className="text-lg font-black tracking-widest neon-cyan group-hover:opacity-85 transition">
                  SONIC<span className="neon-violet">.OS</span>
                </div>
                <div className="text-[10px] uppercase tracking-widest text-slate-400">
                  {ALL_NAV_ITEMS.length} Pro Studio Tools
                </div>
              </>
            )}
          </button>

          <div className="flex items-center gap-1.5">
            {!sidebarCollapsed && (
              <span
                className="text-[10px] px-2 py-0.5 rounded-full border border-amber-400/35 bg-amber-500/10 text-amber-300 font-mono flex items-center gap-1"
                title={`Daily Practice Streak (${practiceStreak.totalSessions} total sessions)`}
              >
                <Flame className="w-2.5 h-2.5" />
                {practiceStreak.currentDays}d
              </span>
            )}
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar for Wide Instruments'}
              aria-label={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
              className="p-1.5 rounded-lg border border-slate-700/80 bg-black/40 text-slate-300 hover:text-cyan-300 hover:border-cyan-400/50 transition cursor-pointer"
            >
              {sidebarCollapsed ? <PanelLeftOpen className="w-3.5 h-3.5" /> : <PanelLeftClose className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Synced Instrument Mode & Global Sound Voice */}
        {!sidebarCollapsed && (
          <div className="glass-subtle rounded-xl p-2 space-y-2 w-full">
            <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-slate-400 px-1">
              <span>View Mode</span>
              <button
                onClick={openCommandPalette}
                className="font-mono text-cyan-400 hover:text-cyan-200 cursor-pointer"
              >
                Ctrl+K
              </button>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => setInstrument('guitar')}
                className={`py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                  instrument === 'guitar' ? 'pill-active' : 'border-slate-700/80 text-slate-300'
                }`}
              >
                Guitar
              </button>
              <button
                onClick={() => setInstrument('piano')}
                className={`py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                  instrument === 'piano' ? 'pill-active' : 'border-slate-700/80 text-slate-300'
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
            <button
              onClick={toggleSplitView}
              className={`w-full py-1.5 px-2 rounded-lg text-xs font-semibold border flex items-center justify-center gap-1.5 cursor-pointer transition ${
                splitTab
                  ? 'pill-active'
                  : 'border-slate-700/80 text-slate-300 hover:border-cyan-500/40'
              }`}
              title="Pin two studio modules side-by-side (Alt+S)"
            >
              <Columns2 className="w-3.5 h-3.5" />
              {splitTab ? 'Close Split View' : 'Split Workbench (Alt+S)'}
            </button>
          </div>
        )}

        {/* Recent Tools Quick Strip */}
        {!sidebarCollapsed && recentTabs.length > 0 && (
          <div className="w-full space-y-1">
            <div className="px-2 text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center gap-1">
              <Clock className="w-2.5 h-2.5 text-cyan-400" />
              Recent
            </div>
            <div className="flex flex-wrap gap-1 px-1">
              {recentTabs.map(tabId => {
                const navItem = ALL_NAV_ITEMS.find(i => i.id === tabId);
                if (!navItem) return null;
                return (
                  <button
                    key={tabId}
                    onClick={() => setActiveTab(tabId)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition cursor-pointer ${
                      activeTab === tabId
                        ? 'pill-active'
                        : 'border-slate-800 bg-black/40 text-slate-300 hover:border-cyan-400/50 hover:text-white'
                    }`}
                  >
                    {navItem.short}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Collapsible Grouped Navigation (5 Studio Sections) */}
        <nav className="flex-1 w-full overflow-y-auto space-y-2.5 pr-0.5">
          {NAV_GROUPS.map(group => {
            const isGroupOpen =
              sidebarCollapsed || group.id === activeGroupId || !collapsedGroups[group.id];
            return (
              <div key={group.id} className="space-y-1">
                {!sidebarCollapsed && (
                  <button
                    type="button"
                    onClick={() => toggleNavGroup(group.id)}
                    className="w-full flex items-center justify-between px-2 py-1 rounded-lg text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-cyan-300 transition cursor-pointer"
                  >
                    <span>{group.title}</span>
                    <ChevronDown
                      className={`w-3 h-3 transition-transform duration-150 ${
                        isGroupOpen ? 'rotate-0' : '-rotate-90'
                      }`}
                    />
                  </button>
                )}
                {isGroupOpen &&
                  group.items.map((item, idx) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    const showSection =
                      !sidebarCollapsed &&
                      Boolean(item.section && item.section !== group.items[idx - 1]?.section);
                    return (
                      <React.Fragment key={item.id}>
                        {showSection ? (
                          <div className="px-2 pt-2 text-[10px] font-bold uppercase tracking-widest text-cyan-400/85">
                            {item.section}
                          </div>
                        ) : null}
                        <button
                          onClick={() => setActiveTab(item.id)}
                          title={item.label}
                          className={`w-full flex items-center rounded-xl border border-transparent text-xs font-medium transition cursor-pointer ${
                            sidebarCollapsed
                              ? 'justify-center p-2.5'
                              : 'justify-between px-3 py-1.5'
                          } ${
                            active
                              ? 'nav-active'
                              : 'text-slate-300 hover:bg-slate-800/50 hover:text-white'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon className="w-4 h-4 shrink-0" />
                            {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                          </span>
                          {!sidebarCollapsed && item.id === 'metronome' && metroRunning && (
                            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                          )}
                          {!sidebarCollapsed && item.id === 'practice' && droneOn && (
                            <span className="w-2 h-2 rounded-full bg-fuchsia-400 animate-pulse" />
                          )}
                          {!sidebarCollapsed && item.id === 'midi' && midiConnected && (
                            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                          )}
                          {!sidebarCollapsed &&
                            PERSISTENT_AUDIO_TABS.includes(item.id) &&
                            visitedPersistent.has(item.id) &&
                            !active && (
                              <span
                                role="button"
                                tabIndex={0}
                                onClick={e => {
                                  e.stopPropagation();
                                  unloadPersistentTab(item.id, item.label);
                                }}
                                onKeyDown={e => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    unloadPersistentTab(item.id, item.label);
                                  }
                                }}
                                title={`Unload ${item.label} from memory`}
                                aria-label={`Unload ${item.label} from memory`}
                                className="p-0.5 rounded hover:bg-rose-500/20 text-slate-500 hover:text-rose-300 transition shrink-0"
                              >
                                <X className="w-3 h-3" />
                              </span>
                            )}
                        </button>
                      </React.Fragment>
                    );
                  })}
              </div>
            );
          })}
        </nav>

        {!sidebarCollapsed && (
          <div className="text-[10px] text-slate-400 px-1 pt-2 border-t border-slate-800/80 w-full">
            Offline-First PWA &bull; Optional Cloud Sync
          </div>
        )}
      </aside>

      {/* Mobile Top Header (with iOS Dynamic Island safe-area clearance + Command Search + Sound Voice) */}
      <header className="md:hidden flex items-center justify-between gap-2 pt-[calc(0.625rem+env(safe-area-inset-top))] pb-2.5 pl-[calc(0.75rem+env(safe-area-inset-left))] pr-[calc(0.75rem+env(safe-area-inset-right))] border-b sonic-chrome backdrop-blur-md sticky top-0 z-30">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('home');
              setMobileGroupId(null);
            }}
            className="text-sm font-black tracking-widest neon-cyan active:scale-95 transition cursor-pointer"
            title="Go to Studio Cockpit Dashboard"
          >
            SONIC<span className="neon-violet">.OS</span>
          </button>
          <span className="text-[9px] px-1.5 py-0.5 rounded-full border border-amber-400/40 bg-amber-400/10 text-amber-300 font-mono">
            {practiceStreak.currentDays}d
          </span>
        </div>

        <div className="flex items-center gap-1.5 min-w-0">
          <select
            aria-label="Playback Sound"
            value={soundVoice}
            onChange={e => setSoundVoice(e.target.value as SoundVoice)}
            className="max-w-[118px] truncate bg-[#060912] border border-cyan-500/30 rounded-lg px-1.5 py-1 text-[11px] text-cyan-200 outline-none"
          >
            {SOUND_VOICE_OPTIONS.map(v => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>

          <button
            onClick={() => setInstrument(instrument === 'guitar' ? 'piano' : 'guitar')}
            className="px-2 py-1 rounded-lg text-[11px] font-semibold border pill-active shrink-0"
            title="Toggle Guitar / Piano View"
          >
            {instrument === 'guitar' ? 'Gtr' : 'Pno'}
          </button>

          <button
            onClick={openCommandPalette}
            aria-label="Open Command Search"
            className="p-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 text-cyan-300 shrink-0"
          >
            <Search className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 min-w-0 p-4 md:p-6 pb-36 md:pb-24 w-full mx-auto ${
          splitTab ? 'max-w-[1640px]' : 'max-w-6xl'
        }`}
      >
        <StudioTransportBar />

        {updateReady && (
          <div className="mb-4 rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-cyan-100">
            <span>A newer version of SONIC.OS is ready offline!</span>
            <button
              onClick={handleApplyPwaUpdate}
              className="btn-neon px-3 py-1 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              Refresh Now
            </button>
          </div>
        )}

        <div className={splitTab ? 'grid grid-cols-1 xl:grid-cols-2 gap-5 items-start' : ''}>
          <div className="min-w-0">
            {/* Each Persistent Audio-Active Module has its own isolated ErrorBoundary */}
            <Suspense fallback={<ModuleFallback />}>
              {visitedPersistent.has('looper') && (
                <div className={activeTab === 'looper' ? 'block' : 'hidden'}>
                  <ModuleErrorBoundary resetKey="looper">
                    <LooperView />
                  </ModuleErrorBoundary>
                </div>
              )}
              {visitedPersistent.has('slowdowner') && (
                <div className={activeTab === 'slowdowner' ? 'block' : 'hidden'}>
                  <ModuleErrorBoundary resetKey="slowdowner">
                    <SlowdownerView />
                  </ModuleErrorBoundary>
                </div>
              )}
              {visitedPersistent.has('songwriter') && (
                <div className={activeTab === 'songwriter' ? 'block' : 'hidden'}>
                  <ModuleErrorBoundary resetKey="songwriter">
                    <SongwriterView />
                  </ModuleErrorBoundary>
                </div>
              )}
              {visitedPersistent.has('drummachine') && (
                <div className={activeTab === 'drummachine' ? 'block' : 'hidden'}>
                  <ModuleErrorBoundary resetKey="drummachine">
                    <DrumMachineView />
                  </ModuleErrorBoundary>
                </div>
              )}
              {visitedPersistent.has('deconstructor') && (
                <div className={activeTab === 'deconstructor' ? 'block' : 'hidden'}>
                  <ModuleErrorBoundary resetKey="deconstructor">
                    <SongDeconstructorView />
                  </ModuleErrorBoundary>
                </div>
              )}

              {/* Standard On-Demand Modules */}
              {!PERSISTENT_AUDIO_TABS.includes(activeTab) && (
                <ModuleErrorBoundary resetKey={activeTab}>
                  <div key={`${activeTab}-${syncEpoch}`} className="panel-enter">
                    {renderModuleView(activeTab)}
                  </div>
                </ModuleErrorBoundary>
              )}
            </Suspense>
          </div>

          {/* Secondary Dual-Pane Workbench Slot (Desktop / Wide Tablet) */}
          {splitTab && (
            <div className="hidden xl:block min-w-0 border-l border-cyan-500/20 pl-5 space-y-3">
              <div className="glass-subtle rounded-xl px-3 py-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-cyan-300 font-semibold">
                  <Columns2 className="w-3.5 h-3.5" />
                  <span>Pinned Pane:</span>
                  <select
                    value={splitTab}
                    onChange={e => setSplitTab(e.target.value as AppTab)}
                    className="bg-[#060912] border border-cyan-500/35 rounded-lg px-2 py-1 text-xs text-white outline-none"
                  >
                    {ALL_NAV_ITEMS.filter(
                      i => i.id !== activeTab && !PERSISTENT_AUDIO_TABS.includes(i.id)
                    ).map(i => (
                      <option key={i.id} value={i.id}>
                        {i.label}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  onClick={() => setSplitTab(null)}
                  className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer"
                  title="Close Split Pane"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <ModuleErrorBoundary resetKey={`split-${splitTab}`}>
                <Suspense fallback={<ModuleFallback />}>
                  {renderModuleView(splitTab)}
                </Suspense>
              </ModuleErrorBoundary>
            </div>
          )}
        </div>
      </main>

      {/* Global Overlays */}
      <StudioDialogHost />
      <FloatingMetronome />
      <CommandPalette />
      <SyncConflictPrompt />
      <ExportDock />
      <OnboardingTour />
      <MidiLearnHost />
      <BeatGridOverlay open={beatGridOpen} onClose={() => setBeatGridOpen(false)} />
      <button
        onClick={() => setBeatGridOpen(o => !o)}
        className="fixed bottom-[5.75rem] md:bottom-4 right-[5.75rem] z-40 glass rounded-full px-3 py-2 text-[11px] text-cyan-200 border border-cyan-500/35 cursor-pointer"
      >
        Beat Grid
      </button>

      {/* Mobile Floating Group Picker Drawer (swipe down to dismiss, sits strictly above bottom dock) */}
      {openMobileGroup && (
        <div
          className="md:hidden fixed inset-0 z-[75] bg-black/65 backdrop-blur-[2px] flex items-end"
          onClick={() => setMobileGroupId(null)}
        >
          <div
            className="drawer-enter w-full bg-[#090f1e] border-t border-cyan-500/40 rounded-t-2xl p-4 pb-[calc(5.25rem+env(safe-area-inset-bottom))] space-y-3 shadow-2xl"
            onClick={e => e.stopPropagation()}
            onTouchStart={e => {
              drawerTouchStartY.current = e.touches[0]?.clientY ?? null;
            }}
            onTouchEnd={e => {
              const startY = drawerTouchStartY.current;
              const endY = e.changedTouches[0]?.clientY ?? null;
              drawerTouchStartY.current = null;
              if (startY !== null && endY !== null && endY - startY > 60) {
                setMobileGroupId(null);
              }
            }}
          >
            {/* Swipe Handle */}
            <div className="w-10 h-1 rounded-full bg-slate-600/80 mx-auto -mt-1 mb-1" />
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-widest text-cyan-300">
                {openMobileGroup.title}
              </span>
              <button
                onClick={() => setMobileGroupId(null)}
                aria-label="Close drawer"
                className="touch-target p-2 rounded-lg text-slate-300 hover:text-white flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2 max-h-[60vh] overflow-y-auto">
              {openMobileGroup.items.map((item, idx) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                const showSection = Boolean(item.section && item.section !== openMobileGroup.items[idx - 1]?.section);
                return (
                  <React.Fragment key={item.id}>
                    {showSection ? (
                      <div className="col-span-2 pt-1 text-[10px] font-bold uppercase tracking-widest text-cyan-400/85">
                        {item.section}
                      </div>
                    ) : null}
                    <button
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileGroupId(null);
                      }}
                      className={`touch-target flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold text-left ${
                        active
                          ? 'nav-active'
                          : 'border-slate-800 bg-slate-900/70 text-slate-200'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  </React.Fragment>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile 6-Group Bottom Dock */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-[72] sonic-chrome border-t grid grid-cols-6 px-1 pt-1.5 pb-[calc(0.375rem+env(safe-area-inset-bottom))] gap-0.5">
        {NAV_GROUPS.map(group => {
          const Icon = group.icon;
          const isGroupActive = activeGroupId === group.id;
          const isDrawerOpen = mobileGroupId === group.id;
          return (
            <button
              key={group.id}
              onClick={() => {
                if (group.items.length === 1) {
                  setActiveTab(group.items[0].id);
                  setMobileGroupId(null);
                } else {
                  setMobileGroupId(isDrawerOpen ? null : group.id);
                }
              }}
              className={`min-h-[44px] py-1.5 rounded-xl border border-transparent flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
                isGroupActive || isDrawerOpen ? 'nav-active' : 'text-slate-300'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span className="truncate max-w-full px-0.5">{group.shortTitle}</span>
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

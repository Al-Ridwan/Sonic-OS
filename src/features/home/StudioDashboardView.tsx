import React, { useState } from 'react';
import {
  Activity,
  Sparkles,
  GraduationCap,
  Music,
  BookHeart,
  Gauge,
  Cpu,
  Disc,
  FileText,
  Wand2,
  Wifi,
  Video,
  Flame,
  ArrowUpRight,
  Volume2,
  Disc3,
} from 'lucide-react';
import { playChordAudio, playKalimbaNotes } from '../../audio/synth';
import { Button, Panel } from '../../components/ui';
import { useStudio, type AppTab } from '../../context/AppContext';
import { useSyncRefresh } from '../../sync/refresh';

interface LaunchCard {
  tab: AppTab;
  title: string;
  subtitle: string;
  badge: string;
  accent: string;
  icon: React.FC<{ className?: string }>;
}

const FLAGSHIP_TOOLS: LaunchCard[] = [
  {
    tab: 'tuner',
    title: 'Tuner & Live Chord',
    subtitle: 'YIN strobe tuner, spectrum & live chord ID',
    badge: '9 Tunings',
    accent: 'from-cyan-500/25 to-blue-500/10 border-cyan-400/40',
    icon: Activity,
  },
  {
    tab: 'kalimba',
    title: 'Kalimba Studio & Coach',
    subtitle: '17/21-key board, 20 lessons, 25 KTabs & mic verify',
    badge: '45 Pieces',
    accent: 'from-emerald-500/25 to-teal-500/10 border-emerald-400/40',
    icon: Sparkles,
  },
  {
    tab: 'midi',
    title: 'Learn Piano & MIDI',
    subtitle: '6-tier 24-lesson conservatory on full 88 keys',
    badge: '88-Key MIDI',
    accent: 'from-fuchsia-500/25 to-purple-500/10 border-fuchsia-400/40',
    icon: GraduationCap,
  },
  {
    tab: 'chords',
    title: 'Chord Dictionary',
    subtitle: '480 chords, 1,440+ voicings & reverse finder',
    badge: '40 Qualities',
    accent: 'from-sky-500/25 to-indigo-500/10 border-sky-400/40',
    icon: Music,
  },
  {
    tab: 'slowdowner',
    title: '4-Stem Isolator & Slowdowner',
    subtitle: 'Real-time vocal/bass/guitar stems + chord scan',
    badge: '4-Stem DSP',
    accent: 'from-amber-500/25 to-orange-500/10 border-amber-400/40',
    icon: Gauge,
  },
  {
    tab: 'fxrack',
    title: 'FX Pedalboard & 3D Room',
    subtitle: 'Overdrive, Chorus, Convolver IR & HRTF panner',
    badge: 'Live Rig',
    accent: 'from-rose-500/25 to-pink-500/10 border-rose-400/40',
    icon: Cpu,
  },
  {
    tab: 'looper',
    title: '4-Track Riff Looper',
    subtitle: 'Quantized overdubbing, live mix & WAV export',
    badge: '4 Tracks',
    accent: 'from-violet-500/25 to-fuchsia-500/10 border-violet-400/40',
    icon: Disc,
  },
  {
    tab: 'songbook',
    title: 'OLED Songbook & Stage',
    subtitle: 'Pure black stage mode, beat strobe & transpose',
    badge: '30 Songs',
    accent: 'from-teal-500/25 to-emerald-500/10 border-teal-400/40',
    icon: FileText,
  },
];

const QUICK_PRO_LABS: { tab: AppTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { tab: 'drummachine', label: 'Drum Machine & Beat Pads', icon: Disc3 },
  { tab: 'chordbook', label: 'Chord Book & 30 Songs', icon: BookHeart },
  { tab: 'transcriber', label: 'Audio→MIDI & TAB', icon: Wand2 },
  { tab: 'resynth', label: 'Granular Resynth & Riff Reel', icon: Video },
  { tab: 'bandsync', label: 'WebRTC Band Mesh & SysEx', icon: Wifi },
  { tab: 'synthfx', label: 'Synth & Studio FX', icon: Cpu },
  { tab: 'progression', label: 'Progression Builder', icon: Music },
  { tab: 'session', label: 'Session Recorder', icon: Disc },
  { tab: 'takes', label: 'Timing Practice', icon: Gauge },
  { tab: 'snapshots', label: 'Studio Snapshots', icon: FileText },
  { tab: 'midilearn', label: 'MIDI Learn', icon: Sparkles },
];

const INSTANT_PADS: { label: string; sub: string; midis: number[]; kalimba?: boolean }[] = [
  { label: 'Cmaj9', sub: 'Lush Neo-Soul', midis: [48, 52, 55, 59, 62] },
  { label: 'Am9', sub: 'Dreamy Minor', midis: [45, 52, 55, 59, 60] },
  { label: 'Fmaj7', sub: 'Warm Lift', midis: [41, 48, 52, 57, 60] },
  { label: 'G13', sub: 'Jazz Resolve', midis: [43, 53, 59, 64, 67] },
  { label: 'Kalimba Chime', sub: '1–3–5–1• Sweep', midis: [60, 64, 67, 72], kalimba: true },
];

function readCount(key: string): number {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

export const StudioDashboardView: React.FC = () => {
  const { setActiveTab, instrument, bpm, practiceStreak, store } = useStudio();
  const [, setSyncTick] = useState(0);

  useSyncRefresh(() => {
    setSyncTick(n => n + 1);
  });

  const pianoDone = readCount('sonic-os-piano-mastery-v1');
  const kalimbaDone = readCount('sonic-os-kalimba-mastery-v1');
  const stats = {
    pianoPct: Math.min(100, Math.round((pianoDone / 24) * 100)),
    kalimbaPct: Math.min(100, Math.round((kalimbaDone / 20) * 100)),
    pianoDone,
    kalimbaDone,
    songsCount: store.songs.length,
  };

  return (
    <div className="space-y-6">
      {/* HERO COCKPIT BANNER */}
      <div className="glass-hero rounded-3xl p-6 md:p-8 relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-cyan-400/40 bg-cyan-500/10 text-[11px] font-mono text-cyan-200">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              SONIC.OS PRO WORKSTATION &bull; 31 OFFLINE MODULES &bull; ZERO CLOUD
            </div>
            <h1 className="text-3xl md:text-5xl font-black tracking-tight text-white">
              Your Musical{' '}
              <span className="neon-cyan">Command</span>{' '}
              <span className="neon-violet">Cockpit</span>
            </h1>
            <p className="text-xs md:text-sm text-slate-300 leading-relaxed">
              Tune, isolate stems, jam through a live 3D FX rig, master Piano &amp; Kalimba, or
              perform on stage in pure OLED black — everything runs natively in your browser with
              zero latency and zero internet.
            </p>
          </div>

          {/* Live Mastery Telemetry Rings */}
          <div className="grid grid-cols-3 gap-3 shrink-0">
            <div className="rounded-2xl bg-black/50 border border-amber-400/35 px-4 py-3 text-center">
              <Flame className="w-5 h-5 text-amber-400 mx-auto mb-1" />
              <div className="text-2xl font-black font-mono text-white">
                {practiceStreak.currentDays}d
              </div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Streak</div>
            </div>
            <button
              onClick={() => setActiveTab('midi')}
              className="rounded-2xl bg-black/50 border border-fuchsia-400/35 hover:border-fuchsia-400 px-4 py-3 text-center transition cursor-pointer"
            >
              <div className="text-2xl font-black font-mono text-fuchsia-300">
                {stats.pianoPct}%
              </div>
              <div className="text-[10px] font-mono text-slate-300">{stats.pianoDone}/24</div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Piano</div>
            </button>
            <button
              onClick={() => setActiveTab('kalimba')}
              className="rounded-2xl bg-black/50 border border-emerald-400/35 hover:border-emerald-400 px-4 py-3 text-center transition cursor-pointer"
            >
              <div className="text-2xl font-black font-mono text-emerald-300">
                {stats.kalimbaPct}%
              </div>
              <div className="text-[10px] font-mono text-slate-300">{stats.kalimbaDone}/20</div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Kalimba</div>
            </button>
          </div>
        </div>

        {/* Instant Soundcheck Chord Pads */}
        <div className="relative z-10 mt-6 pt-5 border-t border-white/10 space-y-2">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-widest text-slate-400">
            <span className="flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
              Instant Soundcheck Pads (Tap to Audition)
            </span>
            <span className="font-mono text-cyan-300">{bpm} BPM &bull; {instrument.toUpperCase()}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {INSTANT_PADS.map(pad => (
              <button
                key={pad.label}
                onClick={() => {
                  if (pad.kalimba) {
                    playKalimbaNotes(pad.midis, 55);
                  } else {
                    playChordAudio(pad.midis, instrument);
                  }
                }}
                className="group rounded-xl bg-black/45 hover:bg-cyan-500/15 border border-white/10 hover:border-cyan-400/70 px-3 py-2.5 text-left transition cursor-pointer"
              >
                <div className="text-sm font-black font-mono text-white group-hover:text-cyan-200">
                  {pad.label}
                </div>
                <div className="text-[10px] text-slate-400">{pad.sub}</div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* FLAGSHIP STUDIO BENTO GRID */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">
            Flagship Studio Modules
          </h2>
          <span className="text-[11px] font-mono text-slate-400">Press Ctrl+K for instant jump</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {FLAGSHIP_TOOLS.map(tool => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.tab}
                onClick={() => setActiveTab(tool.tab)}
                className={`studio-card group text-left rounded-2xl p-4 bg-gradient-to-br ${tool.accent} border backdrop-blur-md transition-all cursor-pointer flex flex-col justify-between gap-4`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-xl bg-black/50 border border-white/15 flex items-center justify-center text-white group-hover:scale-110 transition-transform">
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/50 border border-white/15 text-slate-200">
                    {tool.badge}
                  </span>
                </div>

                <div>
                  <div className="text-sm font-bold text-white flex items-center justify-between">
                    <span>{tool.title}</span>
                    <ArrowUpRight className="w-4 h-4 opacity-50 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition" />
                  </div>
                  <p className="text-[11px] text-slate-300/90 mt-1 leading-snug">
                    {tool.subtitle}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">Studio Lab</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {QUICK_PRO_LABS.filter(lab => ['synthfx', 'progression', 'session', 'takes', 'snapshots', 'midilearn'].includes(lab.tab)).map(lab => {
            const Icon = lab.icon;
            return (
              <button
                key={lab.tab}
                onClick={() => setActiveTab(lab.tab)}
                className="studio-card text-left rounded-2xl p-4 border border-cyan-500/25 bg-black/35 hover:border-cyan-400/50 transition cursor-pointer"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Icon className="w-4 h-4 text-cyan-300" />
                  {lab.label}
                </div>
                <p className="text-xs text-slate-300 mt-1">Open this studio tool</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* PRO LABS QUICK BAR */}
      <Panel className="p-4 flex flex-wrap items-center justify-between gap-2.5">
        <span className="text-xs font-bold uppercase tracking-widest text-fuchsia-300">
          Modular Pro Labs
        </span>
        <div className="flex flex-wrap gap-2">
          {QUICK_PRO_LABS.map(lab => {
            const Icon = lab.icon;
            return (
              <Button
                key={lab.tab}
                onClick={() => setActiveTab(lab.tab)}
                className="bg-black/40 flex items-center gap-1.5"
              >
                <Icon className="w-3.5 h-3.5 text-cyan-400" />
                {lab.label}
              </Button>
            );
          })}
        </div>
      </Panel>
    </div>
  );
};

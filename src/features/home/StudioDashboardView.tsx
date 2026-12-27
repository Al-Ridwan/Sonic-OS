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
  Trophy,
  Mic,
  Target,
  Brain,
  Zap,
  Compass,
  BookOpen,
  Palette,
  Check,
} from 'lucide-react';
import {
  applyStudioTheme,
  readStoredTheme,
  STUDIO_THEMES,
  THEME_CHANGED_EVENT,
  type StudioThemeId,
} from '../../studio/themes';
import {
  CURRICULUM_LESSONS,
  getPillarMastery,
  getRankInfo,
  loadAcademyProfile,
  type AcademyPillar,
} from '../../academy/masteryEngine';
import { playChordAudio, playKalimbaNotes } from '../../audio/synth';
import { Button, Panel } from '../../components/ui';
import { useStudio, type AppTab } from '../../context/AppContext';
import { useSyncRefresh } from '../../sync/refresh';
import { mod12, pitchClassToName } from '../../theory/notes';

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
    tab: 'academy',
    title: 'Music Academy (10 Labs)',
    subtitle: 'Guitar Solo Lab, Vocal Coach, Sight-Reading, Rhythm & 144 Lessons',
    badge: '10 Labs',
    accent: 'from-amber-500/25 to-rose-500/10 border-amber-400/45',
    icon: Trophy,
  },
  {
    tab: 'aicoach',
    title: 'Offline AI Coach & Songwriter',
    subtitle: 'On-device Qwen 2.5 lyrics + chord charts & custom practice plans',
    badge: 'Local LLM',
    accent: 'from-violet-500/25 to-fuchsia-500/10 border-violet-400/45',
    icon: Brain,
  },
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
    accent: 'from-orange-500/25 to-amber-500/10 border-orange-400/40',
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
];

const QUICK_PRO_LABS: { tab: AppTab; label: string; icon: React.FC<{ className?: string }> }[] = [
  { tab: 'deconstructor', label: 'Song Deconstructor & Solo Analyzer', icon: Activity },
  { tab: 'drummachine', label: 'Drum Machine & Beat Pads', icon: Disc3 },
  { tab: 'songbook', label: 'OLED Songbook & Stage', icon: FileText },
  { tab: 'looper', label: '4-Track Riff Looper', icon: Disc },
  { tab: 'reference', label: 'Musician Handbook & Guide', icon: BookOpen },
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

const PILLAR_META: { id: AcademyPillar; label: string; color: string }[] = [
  { id: 'solo', label: 'Guitar Solo', color: 'from-cyan-400 to-sky-500' },
  { id: 'vocal', label: 'Vocal Pitch', color: 'from-rose-400 to-pink-500' },
  { id: 'ear', label: 'Ear Training', color: 'from-emerald-400 to-teal-500' },
  { id: 'rhythm', label: 'Rhythm', color: 'from-amber-400 to-orange-500' },
  { id: 'sight', label: 'Sight-Read', color: 'from-indigo-400 to-violet-500' },
  { id: 'theory', label: 'Theory', color: 'from-fuchsia-400 to-purple-500' },
  { id: 'dictation', label: 'Dictation', color: 'from-lime-400 to-emerald-500' },
  { id: 'sprint', label: 'Fret Sprint', color: 'from-sky-400 to-blue-500' },
];

const PATH_META: {
  id: 'guitar' | 'vocal' | 'piano' | 'kalimba' | 'ear' | 'theory';
  label: string;
  barClass: string;
  textClass: string;
}[] = [
  { id: 'guitar', label: 'Guitar & Soloing', barClass: 'from-cyan-400 to-blue-500', textClass: 'text-cyan-300' },
  { id: 'vocal', label: 'Vocal Academy', barClass: 'from-rose-400 to-pink-500', textClass: 'text-rose-300' },
  { id: 'piano', label: 'Piano Mastery', barClass: 'from-fuchsia-400 to-purple-500', textClass: 'text-fuchsia-300' },
  { id: 'kalimba', label: 'Kalimba Mastery', barClass: 'from-teal-400 to-emerald-500', textClass: 'text-teal-300' },
  { id: 'ear', label: 'Ear & Dictation', barClass: 'from-emerald-400 to-teal-500', textClass: 'text-emerald-300' },
  { id: 'theory', label: 'Music Theory', barClass: 'from-amber-400 to-orange-500', textClass: 'text-amber-300' },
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

function midiToLabel(midi: number): string {
  return `${pitchClassToName(mod12(midi))}${Math.floor(midi / 12) - 1}`;
}

export const StudioDashboardView: React.FC = () => {
  const { setActiveTab, instrument, bpm, practiceStreak, store } = useStudio();
  const [, setSyncTick] = useState(0);
  const [activeTheme, setActiveTheme] = useState<StudioThemeId>(() => readStoredTheme());

  useSyncRefresh(() => {
    setSyncTick(n => n + 1);
    setActiveTheme(readStoredTheme());
  });

  React.useEffect(() => {
    const onTheme = (e: Event) => {
      const next = (e as CustomEvent<StudioThemeId>).detail;
      if (next) setActiveTheme(next);
    };
    window.addEventListener(THEME_CHANGED_EVENT, onTheme);
    return () => window.removeEventListener(THEME_CHANGED_EVENT, onTheme);
  }, []);

  const academy = loadAcademyProfile();
  const rank = getRankInfo(academy.xp);
  const completedSet = new Set(academy.completedLessonIds);
  const totalLessons = CURRICULUM_LESSONS.length;
  const completedLessons = academy.completedLessonIds.filter(id =>
    CURRICULUM_LESSONS.some(l => l.id === id)
  ).length;
  const academyPct = totalLessons > 0 ? Math.round((completedLessons / totalLessons) * 100) : 0;
  const dailyGoalPct = Math.min(
    100,
    Math.round((academy.dailyXp / Math.max(1, academy.dailyGoalXp)) * 100)
  );

  const pianoDone = readCount('sonic-os-piano-mastery-v1');
  const kalimbaDone = readCount('sonic-os-kalimba-mastery-v1');
  const snapshotsCount = readCount('sonic-os-studio-snapshots-v1');
  const midiMappingsCount = readCount('sonic-os-midi-learn-v1');
  const songsGradedCount = Object.keys(academy.songScores).length;

  const stats = {
    pianoPct: Math.min(100, Math.round((pianoDone / 24) * 100)),
    kalimbaPct: Math.min(100, Math.round((kalimbaDone / 20) * 100)),
    pianoDone,
    kalimbaDone,
    songsCount: store.songs.length,
    progressionsCount: store.progressions.length,
    earBestStreak: store.preferences.earBestStreak ?? 0,
    sprintBestScore: academy.sprintBestScore ?? 0,
  };

  const pathProgress = PATH_META.map(p => {
    const pathLessons = CURRICULUM_LESSONS.filter(l => l.pathId === p.id);
    const done = pathLessons.filter(l => completedSet.has(l.id)).length;
    const total = pathLessons.length;
    return {
      ...p,
      done,
      total,
      pct: total > 0 ? Math.round((done / total) * 100) : 0,
    };
  });

  const pillarStats = PILLAR_META.map(p => ({
    ...p,
    ...getPillarMastery(academy, p.id),
  }));
  const totalSkillAttempts = pillarStats.reduce((sum, p) => sum + p.attempts, 0);

  // Dynamic "Recommended Next Mission" computed from live user progress
  const nextLesson = CURRICULUM_LESSONS.find(l => !completedSet.has(l.id));
  const weakestPracticedPillar = pillarStats
    .filter(p => p.attempts > 0)
    .sort((a, b) => a.pct - b.pct)[0];

  const mission = !academy.vocalRange
    ? {
        eyebrow: 'Quick Calibration',
        title: 'Find Your Vocal Range',
        detail: 'Auto-transpose all singing warm-ups & pitch drills to fit your voice.',
        cta: 'Open Vocal Lab',
        tab: 'academy' as AppTab,
      }
    : weakestPracticedPillar && weakestPracticedPillar.pct < 75
      ? {
          eyebrow: 'Weakest Pillar Boost',
          title: `Sharpen ${weakestPracticedPillar.label} (${weakestPracticedPillar.pct}%)`,
          detail: `${weakestPracticedPillar.attempts} attempts logged — a 5-minute adaptive drill will lock this in.`,
          cta: 'Train Now',
          tab: 'academy' as AppTab,
        }
      : nextLesson
        ? {
            eyebrow: `Next Lesson • ${nextLesson.level}`,
            title: nextLesson.title,
            detail: `${nextLesson.description} (+${nextLesson.xpReward} XP • ${nextLesson.durationMin}m)`,
            cta: 'Start Lesson',
            tab: 'academy' as AppTab,
          }
        : {
            eyebrow: 'Curriculum Mastered',
            title: 'Compose a Fresh Track',
            detail: `All ${totalLessons} Academy lessons complete! Take your skills into AI Coach & Songwriter.`,
            cta: 'Open AI Coach',
            tab: 'aicoach' as AppTab,
          };

  return (
    <div className="space-y-6">
      {/* HERO COCKPIT BANNER — Structurally adapts per visual skin */}
      <div
        className={`glass-hero rounded-3xl p-5 md:p-7 relative overflow-hidden ${
          activeTheme === 'abbey' ? 'abbey-console-frame' : ''
        }`}
      >
        {/* SKIN-SPECIFIC TOP HARDWARE CHROME */}
        {activeTheme === 'logic' && (
          <div className="relative z-10 flex items-center justify-between gap-3 pb-4 mb-5 border-b border-white/10">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#ff5f57] border border-black/30" />
              <span className="w-3 h-3 rounded-full bg-[#febc2e] border border-black/30" />
              <span className="w-3 h-3 rounded-full bg-[#28c840] border border-black/30" />
              <span className="ml-2 text-[11px] font-medium text-slate-400 hidden sm:inline">
                SONIC.OS Pro — Project Studio
              </span>
            </div>
            <div className="flex items-center gap-3 px-4 py-1 rounded-lg bg-[#0a0c10] border border-white/10 font-mono text-[11px]">
              <span className="text-sky-400 font-bold">{bpm}.0 BPM</span>
              <span className="text-slate-600">|</span>
              <span className="text-amber-400">{instrument.toUpperCase()}</span>
              <span className="text-slate-600">|</span>
              <span className="text-slate-200">LV.{rank.level}</span>
            </div>
            <div className="hidden sm:flex items-center gap-1.5 text-[10px] font-mono text-slate-400">
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              CORE AUDIO 48kHz
            </div>
          </div>
        )}

        {activeTheme === 'te' && (
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-4 pb-5 mb-5 border-b-2 border-black/15 items-center">
            {/* Perforated Speaker Grille + Model Stamp */}
            <div className="md:col-span-3 flex items-center gap-3">
              <div
                className="w-12 h-12 rounded-full border-2 border-black/25 shrink-0"
                style={{
                  backgroundImage: 'radial-gradient(#18181b 1.4px, transparent 1.4px)',
                  backgroundSize: '5px 5px',
                }}
                aria-hidden="true"
              />
              <div>
                <div className="text-xs font-black tracking-widest text-[#141416]">SONIC // OP-OS</div>
                <div className="text-[10px] font-mono text-[#52525b]">FIELD UNIT 35-MOD</div>
              </div>
            </div>

            {/* Embedded Pitch-Black OLED Hardware Screen */}
            <div className="te-oled md:col-span-6 rounded-md bg-[#0b0b0d] border-2 border-[#27272a] px-4 py-2.5 flex items-center justify-between gap-3 shadow-inner">
              <div className="space-y-0.5">
                <div className="text-[9px] font-mono text-[#ff5500] tracking-widest">
                  SEQ ACTIVE &bull; {bpm} BPM
                </div>
                <div className="text-sm font-black font-mono text-white">
                  LV.{rank.level} {rank.title.toUpperCase()}
                </div>
                <div className="text-[10px] font-mono text-slate-400">
                  {academy.xp} XP &bull; {completedLessons}/{totalLessons} LESSONS &bull; {practiceStreak.currentDays}D STREAK
                </div>
              </div>
              <div className="flex items-end gap-1 h-8" aria-hidden="true">
                {[40, 85, 55, 100, 70, 45, 90, 60].map((h, i) => (
                  <span
                    key={i}
                    className="eq-bar w-1.5"
                    style={{
                      height: `${h}%`,
                      animationDelay: `${i * 95}ms`,
                      background: i % 3 === 0 ? '#ff5500' : '#ffffff',
                    }}
                  />
                ))}
              </div>
            </div>

            {/* 4 Iconic Color-Coded Rotary Encoder Knobs */}
            <div className="md:col-span-3 flex items-center justify-start md:justify-end gap-2.5" aria-hidden="true">
              {[
                { color: '#3b82f6', label: 'TONE' },
                { color: '#d4a359', label: 'BPM' },
                { color: '#e5e5e5', label: 'MIX' },
                { color: '#ff5500', label: 'DRIVE' },
              ].map(knob => (
                <div key={knob.label} className="flex flex-col items-center gap-1">
                  <div
                    className="w-8 h-8 rounded-full border-2 border-black/30 flex items-start justify-center pt-1 shadow-sm"
                    style={{ backgroundColor: knob.color }}
                  >
                    <span className="w-1 h-2.5 rounded-full bg-black/70" />
                  </div>
                  <span className="text-[8px] font-mono font-bold text-[#3f3f46]">{knob.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTheme === 'abbey' && (
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 pb-5 mb-5 border-b border-amber-400/25">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-[0.25em] text-amber-300/80">
                Abbey Road &bull; Studio Two Mastering Desk
              </div>
              <div className="sonic-display text-xl md:text-2xl font-bold text-amber-100 mt-0.5">
                SONIC.OS Analog Console
              </div>
            </div>

            {/* Dual Stereo Illuminated Analog Needle VU Meters (L + R) */}
            <div className="flex items-center gap-2.5" aria-hidden="true">
              {['CH L • MASTER', 'CH R • MASTER'].map((ch, idx) => (
                <div
                  key={ch}
                  className="w-32 sm:w-36 h-16 rounded-xl bg-gradient-to-b from-[#332211] to-[#170f07] border border-amber-400/50 px-2 pt-1 pb-0.5 flex flex-col items-center justify-between shadow-inner"
                >
                  <svg viewBox="0 0 100 44" className="w-full h-11 overflow-visible">
                    <path d="M 10 38 A 40 40 0 0 1 70 10" fill="none" stroke="#f0b94b" strokeWidth="2.5" strokeLinecap="round" />
                    <path d="M 70 10 A 40 40 0 0 1 90 38" fill="none" stroke="#e05a2b" strokeWidth="3" strokeLinecap="round" />
                    <text x="12" y="25" fill="#d4a03a" fontSize="7" fontFamily="monospace">-20</text>
                    <text x="45" y="13" fill="#f0b94b" fontSize="7" fontFamily="monospace">0</text>
                    <text x="78" y="24" fill="#e05a2b" fontSize="7" fontFamily="monospace">+3</text>
                    <line
                      x1="50"
                      y1="40"
                      x2="50"
                      y2="10"
                      stroke="#fef3c7"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      className="vu-needle"
                      style={{ animationDelay: idx === 1 ? '320ms' : '0ms' }}
                    />
                    <circle cx="50" cy="40" r="3.5" fill="#f0b94b" />
                  </svg>
                  <span className="text-[8px] font-mono tracking-widest text-amber-300/85 -mt-1">{ch}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <div className="sonic-badge inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-mono">
                <span className="flex items-end gap-0.5 h-3" aria-hidden="true">
                  <span className="eq-bar w-0.5 h-full rounded-full bg-current" style={{ animationDelay: '0ms' }} />
                  <span className="eq-bar w-0.5 h-full rounded-full bg-current" style={{ animationDelay: '180ms' }} />
                  <span className="eq-bar w-0.5 h-full rounded-full bg-current" style={{ animationDelay: '360ms' }} />
                  <span className="eq-bar w-0.5 h-full rounded-full bg-current" style={{ animationDelay: '520ms' }} />
                </span>
                SONIC.OS PRO &bull; 35 MODULES &bull; {STUDIO_THEMES.find(t => t.id === activeTheme)?.name.toUpperCase()}
              </div>
              <button
                onClick={() => setActiveTab('academy')}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/15 bg-black/40 hover:border-white/40 text-[11px] font-mono text-white transition cursor-pointer"
              >
                <Trophy className="w-3 h-3 sonic-accent" />
                Lv.{rank.level} {rank.title} &bull; {academy.xp.toLocaleString()} XP
              </button>
            </div>

            <h1 className="sonic-display text-3xl md:text-5xl font-black text-white">
              Your Musical{' '}
              <span className="neon-cyan">Command</span>{' '}
              <span className="neon-violet">Cockpit</span>
            </h1>
            <p className="text-xs md:text-sm text-slate-300 leading-relaxed">
              Live telemetry across Guitar, Vocals, Piano, Kalimba, Ear Training, and Studio Labs —
              everything runs natively in your browser and syncs seamlessly across your devices.
            </p>

            {/* Daily XP Goal Bar + Live Console VU Spectrum Strip */}
            <div className="pt-1 flex flex-col sm:flex-row sm:items-end gap-4 max-w-xl">
              <div className="flex-1 space-y-1">
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-slate-300 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 sonic-accent" />
                    Daily XP Goal
                  </span>
                  <span className="sonic-accent font-bold">
                    {academy.dailyXp} / {academy.dailyGoalXp} XP ({dailyGoalPct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-black/60 border border-white/10 overflow-hidden">
                  <div
                    className="h-full rounded-full sonic-progress-fill transition-all duration-500"
                    style={{ width: `${dailyGoalPct}%` }}
                  />
                </div>
              </div>

              {/* Skin-Specific Studio Meter: Analog Needle VU (Abbey), Digital Block LEDs (TE), or 16-Band Console Meter */}
              {activeTheme === 'abbey' ? (
                <div
                  className="w-32 h-14 rounded-xl bg-gradient-to-b from-[#2b1d0f] to-[#160e07] border border-amber-400/45 px-2 pt-1 pb-0.5 flex flex-col items-center justify-between shrink-0 shadow-inner"
                  title="Abbey Road Analog VU Meter"
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 100 44" className="w-full h-10 overflow-visible">
                    <path d="M 10 38 A 40 40 0 0 1 70 10" fill="none" stroke="#f0b94b" strokeWidth="2.5" strokeLinecap="round" />
                    <path d="M 70 10 A 40 40 0 0 1 90 38" fill="none" stroke="#e05a2b" strokeWidth="3" strokeLinecap="round" />
                    <text x="12" y="25" fill="#d4a03a" fontSize="7" fontFamily="monospace">-20</text>
                    <text x="45" y="13" fill="#f0b94b" fontSize="7" fontFamily="monospace">0</text>
                    <text x="78" y="24" fill="#e05a2b" fontSize="7" fontFamily="monospace">+3</text>
                    <line
                      x1="50"
                      y1="40"
                      x2="50"
                      y2="10"
                      stroke="#fef3c7"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      className="vu-needle"
                    />
                    <circle cx="50" cy="40" r="3.5" fill="#f0b94b" />
                  </svg>
                  <span className="text-[8px] font-mono tracking-widest text-amber-300/80 -mt-1">VU • ANALOG</span>
                </div>
              ) : (
                <div
                  className="flex items-end gap-[3px] h-8 px-2.5 py-1.5 rounded-xl bg-black/55 border border-white/10 shrink-0"
                  title="Studio Console Output Meter"
                  aria-hidden="true"
                >
                  {[38, 62, 84, 52, 92, 74, 46, 88, 96, 68, 54, 78, 90, 60, 44, 70].map((h, i) => (
                    <span
                      key={i}
                      className="eq-bar w-1 rounded-xs"
                      style={{
                        height: `${h}%`,
                        animationDelay: `${i * 75}ms`,
                        background:
                          i > 12
                            ? 'var(--sonic-meter-hi)'
                            : i > 7
                              ? 'var(--sonic-meter-mid)'
                              : 'var(--sonic-meter-low)',
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* 6-Card Dynamic Live Mastery Telemetry Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 shrink-0 xl:w-[440px]">
            <button
              onClick={() => setActiveTab('practice')}
              className="rounded-2xl bg-black/50 border border-amber-400/35 hover:border-amber-400 px-3.5 py-3 text-left transition cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <Flame className="w-4 h-4 text-amber-400" />
                <span className="text-[10px] font-mono text-amber-300/90">
                  {practiceStreak.totalSessions} sess
                </span>
              </div>
              <div className="text-2xl font-black font-mono text-white mt-1">
                {practiceStreak.currentDays}d
              </div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Practice Streak
              </div>
            </button>

            <button
              onClick={() => setActiveTab('academy')}
              className="rounded-2xl bg-black/50 border border-cyan-400/35 hover:border-cyan-400 px-3.5 py-3 text-left transition cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <Trophy className="w-4 h-4 text-cyan-400" />
                <span className="text-[10px] font-mono text-cyan-300">
                  {completedLessons}/{totalLessons}
                </span>
              </div>
              <div className="text-2xl font-black font-mono text-cyan-200 mt-1">{academyPct}%</div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">
                Academy Path
              </div>
            </button>

            <button
              onClick={() => setActiveTab('academy')}
              className="rounded-2xl bg-black/50 border border-rose-400/35 hover:border-rose-400 px-3.5 py-3 text-left transition cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <Mic className="w-4 h-4 text-rose-400" />
                <span className="text-[10px] font-mono text-rose-300">
                  {academy.vocalRange
                    ? `${midiToLabel(academy.vocalRange.lowMidi)}–${midiToLabel(academy.vocalRange.highMidi)}`
                    : 'Uncalibrated'}
                </span>
              </div>
              <div className="text-lg font-black font-mono text-rose-200 mt-1.5 truncate">
                {academy.vocalRange ? academy.vocalRange.voiceType : 'Set Range'}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Vocal Voice</div>
            </button>

            <button
              onClick={() => setActiveTab('midi')}
              className="rounded-2xl bg-black/50 border border-fuchsia-400/35 hover:border-fuchsia-400 px-3.5 py-3 text-left transition cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <GraduationCap className="w-4 h-4 text-fuchsia-400" />
                <span className="text-[10px] font-mono text-slate-300">{stats.pianoDone}/24</span>
              </div>
              <div className="text-2xl font-black font-mono text-fuchsia-300 mt-1">
                {stats.pianoPct}%
              </div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Piano Lab</div>
            </button>

            <button
              onClick={() => setActiveTab('kalimba')}
              className="rounded-2xl bg-black/50 border border-emerald-400/35 hover:border-emerald-400 px-3.5 py-3 text-left transition cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span className="text-[10px] font-mono text-slate-300">{stats.kalimbaDone}/20</span>
              </div>
              <div className="text-2xl font-black font-mono text-emerald-300 mt-1">
                {stats.kalimbaPct}%
              </div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Kalimba</div>
            </button>

            <button
              onClick={() => setActiveTab('academy')}
              className="rounded-2xl bg-black/50 border border-indigo-400/35 hover:border-indigo-400 px-3.5 py-3 text-left transition cursor-pointer"
            >
              <div className="flex items-center justify-between">
                <Target className="w-4 h-4 text-indigo-400" />
                <span className="text-[10px] font-mono text-indigo-300">
                  Ear {stats.earBestStreak}🔥
                </span>
              </div>
              <div className="text-2xl font-black font-mono text-indigo-200 mt-1">
                {stats.sprintBestScore}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-slate-400">Sprint Best</div>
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
            <span className="font-mono text-cyan-300">
              {bpm} BPM &bull; {instrument.toUpperCase()}
            </span>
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

      {/* LIVE VISUAL THEME / STUDIO SKIN SWITCHER */}
      <Panel className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-cyan-300" />
            <h2 className="text-xs font-bold uppercase tracking-widest text-white">
              Studio Visual Skin
            </h2>
          </div>
          <span className="text-[11px] font-mono text-slate-400">
            Instant full-UI transformation &bull; Synced to your profile
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {STUDIO_THEMES.map(t => {
            const selected = activeTheme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setActiveTheme(t.id);
                  applyStudioTheme(t.id, true);
                }}
                className={`group rounded-2xl p-3 border text-left transition cursor-pointer relative overflow-hidden ${
                  selected
                    ? 'border-white/80 ring-2 ring-white/25 scale-[1.01]'
                    : 'border-white/10 hover:border-white/35'
                }`}
                style={{ background: t.previewBg }}
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-3 h-3 rounded-full border border-white/40"
                      style={{ backgroundColor: t.dot }}
                    />
                    <span
                      className="w-2 h-2 rounded-full opacity-80"
                      style={{ backgroundColor: t.dot2 }}
                    />
                  </div>
                  {selected && (
                    <span className="w-5 h-5 rounded-full bg-white/15 flex items-center justify-center text-white">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
                <div className="text-xs font-bold text-white mt-2">{t.name}</div>
                <div className="text-[10px] text-slate-300/85 line-clamp-2 mt-0.5 leading-snug">
                  {t.tagline}
                </div>
              </button>
            );
          })}
        </div>
      </Panel>

      {/* LIVE MULTI-INSTRUMENT & SKILL MASTERY TRACKER */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Curriculum Paths Progress */}
        <Panel className="lg:col-span-5 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-widest text-cyan-300">
                Curriculum Mastery by Instrument
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {completedLessons} of {totalLessons} Academy lessons completed
              </p>
            </div>
            <Button onClick={() => setActiveTab('academy')} className="text-xs bg-cyan-500/15 border-cyan-400/40">
              Academy →
            </Button>
          </div>

          <div className="space-y-3">
            {pathProgress.map(path => (
              <button
                key={path.id}
                onClick={() => setActiveTab('academy')}
                className="w-full text-left group space-y-1 cursor-pointer"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-200 group-hover:text-white transition">
                    {path.label}
                  </span>
                  <span className={`font-mono text-[11px] ${path.textClass}`}>
                    {path.done}/{path.total} ({path.pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-black/50 border border-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r ${path.barClass} transition-all duration-500`}
                    style={{ width: `${Math.max(path.pct, path.done > 0 ? 6 : 0)}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        </Panel>

        {/* Live Skill Accuracy Matrix + Recommended Mission + Studio Library Counters */}
        <Panel className="lg:col-span-7 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-widest text-fuchsia-300">
                  Live Skill Telemetry ({totalSkillAttempts} Drills Logged)
                </h2>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Real-time accuracy across all 8 interactive Academy skill pillars
                </p>
              </div>
              <span className="text-[10px] font-mono px-2.5 py-1 rounded-full bg-black/50 border border-white/10 text-slate-300">
                Rank Progress: {rank.progressPct}%
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {pillarStats.map(p => (
                <button
                  key={p.id}
                  onClick={() => setActiveTab('academy')}
                  className="rounded-xl bg-black/45 border border-white/10 hover:border-fuchsia-400/50 p-2.5 text-left transition cursor-pointer space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-slate-300 truncate">{p.label}</span>
                    <span className="text-white font-bold">
                      {p.attempts > 0 ? `${p.pct}%` : '—'}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${p.color}`}
                      style={{ width: `${p.attempts > 0 ? Math.max(8, p.pct) : 0}%` }}
                    />
                  </div>
                  <div className="text-[9px] font-mono text-slate-500">
                    {p.attempts > 0 ? `${p.attempts} tries` : 'Untested'}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Recommended Next Mission + Studio Library Strip */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-white/10">
            <div className="md:col-span-7 rounded-2xl bg-gradient-to-r from-cyan-500/15 via-violet-500/10 to-fuchsia-500/15 border border-cyan-400/35 p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 flex items-center gap-1">
                  <Compass className="w-3 h-3" />
                  {mission.eyebrow}
                </div>
                <div className="text-sm font-bold text-white truncate mt-0.5">{mission.title}</div>
                <p className="text-[11px] text-slate-300 line-clamp-1 mt-0.5">{mission.detail}</p>
              </div>
              <Button
                onClick={() => setActiveTab(mission.tab)}
                className="shrink-0 bg-cyan-500/25 hover:bg-cyan-500/35 border-cyan-400/50 text-xs font-bold"
              >
                {mission.cta}
              </Button>
            </div>

            <div className="md:col-span-5 grid grid-cols-2 gap-2">
              <button
                onClick={() => setActiveTab('songbook')}
                className="rounded-xl bg-black/45 border border-white/10 hover:border-teal-400/50 px-3 py-2 text-left transition cursor-pointer"
              >
                <div className="text-base font-black font-mono text-teal-300">{stats.songsCount}</div>
                <div className="text-[10px] text-slate-400">Saved Songs</div>
              </button>
              <button
                onClick={() => setActiveTab('progression')}
                className="rounded-xl bg-black/45 border border-white/10 hover:border-sky-400/50 px-3 py-2 text-left transition cursor-pointer"
              >
                <div className="text-base font-black font-mono text-sky-300">
                  {stats.progressionsCount}
                </div>
                <div className="text-[10px] text-slate-400">Progressions</div>
              </button>
              <button
                onClick={() => setActiveTab('snapshots')}
                className="rounded-xl bg-black/45 border border-white/10 hover:border-amber-400/50 px-3 py-2 text-left transition cursor-pointer"
              >
                <div className="text-base font-black font-mono text-amber-300">{snapshotsCount}</div>
                <div className="text-[10px] text-slate-400">Snapshots</div>
              </button>
              <button
                onClick={() => setActiveTab('midilearn')}
                className="rounded-xl bg-black/45 border border-white/10 hover:border-violet-400/50 px-3 py-2 text-left transition cursor-pointer"
              >
                <div className="text-base font-black font-mono text-violet-300">
                  {midiMappingsCount > 0 ? `${midiMappingsCount} MIDI` : `${songsGradedCount} Graded`}
                </div>
                <div className="text-[10px] text-slate-400">
                  {midiMappingsCount > 0 ? 'CC Mappings' : 'Songs Scored'}
                </div>
              </button>
            </div>
          </div>
        </Panel>
      </div>

      {/* FLAGSHIP STUDIO BENTO GRID (Adapts layout: 2-col Mastering Strips in Abbey, 4-col Hardware Pads/DAW Grid elsewhere) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">
            {activeTheme === 'abbey'
              ? 'Mastering Console Channel Modules'
              : activeTheme === 'te'
                ? 'Hardware Function Modules [01–08]'
                : activeTheme === 'logic'
                  ? 'Studio Instrument & FX Rack'
                  : 'Flagship Studio Modules'}
          </h2>
          <span className="text-[11px] font-mono text-slate-400">Press Ctrl+K for instant jump</span>
        </div>

        <div
          className={
            activeTheme === 'abbey'
              ? 'grid grid-cols-1 md:grid-cols-2 gap-3.5'
              : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5'
          }
        >
          {FLAGSHIP_TOOLS.map((tool, idx) => {
            const Icon = tool.icon;
            return (
              <button
                key={tool.tab}
                onClick={() => setActiveTab(tool.tab)}
                className={`sonic-module-card group text-left p-4 backdrop-blur-md cursor-pointer flex ${
                  activeTheme === 'abbey'
                    ? 'flex-row items-center justify-between gap-4'
                    : 'flex-col justify-between gap-4'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="w-10 h-10 rounded-xl bg-black/50 border border-white/15 flex items-center justify-center sonic-accent group-hover:scale-110 transition-transform shrink-0">
                    <Icon className="w-5 h-5" />
                  </div>
                  {activeTheme !== 'abbey' && (
                    <span className="sonic-badge text-[10px] font-mono px-2 py-0.5 rounded-full">
                      {activeTheme === 'te' ? `0${idx + 1} • ${tool.badge}` : tool.badge}
                    </span>
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold text-white flex items-center justify-between gap-2">
                    <span className="truncate">{tool.title}</span>
                    <ArrowUpRight className="w-4 h-4 sonic-accent opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition shrink-0" />
                  </div>
                  <p className="text-[11px] text-slate-300/90 mt-1 leading-snug">
                    {tool.subtitle}
                  </p>
                </div>

                {activeTheme === 'abbey' && (
                  <div className="shrink-0 flex flex-col items-end gap-1.5">
                    <span className="sonic-badge text-[10px] font-mono px-2 py-0.5 rounded-full">
                      CH 0{idx + 1}
                    </span>
                    <span className="text-[10px] font-mono text-amber-300/75">{tool.badge}</span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">Studio Lab</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {QUICK_PRO_LABS.filter(lab =>
            ['synthfx', 'progression', 'session', 'takes', 'snapshots', 'midilearn'].includes(
              lab.tab
            )
          ).map(lab => {
            const Icon = lab.icon;
            return (
              <button
                key={lab.tab}
                onClick={() => setActiveTab(lab.tab)}
                className="sonic-module-card text-left p-4 cursor-pointer"
              >
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Icon className="w-4 h-4 sonic-accent" />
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

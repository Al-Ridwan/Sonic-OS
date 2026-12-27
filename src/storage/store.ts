import type { DroneTimbre } from '../audio/drone';
import type { MetroSoundPack, PolyrhythmMode, Subdivision } from '../audio/metronome';
import type { InstrumentMode, SoundVoice } from '../audio/synth';

export interface SavedProgression {
  id: string;
  name: string;
  content: string;
  bpm: number;
  updatedAt: number;
}

export interface SongEntry {
  id: string;
  title: string;
  artist: string;
  key: string;
  bpm: number;
  capo: number;
  content: string;
  updatedAt: number;
}

export interface AppPreferences {
  instrument: InstrumentMode;
  soundVoice?: SoundVoice;
  preferFlats: boolean;
  a4Hz: number;
  bpm: number;
  earBestStreak: number;
  beatsPerBar?: number;
  subdivision?: Subdivision;
  soundPack?: MetroSoundPack;
  polyrhythm?: PolyrhythmMode;
  droneRoot?: number;
  droneVol?: number;
  droneTimbre?: DroneTimbre;
  droneThird?: 'none' | 'major' | 'minor';
  beatAccents?: string[];
  speedTrainer?: { enabled: boolean; stepBpm: number; everyBars: number; maxBpm: number };
  gapClick?: { enabled: boolean; playBars: number; muteBars: number };
}

export interface AppStore {
  version: number;
  preferences: AppPreferences;
  progressions: SavedProgression[];
  songs: SongEntry[];
}

const STORAGE_KEY = 'sonic-os-musician-store-v1';

export const BUILTIN_PROGRESSIONS: SavedProgression[] = [
  {
    id: 'starter-1',
    name: 'Classic Pop (I - V - vi - IV)',
    content: 'C G Am F\nC G Am F',
    bpm: 112,
    updatedAt: 1700000000000,
  },
  {
    id: 'starter-2',
    name: 'Neo-Soul Jazz (ii9 - V13 - Imaj9)',
    content: 'Dm9 G13 Cmaj9 A7#9',
    bpm: 88,
    updatedAt: 1700000000001,
  },
  {
    id: 'starter-3',
    name: 'Acoustic Cadd9 Groove',
    content: 'G D Em7 Cadd9\nG D Cadd9 D',
    bpm: 96,
    updatedAt: 1700000000002,
  },
  {
    id: 'starter-4',
    name: '12-Bar Blues in A',
    content: 'A7 A7 A7 A7\nD7 D7 A7 A7\nE7 D7 A7 E7',
    bpm: 108,
    updatedAt: 1700000000003,
  },
  {
    id: 'starter-5',
    name: 'Funky D Dorian Jam',
    content: 'Dm7 G9 Dm7 G9\nDm9 G13 Dm7 A7#9',
    bpm: 104,
    updatedAt: 1700000000004,
  },
  {
    id: 'starter-6',
    name: 'Lo-Fi Midnight Chill',
    content: 'Fmaj7 Em7 Dm7 Cmaj7\nFmaj7 Em7 Dm9 G13',
    bpm: 78,
    updatedAt: 1700000000005,
  },
  {
    id: 'starter-7',
    name: 'Epic Minor Rock Anthem',
    content: 'Em C G D\nEm C G B7',
    bpm: 120,
    updatedAt: 1700000000006,
  },
  {
    id: 'starter-8',
    name: 'Flamenco Andalusian Cadence',
    content: 'Am G F E7\nAm G F E7',
    bpm: 116,
    updatedAt: 1700000000007,
  },
  {
    id: 'starter-9',
    name: 'Bossa Nova Cafe',
    content: 'Cmaj7 A7 Dm7 G7\nEm7 A7 Dm9 G13',
    bpm: 126,
    updatedAt: 1700000000008,
  },
  {
    id: 'starter-10',
    name: 'Synthwave Neon Drive',
    content: 'Am F C G\nDm Am F E7',
    bpm: 110,
    updatedAt: 1700000000009,
  },
  {
    id: 'starter-11',
    name: 'Soulful Gospel Turnaround',
    content: 'C C7 F Fm\nC Am Dm7 G7',
    bpm: 84,
    updatedAt: 1700000000010,
  },
  {
    id: 'starter-12',
    name: 'Dreamy Lydian Float',
    content: 'Cmaj7 D6 Cmaj7 D6\nBm7 Em7 Fmaj7#11 G6',
    bpm: 92,
    updatedAt: 1700000000011,
  },
  {
    id: 'starter-13',
    name: 'Reggae Roots Groove',
    content: 'Am Dm Am Dm\nF G Am Am',
    bpm: 82,
    updatedAt: 1700000000012,
  },
  {
    id: 'starter-14',
    name: 'Country / Folk Campfire',
    content: 'G C G D\nG C D G',
    bpm: 118,
    updatedAt: 1700000000013,
  },
  {
    id: 'starter-15',
    name: 'R&B Velvet Slow Jam',
    content: 'Ebmaj9 Cm9 Fm9 Bb13\nEbmaj9 G7#9 Cm9 Bb9sus4',
    bpm: 74,
    updatedAt: 1700000000014,
  },
  {
    id: 'starter-16',
    name: 'Dark Phrygian Metal Riff',
    content: 'E5 F5 G5 F5\nE5 F5 Dm E5',
    bpm: 136,
    updatedAt: 1700000000015,
  },
];

export const DEFAULT_STORE: AppStore = {
  version: 2,
  preferences: {
    instrument: 'guitar',
    preferFlats: false,
    a4Hz: 440,
    bpm: 112,
    earBestStreak: 0,
  },
  progressions: BUILTIN_PROGRESSIONS,
  songs: [
    {
      id: 'song-1',
      title: 'Midnight Neon Jam',
      artist: 'Starter Sheet',
      key: 'G Major',
      bpm: 98,
      capo: 0,
      content:
        '[G]Underneath the quiet [D]glow\n[Em7]Strings are ringing soft and [Cadd9]slow\n[G]Every chord falls into [D]place\n[Cadd9]Floating out in open [D]space\n\n[Em7]Hold the rhythm, feel the [Cadd9]time\n[G]Every note begins to [D]shine',
      updatedAt: 1700000000000,
    },
  ],
};

export function restoreDefaultProgressions(current: SavedProgression[]): SavedProgression[] {
  const existingIds = new Set(current.map(p => p.id));
  const missing = BUILTIN_PROGRESSIONS.filter(p => !existingIds.has(p.id));
  return [...current, ...missing];
}

export function loadStore(): AppStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STORE;
    const parsed = importBackupJson(raw);
    if (!parsed.ok) return DEFAULT_STORE;
    // Auto-upgrade v1 stores so newly added offline jam tracks appear without wiping user data
    if (parsed.data.version < 2) {
      return {
        ...parsed.data,
        version: 2,
        progressions: restoreDefaultProgressions(parsed.data.progressions),
      };
    }
    return parsed.data;
  } catch {
    return DEFAULT_STORE;
  }
}

export function saveStore(store: AppStore): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // ignore quota errors
  }
}

export interface PracticeStreak {
  currentDays: number;
  lastActiveDate: string; // YYYY-MM-DD
  totalSessions: number;
  lastTab?: string;
}

const AUX_STORAGE_KEYS = [
  'sonic-os-chordbook-v1',
  'sonic-os-piano-mastery-v1',
  'sonic-os-kalimba-mastery-v1',
  'sonic-os-kalimba-saved-tabs-v1',
  'sonic-os-practice-streak-v1',
  'sonic-os-custom-beats-v1',
  'sonic-os-theme-v1',
  'sonic-os-sysex-patches-v1',
  'sonic-os-timing-telemetry-v1',
  'sonic-os-studio-mixer-v1',
  'sonic-os-subtractive-v1',
  'sonic-os-midi-learn-v1',
  'sonic-os-beat-grid-v1',
  'sonic-os-academy-v1',
] as const;

export const STREAK_STORAGE_KEY = 'sonic-os-practice-streak-v1';

function todayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function loadPracticeStreak(): PracticeStreak {
  try {
    const raw = localStorage.getItem(STREAK_STORAGE_KEY);
    if (!raw) {
      return { currentDays: 1, lastActiveDate: todayIso(), totalSessions: 1 };
    }
    const parsed = JSON.parse(raw) as Partial<PracticeStreak>;
    return {
      currentDays: Math.max(1, Number(parsed.currentDays ?? 1)),
      lastActiveDate: typeof parsed.lastActiveDate === 'string' ? parsed.lastActiveDate : todayIso(),
      totalSessions: Math.max(1, Number(parsed.totalSessions ?? 1)),
      lastTab: typeof parsed.lastTab === 'string' ? parsed.lastTab : undefined,
    };
  } catch {
    return { currentDays: 1, lastActiveDate: todayIso(), totalSessions: 1 };
  }
}

export function recordPracticeActivity(tabId?: string): PracticeStreak {
  const prev = loadPracticeStreak();
  const today = todayIso();
  let currentDays = prev.currentDays;
  let totalSessions = prev.totalSessions;

  if (prev.lastActiveDate !== today) {
    const prevTime = Date.parse(`${prev.lastActiveDate}T00:00:00Z`);
    const todayTime = Date.parse(`${today}T00:00:00Z`);
    const diffDays = Math.round((todayTime - prevTime) / 86400000);
    currentDays = diffDays === 1 ? prev.currentDays + 1 : 1;
    totalSessions = prev.totalSessions + 1;
  }

  const next: PracticeStreak = {
    currentDays,
    lastActiveDate: today,
    totalSessions,
    lastTab: tabId ?? prev.lastTab,
  };
  try {
    localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function exportBackupJson(store: AppStore): string {
  const extras: Record<string, string> = {};
  if (typeof localStorage !== 'undefined') {
    for (const key of AUX_STORAGE_KEYS) {
      try {
        const val = localStorage.getItem(key);
        if (val !== null) extras[key] = val;
      } catch {
        // ignore storage errors
      }
    }
  }
  return JSON.stringify({ ...store, extras }, null, 2);
}

export function importBackupJson(
  raw: string,
  emitSync = false
): { ok: true; data: AppStore } | { ok: false; error: string } {
  try {
    const obj = JSON.parse(raw) as Partial<AppStore> & { extras?: Record<string, string> };
    if (!obj || typeof obj !== 'object') {
      return { ok: false, error: 'Backup file is not a valid JSON object.' };
    }
    if (!obj.preferences || !Array.isArray(obj.progressions) || !Array.isArray(obj.songs)) {
      return { ok: false, error: 'Backup is missing required preferences, progressions, or songs.' };
    }
    if (obj.extras && typeof obj.extras === 'object' && typeof localStorage !== 'undefined') {
      for (const key of AUX_STORAGE_KEYS) {
        const v = obj.extras[key];
        if (typeof v === 'string') {
          try {
            localStorage.setItem(key, v);
          } catch {
            // ignore quota errors
          }
        }
      }
      if (emitSync && typeof window !== 'undefined') {
        window.dispatchEvent(new Event('sonic-os-sync-applied'));
      }
    }
    const merged: AppStore = {
      version: typeof obj.version === 'number' ? obj.version : 1,
      preferences: {
        ...DEFAULT_STORE.preferences,
        ...obj.preferences,
      },
      progressions: obj.progressions,
      songs: obj.songs,
    };
    return { ok: true, data: merged };
  } catch {
    return { ok: false, error: 'Invalid JSON syntax in backup file.' };
  }
}

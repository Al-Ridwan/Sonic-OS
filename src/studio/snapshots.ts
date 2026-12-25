import { getMixerState, setMixerState, type StudioMixerState } from '../audio/studioBus';
import { loadSubtractiveParams, saveSubtractiveParams, type SubtractiveParams } from '../audio/subtractive';

export interface StudioSnapshot {
  id: string;
  name: string;
  savedAt: number;
  mixer: StudioMixerState;
  subtractive: SubtractiveParams;
  local: Record<string, string | null>;
}

const SNAP_KEY = 'sonic-os-studio-snapshots-v1';

export const SNAPSHOT_STORAGE_KEYS = [
  'sonic-os-musician-store-v1',
  'sonic-os-theme-v1',
  'sonic-os-custom-beats-v1',
  'sonic-os-studio-mixer-v1',
  'sonic-os-subtractive-v1',
  'sonic-os-midi-learn-v1',
  'sonic-os-beat-grid-v1',
  'sonic-os-live-progression-v1',
  'sonic-os-live-drum-grid-v1',
  'sonic-os-live-songwriter-v1',
];

export function loadSnapshots(): StudioSnapshot[] {
  try {
    const raw = localStorage.getItem(SNAP_KEY);
    return raw ? (JSON.parse(raw) as StudioSnapshot[]) : [];
  } catch {
    return [];
  }
}

const ALLOWED_SNAPSHOT_KEYS = new Set<string>(SNAPSHOT_STORAGE_KEYS);

function persistSnapshots(list: StudioSnapshot[]): void {
  try {
    localStorage.setItem(SNAP_KEY, JSON.stringify(list));
  } catch {
    // ignore storage quota overflow
  }
}

export function captureSnapshot(name: string): StudioSnapshot {
  const local: Record<string, string | null> = {};
  SNAPSHOT_STORAGE_KEYS.forEach(key => {
    local[key] = localStorage.getItem(key);
  });
  return {
    id: `snap-${Date.now()}`,
    name: name.trim() || 'Studio snapshot',
    savedAt: Date.now(),
    mixer: getMixerState(),
    subtractive: loadSubtractiveParams(),
    local,
  };
}

export function saveSnapshot(name: string): StudioSnapshot {
  const snap = captureSnapshot(name);
  persistSnapshots([snap, ...loadSnapshots()].slice(0, 24));
  return snap;
}

export function recallSnapshot(id: string): StudioSnapshot | null {
  const snap = loadSnapshots().find(s => s.id === id);
  if (!snap) return null;
  Object.entries(snap.local).forEach(([key, value]) => {
    if (!ALLOWED_SNAPSHOT_KEYS.has(key)) return;
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    } catch {
      // ignore storage errors
    }
  });
  setMixerState(snap.mixer);
  saveSubtractiveParams(snap.subtractive);
  return snap;
}

export function deleteSnapshot(id: string): void {
  persistSnapshots(loadSnapshots().filter(s => s.id !== id));
}

export function encodeSharePayload(payload: unknown): string {
  return encodeURIComponent(JSON.stringify(payload));
}

export function decodeSharePayload<T>(raw: string): T | null {
  const attempts = [raw];
  try {
    attempts.push(decodeURIComponent(raw));
  } catch {
    // already decoded or malformed
  }
  for (const candidate of attempts) {
    try {
      return JSON.parse(candidate) as T;
    } catch {
      // try next
    }
  }
  return null;
}

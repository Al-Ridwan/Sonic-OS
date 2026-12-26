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

/**
 * Keys safe to include in public share URLs.
 * Explicitly excludes 'sonic-os-musician-store-v1' so private songs & lyrics are never leaked in URLs.
 */
export const SHAREABLE_SNAPSHOT_KEYS = SNAPSHOT_STORAGE_KEYS.filter(
  key => key !== 'sonic-os-musician-store-v1'
);

const MAX_SHARED_PAYLOAD_BYTES = 262_144; // 256 KB total
const MAX_SHARED_VALUE_BYTES = 65_536; // 64 KB per key

export function loadSnapshots(): StudioSnapshot[] {
  try {
    const raw = localStorage.getItem(SNAP_KEY);
    return raw ? (JSON.parse(raw) as StudioSnapshot[]) : [];
  } catch {
    return [];
  }
}

const ALLOWED_SNAPSHOT_KEYS = new Set<string>(SNAPSHOT_STORAGE_KEYS);
const ALLOWED_SHAREABLE_KEYS = new Set<string>(SHAREABLE_SNAPSHOT_KEYS);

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

export function captureShareableSnapshot(name: string): StudioSnapshot {
  const local: Record<string, string | null> = {};
  SHAREABLE_SNAPSHOT_KEYS.forEach(key => {
    local[key] = localStorage.getItem(key);
  });
  return {
    id: `snap-${Date.now()}`,
    name: name.trim().slice(0, 80) || 'Shared studio',
    savedAt: Date.now(),
    mixer: getMixerState(),
    subtractive: loadSubtractiveParams(),
    local,
  };
}

export function validateSharedSnapshot(candidate: unknown): StudioSnapshot | null {
  if (!candidate || typeof candidate !== 'object') return null;
  const obj = candidate as Partial<StudioSnapshot>;
  if (typeof obj.id !== 'string' || obj.id.length === 0 || obj.id.length > 80) return null;
  if (typeof obj.name !== 'string' || obj.name.length > 120) return null;
  if (typeof obj.savedAt !== 'number' || !Number.isFinite(obj.savedAt)) return null;
  if (!obj.mixer || typeof obj.mixer !== 'object') return null;
  if (!obj.subtractive || typeof obj.subtractive !== 'object') return null;
  if (!obj.local || typeof obj.local !== 'object' || Array.isArray(obj.local)) return null;

  const serialized = JSON.stringify(obj);
  if (serialized.length > MAX_SHARED_PAYLOAD_BYTES) return null;

  const cleanLocal: Record<string, string | null> = {};
  for (const [key, val] of Object.entries(obj.local)) {
    if (!ALLOWED_SHAREABLE_KEYS.has(key)) continue;
    if (val === null) {
      cleanLocal[key] = null;
    } else if (typeof val === 'string' && val.length <= MAX_SHARED_VALUE_BYTES) {
      cleanLocal[key] = val;
    } else {
      return null;
    }
  }

  return {
    id: obj.id,
    name: obj.name.trim() || 'Shared studio',
    savedAt: obj.savedAt,
    mixer: obj.mixer as StudioMixerState,
    subtractive: obj.subtractive as SubtractiveParams,
    local: cleanLocal,
  };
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

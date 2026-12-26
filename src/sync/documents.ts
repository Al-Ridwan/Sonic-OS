import type { SyncDocumentDef } from './types';

/** Every persisted Sonic OS blob maps to one generic project document. */
export const SYNC_DOCUMENTS: SyncDocumentDef[] = [
  { key: 'sonic-os-musician-store-v1', type: 'app_store', localId: 'main' },
  { key: 'sonic-os-kalimba-saved-tabs-v1', type: 'kalimba_tab', localId: 'library' },
  { key: 'sonic-os-kalimba-mastery-v1', type: 'kalimba_mastery', localId: 'progress' },
  { key: 'sonic-os-custom-beats-v1', type: 'drum_pattern', localId: 'library' },
  { key: 'sonic-os-chordbook-v1', type: 'song', localId: 'chordbook' },
  { key: 'sonic-os-piano-mastery-v1', type: 'piano_mastery', localId: 'progress' },
  { key: 'sonic-os-practice-streak-v1', type: 'practice_streak', localId: 'main' },
  { key: 'sonic-os-theme-v1', type: 'theme', localId: 'main' },
  { key: 'sonic-os-sysex-patches-v1', type: 'sysex_patch', localId: 'library' },
  { key: 'sonic-os-timing-telemetry-v1', type: 'telemetry', localId: 'main' },
  { key: 'sonic-os-studio-mixer-v1', type: 'fx_preset', localId: 'mixer' },
  { key: 'sonic-os-subtractive-v1', type: 'fx_preset', localId: 'subtractive' },
  { key: 'sonic-os-midi-learn-v1', type: 'studio_lab', localId: 'midi_learn' },
  { key: 'sonic-os-beat-grid-v1', type: 'studio_lab', localId: 'beat_grid' },
  { key: 'sonic-os-live-progression-v1', type: 'studio_lab', localId: 'live_progression' },
  { key: 'sonic-os-live-drum-grid-v1', type: 'studio_lab', localId: 'live_drum_grid' },
  { key: 'sonic-os-live-songwriter-v1', type: 'studio_lab', localId: 'live_songwriter' },
  { key: 'sonic-os-academy-v1', type: 'studio_lab', localId: 'academy' },
];

export const SYNC_META_KEY = 'sonic-os-sync-meta-v1';
export const DEVICE_ID_KEY = 'sonic-os-device-id-v1';

const DOC_BY_KEY = new Map(SYNC_DOCUMENTS.map(doc => [doc.key, doc]));

export function getSyncDocument(key: string): SyncDocumentDef | undefined {
  return DOC_BY_KEY.get(key);
}

export function isSyncKey(key: string): boolean {
  return DOC_BY_KEY.has(key);
}

export function parseStoredPayload(raw: string | null): unknown {
  if (raw === null) return null;
  try {
    return JSON.parse(raw) as unknown;
  } catch {
    return raw;
  }
}

export function serializePayload(payload: unknown): string {
  return typeof payload === 'string' ? payload : JSON.stringify(payload);
}

export function payloadsEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

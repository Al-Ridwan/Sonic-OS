import { DEVICE_ID_KEY, SYNC_META_KEY } from './documents';
import type { SyncMeta, SyncMetaEntry } from './types';

const EMPTY_META: SyncMeta = { migratedAt: null, docs: {} };

export function getDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const next = `dev-${crypto.randomUUID()}`;
    localStorage.setItem(DEVICE_ID_KEY, next);
    return next;
  } catch {
    return 'dev-unknown';
  }
}

export function loadSyncMeta(): SyncMeta {
  try {
    const raw = localStorage.getItem(SYNC_META_KEY);
    if (!raw) return { ...EMPTY_META, docs: {} };
    const parsed = JSON.parse(raw) as Partial<SyncMeta>;
    return {
      migratedAt: typeof parsed.migratedAt === 'number' ? parsed.migratedAt : null,
      docs: parsed.docs && typeof parsed.docs === 'object' ? parsed.docs : {},
    };
  } catch {
    return { ...EMPTY_META, docs: {} };
  }
}

export function saveSyncMeta(meta: SyncMeta): void {
  try {
    localStorage.setItem(SYNC_META_KEY, JSON.stringify(meta));
  } catch {
    // ignore quota errors
  }
}

export function getDocMeta(meta: SyncMeta, key: string): SyncMetaEntry {
  return meta.docs[key] ?? { updatedAt: 0, dirty: false, remoteUpdatedAt: 0 };
}

export function markDocDirty(key: string, updatedAt = Date.now()): SyncMeta {
  const meta = loadSyncMeta();
  const prev = getDocMeta(meta, key);
  meta.docs[key] = { ...prev, updatedAt, dirty: true };
  saveSyncMeta(meta);
  return meta;
}

export function markDocSynced(key: string, updatedAt: number, remoteUpdatedAt: number): SyncMeta {
  const meta = loadSyncMeta();
  meta.docs[key] = { updatedAt, dirty: false, remoteUpdatedAt };
  saveSyncMeta(meta);
  return meta;
}

export function markMigrated(at = Date.now()): SyncMeta {
  const meta = loadSyncMeta();
  meta.migratedAt = at;
  saveSyncMeta(meta);
  return meta;
}

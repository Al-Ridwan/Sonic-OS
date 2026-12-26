import type { RealtimeChannel, Session, User } from '@supabase/supabase-js';
import { getSupabaseClient, isCloudConfigured } from './client';
import {
  lastWriteWinsPayload,
  isDivergentConflict,
  resolveConflictPayload,
} from './conflict';
import {
  SYNC_DOCUMENTS,
  getSyncDocument,
  isSyncKey,
  parseStoredPayload,
  payloadsEqual,
  serializePayload,
} from './documents';
import {
  getDeviceId,
  getDocMeta,
  loadSyncMeta,
  markDocDirty,
  markDocSynced,
  markMigrated,
} from './meta';
import { subscribeUserChannel, unsubscribeChannel } from './realtime';
import { emitSyncApplied } from './refresh';
import type { ConflictChoice, RemoteProjectRow, SyncConflict } from './types';

type AuthListener = (user: User | null) => void;
type ConflictListener = (conflict: SyncConflict | null) => void;
type StatusListener = (status: SyncStatus) => void;

export interface SyncStatus {
  configured: boolean;
  signedIn: boolean;
  online: boolean;
  syncing: boolean;
  lastSyncedAt: number | null;
  error: string | null;
}

const PUSH_DEBOUNCE_MS = 600;

let started = false;
let applyingRemote = false;
let pushTimer: number | null = null;
let currentUser: User | null = null;
let channel: RealtimeChannel | null = null;
let pendingConflict: SyncConflict | null = null;
let lastSyncedAt: number | null = null;
let lastError: string | null = null;
let syncing = false;
let originalSetItem: typeof localStorage.setItem | null = null;
let originalRemoveItem: typeof localStorage.removeItem | null = null;

const authListeners = new Set<AuthListener>();
const conflictListeners = new Set<ConflictListener>();
const statusListeners = new Set<StatusListener>();

function emitStatus(): void {
  const status = getSyncStatus();
  statusListeners.forEach(listener => listener(status));
}

function emitConflict(): void {
  conflictListeners.forEach(listener => listener(pendingConflict));
}

function emitAuth(): void {
  authListeners.forEach(listener => listener(currentUser));
}

export function getSyncStatus(): SyncStatus {
  return {
    configured: isCloudConfigured(),
    signedIn: Boolean(currentUser),
    online: typeof navigator === 'undefined' ? true : navigator.onLine,
    syncing,
    lastSyncedAt,
    error: lastError,
  };
}

export function getCurrentUser(): User | null {
  return currentUser;
}

export function subscribeAuth(listener: AuthListener): () => void {
  authListeners.add(listener);
  listener(currentUser);
  return () => authListeners.delete(listener);
}

export function subscribeConflicts(listener: ConflictListener): () => void {
  conflictListeners.add(listener);
  listener(pendingConflict);
  return () => conflictListeners.delete(listener);
}

export function subscribeSyncStatus(listener: StatusListener): () => void {
  statusListeners.add(listener);
  listener(getSyncStatus());
  return () => statusListeners.delete(listener);
}

function canSync(): boolean {
  return Boolean(currentUser && getSupabaseClient() && navigator.onLine);
}

function readLocalPayload(key: string): unknown {
  try {
    return parseStoredPayload(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function writeLocalPayload(key: string, payload: unknown): void {
  applyingRemote = true;
  try {
    localStorage.setItem(key, serializePayload(payload));
  } finally {
    applyingRemote = false;
  }
}

async function ensureProfile(user: User): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  await supabase.from('users').upsert({
    id: user.id,
    email: user.email ?? null,
    updated_at: new Date().toISOString(),
  });
}

async function fetchRemoteProjects(userId: string): Promise<RemoteProjectRow[]> {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('projects')
    .select('id,user_id,type,local_id,payload,updated_at,device_id')
    .eq('user_id', userId);
  if (error) throw error;
  return (data ?? []) as RemoteProjectRow[];
}

async function upsertProject(
  userId: string,
  type: string,
  localId: string,
  payload: unknown,
  updatedAt: number
): Promise<number> {
  const supabase = getSupabaseClient();
  if (!supabase) return updatedAt;
  const iso = new Date(updatedAt).toISOString();
  const { error } = await supabase.from('projects').upsert(
    {
      user_id: userId,
      type,
      local_id: localId,
      payload: payload ?? {},
      updated_at: iso,
      device_id: getDeviceId(),
    },
    { onConflict: 'user_id,type,local_id' }
  );
  if (error) throw error;
  return updatedAt;
}

function schedulePush(): void {
  if (!canSync()) return;
  if (pushTimer !== null) window.clearTimeout(pushTimer);
  pushTimer = window.setTimeout(() => {
    pushTimer = null;
    void pushDirtyDocuments();
  }, PUSH_DEBOUNCE_MS);
}

async function pushDirtyDocuments(): Promise<void> {
  if (!canSync() || !currentUser) return;
  const meta = loadSyncMeta();
  syncing = true;
  lastError = null;
  emitStatus();
  try {
    for (const doc of SYNC_DOCUMENTS) {
      const entry = getDocMeta(meta, doc.key);
      if (!entry.dirty) continue;
      const payload = readLocalPayload(doc.key);
      if (payload === null) continue;
      const pushedUpdatedAt = entry.updatedAt || Date.now();
      const remoteUpdatedAt = await upsertProject(
        currentUser.id,
        doc.type,
        doc.localId,
        payload,
        pushedUpdatedAt
      );
      // Only mark clean if no newer local write occurred while the request was in flight
      const latestEntry = getDocMeta(loadSyncMeta(), doc.key);
      if (latestEntry.updatedAt <= pushedUpdatedAt) {
        markDocSynced(doc.key, pushedUpdatedAt, remoteUpdatedAt);
      }
    }
    lastSyncedAt = Date.now();
  } catch (err) {
    lastError = err instanceof Error ? err.message : 'Cloud push failed';
  } finally {
    syncing = false;
    emitStatus();
  }
}

async function pullRemoteDocuments(): Promise<boolean> {
  if (!canSync() || !currentUser) return false;
  syncing = true;
  lastError = null;
  emitStatus();
  let changed = false;
  try {
    const remoteRows = await fetchRemoteProjects(currentUser.id);
    const remoteByKey = new Map(
      remoteRows.map(row => [`${row.type}:${row.local_id}`, row])
    );

    for (const doc of SYNC_DOCUMENTS) {
      const remote = remoteByKey.get(`${doc.type}:${doc.localId}`);
      if (!remote) continue;
      const localPayload = readLocalPayload(doc.key);
      const meta = getDocMeta(loadSyncMeta(), doc.key);
      const remoteUpdatedAt = Date.parse(remote.updated_at) || 0;

      if (
        isDivergentConflict({
          localDirty: meta.dirty,
          localPayload,
          remotePayload: remote.payload,
          localUpdatedAt: meta.updatedAt,
          remoteUpdatedAt,
        })
      ) {
        pendingConflict = {
          key: doc.key,
          type: doc.type,
          localId: doc.localId,
          localPayload,
          remotePayload: remote.payload,
          localUpdatedAt: meta.updatedAt,
          remoteUpdatedAt,
        };
        emitConflict();
        continue;
      }

      const winner = lastWriteWinsPayload({
        localPayload,
        remotePayload: remote.payload,
        localUpdatedAt: meta.updatedAt,
        remoteUpdatedAt,
      });

      if (winner.source === 'remote' && !payloadsEqual(localPayload, remote.payload)) {
        writeLocalPayload(doc.key, remote.payload);
        changed = true;
      }
      markDocSynced(
        doc.key,
        winner.source === 'remote' ? remoteUpdatedAt : meta.updatedAt || remoteUpdatedAt,
        remoteUpdatedAt
      );
    }
    lastSyncedAt = Date.now();
  } catch (err) {
    lastError = err instanceof Error ? err.message : 'Cloud pull failed';
  } finally {
    syncing = false;
    emitStatus();
  }
  return changed;
}

export async function migrateLocalDataOnFirstSignIn(): Promise<void> {
  if (!canSync() || !currentUser) return;
  const meta = loadSyncMeta();
  if (meta.migratedAt) return;

  const remoteRows = await fetchRemoteProjects(currentUser.id);
  if (remoteRows.length > 0) {
    markMigrated();
    return;
  }

  const now = Date.now();
  for (const doc of SYNC_DOCUMENTS) {
    const payload = readLocalPayload(doc.key);
    if (payload === null) continue;
    await upsertProject(currentUser.id, doc.type, doc.localId, payload, now);
    markDocSynced(doc.key, now, now);
  }
  markMigrated(now);
}

export async function resolvePendingConflict(choice: ConflictChoice): Promise<void> {
  if (!pendingConflict || !currentUser) return;
  const conflict = pendingConflict;
  const payload = resolveConflictPayload(conflict, choice);
  const updatedAt = Date.now();
  writeLocalPayload(conflict.key, payload);
  await upsertProject(currentUser.id, conflict.type, conflict.localId, payload, updatedAt);
  markDocSynced(conflict.key, updatedAt, updatedAt);
  pendingConflict = null;
  emitConflict();
  emitSyncApplied();
}

export async function syncNow(): Promise<void> {
  if (!canSync()) {
    emitSyncApplied();
    return;
  }
  await migrateLocalDataOnFirstSignIn();
  await pullRemoteDocuments();
  await pushDirtyDocuments();
  emitSyncApplied();
}

function patchLocalStorage(): void {
  if (originalSetItem || typeof localStorage === 'undefined') return;
  originalSetItem = localStorage.setItem.bind(localStorage);
  originalRemoveItem = localStorage.removeItem.bind(localStorage);

  localStorage.setItem = (key: string, value: string) => {
    originalSetItem!(key, value);
    if (!applyingRemote && isSyncKey(key)) {
      markDocDirty(key);
      schedulePush();
    }
  };

  localStorage.removeItem = (key: string) => {
    originalRemoveItem!(key);
    if (!applyingRemote && isSyncKey(key)) {
      markDocDirty(key);
      schedulePush();
    }
  };
}

async function handleSession(session: Session | null): Promise<void> {
  currentUser = session?.user ?? null;
  emitAuth();
  unsubscribeChannel(channel);
  channel = null;

  if (!currentUser) {
    emitStatus();
    return;
  }

  await ensureProfile(currentUser);
  channel = subscribeUserChannel(currentUser.id, sourceDeviceId => {
    // Ignore realtime self-echo from this device so active views never remount on local saves
    if (sourceDeviceId && sourceDeviceId === getDeviceId()) return;
    void pullRemoteDocuments().then(changed => {
      if (changed) emitSyncApplied();
    });
  });
  await syncNow();
}

export async function signInWithPassword(email: string, password: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Cloud sync is not configured on this build.');
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

export async function signUpWithPassword(email: string, password: string): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) throw new Error('Cloud sync is not configured on this build.');
  const { error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
}

export async function signOutCloud(options?: { clearLocalData?: boolean }): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
  applyingRemote = true;
  try {
    localStorage.removeItem('sonic-os-sync-meta-v1');
    if (options?.clearLocalData) {
      for (const doc of SYNC_DOCUMENTS) {
        localStorage.removeItem(doc.key);
      }
      localStorage.removeItem('sonic-os-studio-snapshots-v1');
    }
  } catch {
    // ignore storage errors
  } finally {
    applyingRemote = false;
  }
  if (options?.clearLocalData) {
    emitSyncApplied();
  }
}

export async function deleteCloudData(): Promise<void> {
  const supabase = getSupabaseClient();
  if (!supabase || !currentUser) {
    throw new Error('Sign in first to delete cloud data.');
  }
  const userId = currentUser.id;
  const { error: projErr } = await supabase.from('projects').delete().eq('user_id', userId);
  if (projErr) throw projErr;
  const { error: setErr } = await supabase
    .from('settings')
    .update({ payload: {}, updated_at: new Date().toISOString() })
    .eq('user_id', userId);
  if (setErr) throw setErr;
  try {
    localStorage.removeItem('sonic-os-sync-meta-v1');
  } catch {
    // ignore
  }
  lastSyncedAt = null;
  emitStatus();
}

export function startSyncEngine(): void {
  if (started || typeof window === 'undefined') return;
  started = true;
  patchLocalStorage();

  window.addEventListener('online', () => {
    emitStatus();
    void syncNow();
  });
  window.addEventListener('offline', () => emitStatus());
  window.addEventListener('storage', event => {
    if (event.key && isSyncKey(event.key) && !applyingRemote) {
      emitSyncApplied();
    }
  });

  const supabase = getSupabaseClient();
  if (!supabase) {
    emitStatus();
    return;
  }

  // supabase-js v2 emits INITIAL_SESSION immediately via onAuthStateChange
  supabase.auth.onAuthStateChange((_event, session) => {
    void handleSession(session);
  });
}

export function getWatchedDocument(key: string) {
  return getSyncDocument(key);
}

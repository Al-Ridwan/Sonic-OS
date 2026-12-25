export type SyncDocType =
  | 'app_store'
  | 'kalimba_tab'
  | 'kalimba_mastery'
  | 'drum_pattern'
  | 'song'
  | 'piano_mastery'
  | 'practice_streak'
  | 'theme'
  | 'fx_preset'
  | 'sysex_patch'
  | 'telemetry'
  | 'studio_lab';

export interface SyncDocumentDef {
  key: string;
  type: SyncDocType;
  localId: string;
}

export interface SyncMetaEntry {
  updatedAt: number;
  dirty: boolean;
  remoteUpdatedAt: number;
}

export interface SyncMeta {
  migratedAt: number | null;
  docs: Record<string, SyncMetaEntry>;
}

export interface RemoteProjectRow {
  id: string;
  user_id: string;
  type: string;
  local_id: string;
  payload: unknown;
  updated_at: string;
  device_id: string | null;
}

export interface SyncConflict {
  key: string;
  type: SyncDocType;
  localId: string;
  localPayload: unknown;
  remotePayload: unknown;
  localUpdatedAt: number;
  remoteUpdatedAt: number;
}

export type ConflictChoice = 'mine' | 'theirs';

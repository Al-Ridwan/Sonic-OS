import { payloadsEqual } from './documents';
import type { ConflictChoice, SyncConflict } from './types';

export function remoteWins(localUpdatedAt: number, remoteUpdatedAt: number): boolean {
  return remoteUpdatedAt > localUpdatedAt;
}

export function isDivergentConflict(args: {
  localDirty: boolean;
  localPayload: unknown;
  remotePayload: unknown;
  localUpdatedAt: number;
  remoteUpdatedAt: number;
}): boolean {
  if (!args.localDirty) return false;
  if (payloadsEqual(args.localPayload, args.remotePayload)) return false;
  return args.remoteUpdatedAt !== args.localUpdatedAt;
}

export function resolveConflictPayload(
  conflict: SyncConflict,
  choice: ConflictChoice
): unknown {
  return choice === 'mine' ? conflict.localPayload : conflict.remotePayload;
}

export function lastWriteWinsPayload(args: {
  localPayload: unknown;
  remotePayload: unknown;
  localUpdatedAt: number;
  remoteUpdatedAt: number;
}): { payload: unknown; source: 'local' | 'remote' } {
  if (remoteWins(args.localUpdatedAt, args.remoteUpdatedAt)) {
    return { payload: args.remotePayload, source: 'remote' };
  }
  return { payload: args.localPayload, source: 'local' };
}

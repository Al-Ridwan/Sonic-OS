import { describe, expect, it } from 'vitest';
import {
  isDivergentConflict,
  lastWriteWinsPayload,
  resolveConflictPayload,
} from './conflict';
import { getSyncDocument, isSyncKey, payloadsEqual } from './documents';

describe('Sonic OS cloud sync conflict helpers', () => {
  it('maps localStorage keys onto generic document types', () => {
    expect(isSyncKey('sonic-os-kalimba-saved-tabs-v1')).toBe(true);
    expect(getSyncDocument('sonic-os-custom-beats-v1')?.type).toBe('drum_pattern');
    expect(getSyncDocument('sonic-os-musician-store-v1')?.type).toBe('app_store');
    expect(isSyncKey('unrelated-key')).toBe(false);
  });

  it('uses last-write-wins when only one side moved', () => {
    const winner = lastWriteWinsPayload({
      localPayload: { bpm: 90 },
      remotePayload: { bpm: 120 },
      localUpdatedAt: 10,
      remoteUpdatedAt: 20,
    });
    expect(winner.source).toBe('remote');
    expect(winner.payload).toEqual({ bpm: 120 });
  });

  it('flags divergent dirty edits for a keep-mine-or-theirs prompt', () => {
    expect(
      isDivergentConflict({
        localDirty: true,
        localPayload: { tab: '1 2 3' },
        remotePayload: { tab: '5 5 6' },
        localUpdatedAt: 50,
        remoteUpdatedAt: 80,
      })
    ).toBe(true);
    expect(
      isDivergentConflict({
        localDirty: false,
        localPayload: { tab: '1 2 3' },
        remotePayload: { tab: '5 5 6' },
        localUpdatedAt: 50,
        remoteUpdatedAt: 80,
      })
    ).toBe(false);
    expect(payloadsEqual({ a: 1 }, { a: 1 })).toBe(true);
  });

  it('resolves a prompt choice without inventing a third payload', () => {
    const conflict = {
      key: 'sonic-os-custom-beats-v1',
      type: 'drum_pattern' as const,
      localId: 'library',
      localPayload: { name: 'mine' },
      remotePayload: { name: 'theirs' },
      localUpdatedAt: 1,
      remoteUpdatedAt: 2,
    };
    expect(resolveConflictPayload(conflict, 'mine')).toEqual({ name: 'mine' });
    expect(resolveConflictPayload(conflict, 'theirs')).toEqual({ name: 'theirs' });
  });
});

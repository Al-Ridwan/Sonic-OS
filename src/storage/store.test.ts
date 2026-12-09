import { describe, it, expect } from 'vitest';
import {
  BUILTIN_PROGRESSIONS,
  DEFAULT_STORE,
  exportBackupJson,
  importBackupJson,
  restoreDefaultProgressions,
} from './store';

describe('Offline store & JSON backup', () => {
  it('round-trips valid backup JSON cleanly', () => {
    const json = exportBackupJson(DEFAULT_STORE);
    const res = importBackupJson(json);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.data.songs.length).toBe(DEFAULT_STORE.songs.length);
      expect(res.data.progressions.length).toBe(DEFAULT_STORE.progressions.length);
    }
  });

  it('rejects malformed or partial JSON without throwing', () => {
    expect(importBackupJson('{not valid json').ok).toBe(false);
    expect(importBackupJson('{"foo":"bar"}').ok).toBe(false);
  });

  it('restores deleted built-in jam tracks while keeping custom progressions', () => {
    const custom = { id: 'custom-1', name: 'My Custom Jam', content: 'Em7 A9', bpm: 100, updatedAt: 1 };
    const afterDelete = [custom, ...BUILTIN_PROGRESSIONS.slice(2)];
    const restored = restoreDefaultProgressions(afterDelete);
    expect(restored.some(p => p.id === 'custom-1')).toBe(true);
    expect(restored.some(p => p.id === 'starter-1')).toBe(true);
    expect(restored.some(p => p.id === 'starter-2')).toBe(true);
    expect(restored.length).toBe(BUILTIN_PROGRESSIONS.length + 1);
  });
});

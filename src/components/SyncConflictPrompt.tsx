import React, { useEffect, useState } from 'react';
import { resolvePendingConflict, subscribeConflicts } from '../sync/engine';
import type { SyncConflict } from '../sync/types';
import { Button, Panel } from './ui';

export const SyncConflictPrompt: React.FC = () => {
  const [conflict, setConflict] = useState<SyncConflict | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => subscribeConflicts(setConflict), []);

  if (!conflict) return null;

  const choose = async (choice: 'mine' | 'theirs') => {
    setBusy(true);
    try {
      await resolvePendingConflict(choice);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <Panel className="w-full max-w-md p-5 space-y-3 border border-amber-400/40">
        <h2 className="text-sm font-bold text-amber-200">Changed on another device</h2>
        <p className="text-xs text-slate-300 leading-relaxed">
          This {conflict.type.replace('_', ' ')} was edited here and on another device. Keep your
          copy, or replace it with the other device&apos;s copy.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button variant="neon" disabled={busy} onClick={() => void choose('mine')}>
            Keep mine
          </Button>
          <Button disabled={busy} onClick={() => void choose('theirs')}>
            Keep theirs
          </Button>
        </div>
      </Panel>
    </div>
  );
};

import React, { useState } from 'react';
import { Button, Notice, Panel } from '../../components/ui';
import { deleteSnapshot, loadSnapshots, recallSnapshot, saveSnapshot, type StudioSnapshot } from '../../studio/snapshots';
import { emitSyncApplied } from '../../sync/refresh';

export const SnapshotsView: React.FC = () => {
  const [name, setName] = useState('Evening studio');
  const [list, setList] = useState<StudioSnapshot[]>(() => loadSnapshots());
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = () => setList(loadSnapshots());

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-white">Studio Snapshots</h1>
        <p className="text-sm text-slate-300">Save the mixer, synth, theme, beats, and core local data, then recall the whole studio later.</p>
      </div>
      <Panel className="p-4 space-y-3">
        <label className="block space-y-1 text-xs text-slate-300">
          <span>Snapshot name</span>
          <input
            value={name}
            onChange={e => setName(e.target.value)}
            className="w-full rounded-xl bg-[#060a14] border border-slate-700 px-3 py-2 text-sm text-white outline-none"
          />
        </label>
        <Button
          variant="neon"
          onClick={() => {
            saveSnapshot(name);
            refresh();
            setNotice('Snapshot saved.');
          }}
        >
          Save snapshot
        </Button>
        {notice && <Notice>{notice}</Notice>}
        {list.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-700 bg-black/30 px-4 py-10 text-center space-y-2">
            <div className="text-sm font-semibold text-white">No snapshots yet</div>
            <p className="text-sm text-slate-300">Save the current studio to capture mixer levels, synth settings, and local songs in one recallable take.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {list.map(snap => (
              <div key={snap.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-black/30 px-3 py-2 text-sm text-slate-200">
                <div>
                  <div className="font-semibold text-white">{snap.name}</div>
                  <div className="text-xs text-slate-400">{new Date(snap.savedAt).toLocaleString()}</div>
                </div>
                <div className="flex gap-2">
                  <Button
                    onClick={() => {
                      const ok = recallSnapshot(snap.id);
                      if (ok) {
                        emitSyncApplied();
                        refresh();
                        setNotice(`Recalled "${snap.name}" in-memory without interrupting audio or MIDI.`);
                      } else {
                        setNotice('Could not recall snapshot.');
                      }
                    }}
                  >
                    Recall
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => {
                      deleteSnapshot(snap.id);
                      refresh();
                    }}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
};

import React, { useState } from 'react';
import { Button, Notice, Panel } from '../../components/ui';
import { deleteSnapshot, loadSnapshots, recallSnapshot, saveSnapshot, type StudioSnapshot } from '../../studio/snapshots';

export const SnapshotsView: React.FC = () => {
  const [name, setName] = useState('Evening studio');
  const [list, setList] = useState<StudioSnapshot[]>(() => loadSnapshots());
  const [notice, setNotice] = useState<string | null>(null);

  const refresh = () => setList(loadSnapshots());

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-white">Studio Snapshots</h1>
        <p className="text-xs text-slate-400">Save and recall the full studio: mixer, synth, theme, beats, and core local data.</p>
      </div>
      <Panel className="p-4 space-y-3">
        <input
          value={name}
          onChange={e => setName(e.target.value)}
          className="w-full rounded-xl bg-[#060a14] border border-slate-700 px-3 py-1.5 text-xs text-white outline-none"
        />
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
        <div className="space-y-2">
          {list.map(snap => (
            <div key={snap.id} className="flex items-center justify-between gap-2 text-xs text-slate-200">
              <span>{snap.name}</span>
              <div className="flex gap-2">
                <Button
                  onClick={() => {
                    recallSnapshot(snap.id);
                    window.location.reload();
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
      </Panel>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { Button, Notice, Panel } from '../../components/ui';
import { useMidi, useStudio } from '../../context/AppContext';
import {
  armMidiLearn,
  clearMidiMapping,
  getArmedMidiLearn,
  subscribeMidiMappings,
  type MidiLearnMapping,
} from '../../studio/midiLearn';
import { getLearnableCatalog, scanLearnableControls, type ScannedControl } from '../../studio/midiLearnDom';

const GROUP_ORDER = ['Mixer', 'Synth & FX', 'Sliders', 'Menus', 'Toggles', 'Number fields'];

export const MidiLearnView: React.FC = () => {
  const { midiConnected, connectGlobalMidi } = useMidi();
  const { activeTab } = useStudio();
  const [maps, setMaps] = useState<MidiLearnMapping[]>([]);
  const [armed, setArmed] = useState<string | null>(null);
  const [controls, setControls] = useState<ScannedControl[]>([]);

  useEffect(
    () =>
      subscribeMidiMappings(next => {
        setMaps(next);
        setArmed(getArmedMidiLearn());
      }),
    []
  );
  useEffect(() => {
    scanLearnableControls(document);
    setControls(getLearnableCatalog());
  }, [activeTab, maps]);

  const grouped = useMemo(() => {
    const buckets = new Map<string, ScannedControl[]>();
    controls.forEach(ctrl => {
      const group = ctrl.group || 'Sliders';
      buckets.set(group, [...(buckets.get(group) ?? []), ctrl]);
    });
    return GROUP_ORDER.filter(name => buckets.has(name)).map(name => ({ name, items: buckets.get(name)! }));
  }, [controls]);

  const mappingFor = (id: string) => maps.find(m => m.controlId === id);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-white">MIDI Learn</h1>
        <p className="text-sm text-slate-300">
          Map hardware knobs to studio controls. Open a tool, arm a control, then move a CC. Right-click any slider to arm it.
        </p>
      </div>
      <Panel className="p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {!midiConnected && (
            <Button variant="neon" onClick={() => void connectGlobalMidi()}>Connect MIDI</Button>
          )}
          <Button
            onClick={() => {
              scanLearnableControls(document);
              setControls(getLearnableCatalog());
            }}
          >
            Rescan visible controls
          </Button>
          <span className="ml-auto text-xs font-mono text-slate-300">
            {midiConnected ? 'MIDI connected' : 'MIDI offline'} · {maps.length} mapped · {controls.length} controls
          </span>
        </div>
        {armed && <Notice>Listening for a CC to map {armed}…</Notice>}
        {controls.length === 0 && (
          <Notice>Open a tool with sliders, then rescan. Previously seen mixer and tool controls stay listed.</Notice>
        )}
      </Panel>
      {grouped.map(group => (
        <Panel key={group.name} className="p-4 space-y-2">
          <h2 className="text-xs font-bold uppercase tracking-widest text-cyan-300">{group.name}</h2>
          <div className="divide-y divide-slate-800">
            {group.items.map(ctrl => {
              const mapped = mappingFor(ctrl.id);
              return (
                <div key={ctrl.id} className="flex items-center justify-between gap-3 py-2">
                  <div className="min-w-0">
                    <div className="text-sm text-white truncate">{ctrl.label}</div>
                    <div className="text-[11px] font-mono text-slate-400 truncate">
                      {ctrl.id} · {ctrl.kind}
                      {mapped ? ` · CC${mapped.cc}` : ' · unmapped'}
                    </div>
                  </div>
                  <div className="flex gap-2 shrink-0">
                    <Button
                      variant="toggle"
                      active={armed === ctrl.id}
                      onClick={() => {
                        armMidiLearn(ctrl.id);
                        setArmed(getArmedMidiLearn());
                      }}
                    >
                      {armed === ctrl.id ? 'Listening' : 'Learn'}
                    </Button>
                    <Button onClick={() => clearMidiMapping(ctrl.id)} disabled={!mapped}>Clear</Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Panel>
      ))}
      <Panel className="p-4 space-y-2">
        <h2 className="text-xs font-bold uppercase tracking-widest text-cyan-300">Active mappings</h2>
        {maps.length === 0 ? (
          <p className="text-sm text-slate-300">No mappings yet. Arm a control and move a hardware knob.</p>
        ) : (
          <div className="space-y-1">
            {maps.map(m => (
              <div key={`${m.controlId}-${m.cc}`} className="flex justify-between text-sm text-slate-200">
                <span className="truncate">{m.controlId}</span>
                <span className="font-mono text-cyan-200">CC{m.cc}</span>
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
};

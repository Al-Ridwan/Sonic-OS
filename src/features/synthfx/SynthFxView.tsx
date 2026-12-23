import React, { useEffect, useState } from 'react';
import { playSubtractiveNote, loadSubtractiveParams, saveSubtractiveParams, type SubtractiveParams } from '../../audio/subtractive';
import { getMixerState, setFxRack, subscribeMixer, type FxRackState } from '../../audio/studioBus';
import { Button, Knob, Panel, Select } from '../../components/ui';
import { registerLearnControl, subscribeMidiLearnValues } from '../../studio/midiLearn';

export const SynthFxView: React.FC = () => {
  const [params, setParams] = useState<SubtractiveParams>(() => loadSubtractiveParams());
  const [fx, setFx] = useState<FxRackState>(() => getMixerState().fx);

  useEffect(() => subscribeMixer(state => setFx(state.fx)), []);
  const update = (patch: Partial<SubtractiveParams>) => {
    setParams(prev => {
      const next = { ...prev, ...patch };
      saveSubtractiveParams(next);
      return next;
    });
  };

  useEffect(() => {
    registerLearnControl('synth.cutoff', 200, 8000);
    registerLearnControl('synth.resonance', 0.2, 18);
    registerLearnControl('synth.attack', 0.004, 0.8);
    registerLearnControl('synth.decay', 0.02, 1.2);
    registerLearnControl('synth.sustain', 0.05, 1);
    registerLearnControl('synth.release', 0.04, 1.6);
    registerLearnControl('synth.detune', 0, 24);
    return subscribeMidiLearnValues((id, value) => {
      setParams(prev => {
        const next =
          id === 'synth.cutoff'
            ? { ...prev, cutoff: value }
            : id === 'synth.resonance'
              ? { ...prev, resonance: value }
              : id === 'synth.attack'
                ? { ...prev, attack: value }
                : id === 'synth.decay'
                  ? { ...prev, decay: value }
                  : id === 'synth.sustain'
                    ? { ...prev, sustain: value }
                    : id === 'synth.release'
                      ? { ...prev, release: value }
                      : id === 'synth.detune'
                        ? { ...prev, detune: value }
                        : prev;
        if (next !== prev) saveSubtractiveParams(next);
        return next;
      });
    });
  }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-white">Subtractive Synth &amp; Studio FX</h1>
        <p className="text-xs text-slate-400">Filters, envelopes, and the shared reverb / delay / chorus rack for synth and drums.</p>
      </div>
      <Panel className="p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <Select value={params.wave} onChange={e => update({ wave: e.target.value as OscillatorType })}>
            <option value="sawtooth">Saw</option>
            <option value="square">Square</option>
            <option value="triangle">Triangle</option>
            <option value="sine">Sine</option>
          </Select>
          <Select value={params.filterType} onChange={e => update({ filterType: e.target.value as BiquadFilterType })}>
            <option value="lowpass">Low-pass</option>
            <option value="highpass">High-pass</option>
            <option value="bandpass">Band-pass</option>
          </Select>
          <Button variant="neon" onClick={() => playSubtractiveNote(60, 1.1)}>Play C4</Button>
          <Button onClick={() => playSubtractiveNote(67, 1.1)}>Play G4</Button>
        </div>
        <Knob learnId="synth.cutoff" label="Cutoff" value={params.cutoff} min={200} max={8000} step={10} onChange={cutoff => update({ cutoff })} />
        <Knob learnId="synth.resonance" label="Resonance" value={params.resonance} min={0.2} max={18} step={0.1} onChange={resonance => update({ resonance })} />
        <Knob learnId="synth.attack" label="Attack" value={params.attack} min={0.004} max={0.8} step={0.005} onChange={attack => update({ attack })} />
        <Knob learnId="synth.decay" label="Decay" value={params.decay} min={0.02} max={1.2} step={0.01} onChange={decay => update({ decay })} />
        <Knob learnId="synth.sustain" label="Sustain" value={params.sustain} min={0.05} max={1} step={0.01} onChange={sustain => update({ sustain })} />
        <Knob learnId="synth.release" label="Release" value={params.release} min={0.04} max={1.6} step={0.01} onChange={release => update({ release })} />
        <Knob learnId="synth.detune" label="Detune" value={params.detune} min={0} max={24} step={0.5} onChange={detune => update({ detune })} />
      </Panel>
      <Panel className="p-4 space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-cyan-300">Effects Rack</h2>
        <Knob learnId="fx.reverb" label="Reverb" value={fx.reverb} min={0} max={0.8} step={0.01} onChange={reverb => setFxRack({ reverb })} />
        <Knob learnId="fx.delay" label="Delay" value={fx.delay} min={0} max={0.7} step={0.01} onChange={delay => setFxRack({ delay })} />
        <Knob learnId="fx.delayTime" label="Delay Time" value={fx.delayTime} min={0.05} max={0.9} step={0.01} onChange={delayTime => setFxRack({ delayTime })} />
        <Knob learnId="fx.chorus" label="Chorus" value={fx.chorus} min={0} max={0.6} step={0.01} onChange={chorus => setFxRack({ chorus })} />
      </Panel>
    </div>
  );
};

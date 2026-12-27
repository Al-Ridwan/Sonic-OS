import React, { useEffect, useRef, useState } from 'react';
import {
  allSubtractiveNotesOff,
  playSubtractiveNote,
  subtractiveNoteOff,
  subtractiveNoteOn,
  loadSubtractiveParams,
  saveSubtractiveParams,
  type SubtractiveParams,
} from '../../audio/subtractive';
import { getMixerState, setFxRack, subscribeMixer, type FxRackState } from '../../audio/studioBus';
import { PianoKeyboardSVG } from '../../components/PianoKeyboardSVG';
import { Button, Knob, Panel, Select } from '../../components/ui';
import { useStudio } from '../../context/AppContext';
import { registerLearnControl, subscribeMidiLearnValues } from '../../studio/midiLearn';

const KEY_START = 48;
const KEY_END = 72;

export const SynthFxView: React.FC = () => {
  const { a4Hz } = useStudio();
  const [params, setParams] = useState<SubtractiveParams>(() => loadSubtractiveParams());
  const [fx, setFx] = useState<FxRackState>(() => getMixerState().fx);
  const [held, setHeld] = useState<number[]>([]);
  const pointerMidisRef = useRef<Map<number, number>>(new Map());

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
    registerLearnControl('fx.reverb', 0, 0.8);
    registerLearnControl('fx.delay', 0, 0.7);
    registerLearnControl('fx.delayTime', 0.05, 0.9);
    registerLearnControl('fx.chorus', 0, 0.6);
    return subscribeMidiLearnValues((id, value) => {
      if (id === 'fx.reverb') return setFxRack({ reverb: value });
      if (id === 'fx.delay') return setFxRack({ delay: value });
      if (id === 'fx.delayTime') return setFxRack({ delayTime: value });
      if (id === 'fx.chorus') return setFxRack({ chorus: value });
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

  const syncHeldState = () => {
    setHeld(Array.from(new Set(pointerMidisRef.current.values())));
  };

  const press = (pointerId: number, midi: number) => {
    const prev = pointerMidisRef.current.get(pointerId);
    if (prev === midi) return;
    if (prev !== undefined && !Array.from(pointerMidisRef.current.values()).includes(prev)) {
      subtractiveNoteOff(prev);
    }
    const alreadyHeld = Array.from(pointerMidisRef.current.values()).includes(midi);
    pointerMidisRef.current.set(pointerId, midi);
    if (!alreadyHeld) subtractiveNoteOn(midi, 100, undefined, a4Hz);
    syncHeldState();
  };

  const releasePointer = (pointerId: number) => {
    const midi = pointerMidisRef.current.get(pointerId);
    if (midi === undefined) return;
    pointerMidisRef.current.delete(pointerId);
    const stillHeld = Array.from(pointerMidisRef.current.values()).includes(midi);
    if (!stillHeld) subtractiveNoteOff(midi);
    syncHeldState();
  };

  useEffect(() => () => allSubtractiveNotesOff(), []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-white">Subtractive Synth &amp; Studio FX</h1>
        <p className="text-sm text-slate-300">Shape the oscillator, filter, and envelope, then play the keyboard. The FX rack is shared with the rest of the studio.</p>
      </div>
      <Panel className="p-4 space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1 text-xs text-slate-300">
            <span>Wave</span>
            <Select aria-label="Oscillator wave" value={params.wave} onChange={e => update({ wave: e.target.value as OscillatorType })}>
              <option value="sawtooth">Saw</option>
              <option value="square">Square</option>
              <option value="triangle">Triangle</option>
              <option value="sine">Sine</option>
            </Select>
          </label>
          <label className="space-y-1 text-xs text-slate-300">
            <span>Filter</span>
            <Select aria-label="Filter type" value={params.filterType} onChange={e => update({ filterType: e.target.value as BiquadFilterType })}>
              <option value="lowpass">Low-pass</option>
              <option value="highpass">High-pass</option>
              <option value="bandpass">Band-pass</option>
            </Select>
          </label>
          <Button variant="neon" onClick={() => playSubtractiveNote(60, 1.1, 100, undefined, 0, a4Hz)}>Play C4</Button>
          <Button onClick={() => playSubtractiveNote(67, 1.1, 100, undefined, 0, a4Hz)}>Play G4</Button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3">
          <Knob learnId="synth.cutoff" label="Cutoff" value={params.cutoff} min={200} max={8000} step={10} onChange={cutoff => update({ cutoff })} formatValue={v => `${Math.round(v)} Hz`} className="w-full" inputClassName="flex-1" />
          <Knob learnId="synth.resonance" label="Resonance" value={params.resonance} min={0.2} max={18} step={0.1} onChange={resonance => update({ resonance })} className="w-full" inputClassName="flex-1" />
          <Knob learnId="synth.attack" label="Attack" value={params.attack} min={0.004} max={0.8} step={0.005} onChange={attack => update({ attack })} formatValue={v => `${Math.round(v * 1000)} ms`} className="w-full" inputClassName="flex-1" />
          <Knob learnId="synth.decay" label="Decay" value={params.decay} min={0.02} max={1.2} step={0.01} onChange={decay => update({ decay })} formatValue={v => `${Math.round(v * 1000)} ms`} className="w-full" inputClassName="flex-1" />
          <Knob learnId="synth.sustain" label="Sustain" value={params.sustain} min={0.05} max={1} step={0.01} onChange={sustain => update({ sustain })} formatValue={v => `${Math.round(v * 100)}%`} className="w-full" inputClassName="flex-1" />
          <Knob learnId="synth.release" label="Release" value={params.release} min={0.04} max={1.6} step={0.01} onChange={release => update({ release })} formatValue={v => `${Math.round(v * 1000)} ms`} className="w-full" inputClassName="flex-1" />
          <Knob learnId="synth.detune" label="Detune" value={params.detune} min={0} max={24} step={0.5} onChange={detune => update({ detune })} formatValue={v => `${v.toFixed(1)} ct`} className="w-full" inputClassName="flex-1" />
        </div>
      </Panel>
      <Panel className="p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-widest text-cyan-300">Keyboard</h2>
          <span className="text-xs text-slate-400">C3 to C5 · click or tap a key</span>
        </div>
        <div
          className="touch-none select-none"
          onPointerDown={e => {
            const key = (e.target as Element).closest('[data-midi]');
            const midi = Number(key?.getAttribute('data-midi'));
            if (Number.isFinite(midi)) {
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              press(e.pointerId, midi);
            }
          }}
          onPointerUp={e => releasePointer(e.pointerId)}
          onPointerCancel={e => releasePointer(e.pointerId)}
        >
          <PianoKeyboardSVG startMidi={KEY_START} endMidi={KEY_END} activeMidiNotes={held} interactive={false} />
        </div>
      </Panel>
      <Panel className="p-4 space-y-3">
        <h2 className="text-xs font-bold uppercase tracking-widest text-cyan-300">Effects Rack</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-3">
          <Knob learnId="fx.reverb" label="Reverb" value={fx.reverb} min={0} max={0.8} step={0.01} onChange={reverb => setFxRack({ reverb })} formatValue={v => `${Math.round(v * 100)}%`} className="w-full" inputClassName="flex-1" />
          <Knob learnId="fx.delay" label="Delay" value={fx.delay} min={0} max={0.7} step={0.01} onChange={delay => setFxRack({ delay })} formatValue={v => `${Math.round(v * 100)}%`} className="w-full" inputClassName="flex-1" />
          <Knob learnId="fx.delayTime" label="Delay Time" value={fx.delayTime} min={0.05} max={0.9} step={0.01} onChange={delayTime => setFxRack({ delayTime })} formatValue={v => `${Math.round(v * 1000)} ms`} className="w-full" inputClassName="flex-1" />
          <Knob learnId="fx.chorus" label="Chorus" value={fx.chorus} min={0} max={0.6} step={0.01} onChange={chorus => setFxRack({ chorus })} formatValue={v => `${Math.round(v * 100)}%`} className="w-full" inputClassName="flex-1" />
        </div>
      </Panel>
    </div>
  );
};

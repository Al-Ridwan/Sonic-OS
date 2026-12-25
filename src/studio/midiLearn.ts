import { applyLearnedValue } from './midiLearnDom';

export interface MidiLearnMapping {
  controlId: string;
  cc: number;
  channel: number;
  min: number;
  max: number;
}

const LEARN_KEY = 'sonic-os-midi-learn-v1';

type MappingListener = (maps: MidiLearnMapping[]) => void;
type ValueListener = (controlId: string, value: number) => void;

let mappings: MidiLearnMapping[] = loadMappings();
let armedControl: string | null = null;
const mapListeners = new Set<MappingListener>();
const valueListeners = new Set<ValueListener>();
const controlRanges = new Map<string, { min: number; max: number }>();

function loadMappings(): MidiLearnMapping[] {
  try {
    const raw = localStorage.getItem(LEARN_KEY);
    return raw ? (JSON.parse(raw) as MidiLearnMapping[]) : [];
  } catch {
    return [];
  }
}

function persist(): void {
  try {
    localStorage.setItem(LEARN_KEY, JSON.stringify(mappings));
  } catch {
    // ignore
  }
  mapListeners.forEach(fn => fn(mappings));
}

export function getMidiMappings(): MidiLearnMapping[] {
  return mappings;
}

export function subscribeMidiMappings(listener: MappingListener): () => void {
  mapListeners.add(listener);
  listener(mappings);
  return () => mapListeners.delete(listener);
}

export function subscribeMidiLearnValues(listener: ValueListener): () => void {
  valueListeners.add(listener);
  return () => valueListeners.delete(listener);
}

export function registerLearnControl(controlId: string, min: number, max: number): void {
  controlRanges.set(controlId, { min, max });
}

export function armMidiLearn(controlId: string | null): void {
  armedControl = controlId;
}

export function getArmedMidiLearn(): string | null {
  return armedControl;
}

export function clearMidiMapping(controlId: string): void {
  mappings = mappings.filter(m => m.controlId !== controlId);
  persist();
}

export function handleMidiCc(cc: number, value: number, channel: number): void {
  if (armedControl) {
    const range = controlRanges.get(armedControl) ?? { min: 0, max: 1 };
    mappings = [
      ...mappings.filter(m => m.controlId !== armedControl && !(m.cc === cc && m.channel === channel)),
      { controlId: armedControl, cc, channel, min: range.min, max: range.max },
    ];
    armedControl = null;
    persist();
  }
  mappings
    .filter(m => m.cc === cc && m.channel === channel)
    .forEach(m => {
      const scaled = m.min + (value / 127) * (m.max - m.min);
      valueListeners.forEach(fn => fn(m.controlId, scaled));
      if (typeof document !== 'undefined') {
        applyLearnedValue(m.controlId, scaled);
      }
    });
}

export function ccToNormalized(value: number): number {
  return Math.max(0, Math.min(1, value / 127));
}

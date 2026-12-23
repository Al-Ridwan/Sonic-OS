export type SessionTrack = 'synth' | 'drums' | 'midi' | 'bass' | 'metro';

export interface SessionEvent {
  t: number;
  track: SessionTrack;
  kind: 'note' | 'chord' | 'drum' | 'click';
  midi?: number[];
  pad?: string;
  durationMs?: number;
}

export interface SessionTake {
  id: string;
  startedAt: number;
  events: SessionEvent[];
}

let recording = false;
let startedAt = 0;
let events: SessionEvent[] = [];
let history: SessionEvent[] = [];
const listeners = new Set<(take: SessionTake | null, isRecording: boolean) => void>();

function emit(): void {
  const take = recording || events.length > 0 ? { id: 'live', startedAt, events: [...events] } : null;
  listeners.forEach(fn => fn(take, recording));
}

export function subscribeSession(listener: (take: SessionTake | null, isRecording: boolean) => void): () => void {
  listeners.add(listener);
  listener(events.length ? { id: 'live', startedAt, events: [...events] } : null, recording);
  return () => listeners.delete(listener);
}

export function isSessionRecording(): boolean {
  return recording;
}

export function startSessionRecording(): void {
  recording = true;
  startedAt = performance.now();
  events = [];
  emit();
}

export function stopSessionRecording(): SessionTake {
  recording = false;
  const take = { id: `take-${Date.now()}`, startedAt, events: [...events] };
  emit();
  return take;
}

export function getSessionEvents(): SessionEvent[] {
  return [...events];
}

export function recordSessionEvent(event: Omit<SessionEvent, 't'>): void {
  const stamped = { ...event, t: recording ? performance.now() - startedAt : Date.now() };
  history = [...history.slice(-511), stamped];
  if (!recording) return;
  events.push({ ...event, t: stamped.t });
  emit();
}

export function getNoteHistory(): SessionEvent[] {
  return [...history];
}

export function clearSession(): void {
  recording = false;
  events = [];
  emit();
}

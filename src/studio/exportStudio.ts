import { encodeAudioBuffersToWav } from '../audio/wavExport';
import { getAudioContext } from '../audio/context';
import { getMasterRecordStream } from '../audio/studioBus';
import { downloadMidiFile } from '../theory/midiExport';
import type { AppStore } from '../storage/store';
import { buildCurrentToolMidi } from './currentMidi';
import { getSessionEvents } from './sessionRecorder';
import { captureShareableSnapshot, encodeSharePayload } from './snapshots';

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}

interface ActiveCapture {
  recorder: MediaRecorder;
  chunks: Blob[];
  stopped: Promise<void>;
}

let activeCapture: ActiveCapture | null = null;

function createRecorder(): ActiveCapture {
  const stream = getMasterRecordStream();
  const preferredMime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(m =>
    MediaRecorder.isTypeSupported(m)
  );
  const recorder = preferredMime
    ? new MediaRecorder(stream, { mimeType: preferredMime })
    : new MediaRecorder(stream);
  const chunks: Blob[] = [];
  recorder.ondataavailable = e => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  const stopped = new Promise<void>(resolve => {
    recorder.onstop = () => resolve();
  });
  return { recorder, chunks, stopped };
}

async function finishCapture(capture: ActiveCapture): Promise<Blob | null> {
  if (capture.recorder.state !== 'inactive') capture.recorder.stop();
  await capture.stopped;
  const webm = new Blob(capture.chunks, { type: capture.recorder.mimeType || 'audio/webm' });
  if (webm.size === 0) return null;
  try {
    const ctx = getAudioContext();
    const buffer = await ctx.decodeAudioData(await webm.arrayBuffer());
    return encodeAudioBuffersToWav([{ buffer, volume: 1, muted: false }]);
  } catch {
    return null;
  }
}

export function isWavCaptureActive(): boolean {
  return activeCapture !== null;
}

export function startMasterWavCapture(): void {
  if (activeCapture) return;
  activeCapture = createRecorder();
  activeCapture.recorder.start();
}

export async function stopMasterWavCapture(): Promise<Blob | null> {
  if (!activeCapture) return null;
  const capture = activeCapture;
  activeCapture = null;
  return finishCapture(capture);
}

export async function recordMasterWav(durationMs?: number): Promise<Blob | null> {
  if (!durationMs || durationMs <= 0) {
    startMasterWavCapture();
    return null;
  }
  const capture = createRecorder();
  capture.recorder.start();
  await new Promise(resolve => window.setTimeout(resolve, durationMs));
  return finishCapture(capture);
}

export function sessionExportDurationMs(): number {
  const events = getSessionEvents();
  if (events.length === 0) return 0;
  const last = events[events.length - 1];
  return Math.max(1000, last.t + (last.durationMs ?? 800) + 600);
}

export async function exportFullSessionWav(replay: () => void): Promise<Blob | null> {
  const durationMs = sessionExportDurationMs();
  if (durationMs <= 0) return null;
  const capture = createRecorder();
  capture.recorder.start();
  replay();
  await new Promise(resolve => window.setTimeout(resolve, durationMs));
  return finishCapture(capture);
}

export function exportCurrentMidi(tab: string, bpm: number, store: AppStore, filename: string): boolean {
  const events = buildCurrentToolMidi(tab, bpm, store);
  if (events.length === 0) return false;
  downloadMidiFile(events, bpm, filename);
  return true;
}

export function buildShareLink(tab: string): string {
  const payload = {
    tab,
    snapshot: captureShareableSnapshot('Shared studio'),
  };
  const url = new URL(window.location.href);
  url.hash = `#/${tab}?share=${encodeSharePayload(payload)}`;
  return url.toString();
}

export async function copyShareLink(tab: string): Promise<string> {
  const link = buildShareLink(tab);
  try {
    await navigator.clipboard.writeText(link);
  } catch {
    // clipboard may be blocked; still return the link
  }
  return link;
}

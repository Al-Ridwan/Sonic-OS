import React, { useEffect, useMemo, useRef, useState } from 'react';
import { playChordAudio, playSingleNote } from '../../audio/synth';
import { triggerDrumPad, type DrumPadId } from '../../audio/drumMachine';
import { Button, Notice, Panel, Transport } from '../../components/ui';
import { useStudio } from '../../context/AppContext';
import { downloadBlob, exportFullSessionWav } from '../../studio/exportStudio';
import {
  clearSession,
  getSessionEvents,
  startSessionRecording,
  stopSessionRecording,
  subscribeSession,
  type SessionEvent,
  type SessionTrack,
} from '../../studio/sessionRecorder';

const LANES: { id: SessionTrack; label: string; color: string }[] = [
  { id: 'synth', label: 'Synth', color: 'bg-cyan-400' },
  { id: 'drums', label: 'Drums', color: 'bg-amber-400' },
  { id: 'midi', label: 'MIDI', color: 'bg-fuchsia-400' },
  { id: 'bass', label: 'Bass', color: 'bg-emerald-400' },
  { id: 'metro', label: 'Click', color: 'bg-slate-400' },
];

export const SessionView: React.FC = () => {
  const { instrument } = useStudio();
  const [recording, setRecording] = useState(false);
  const [events, setEvents] = useState<SessionEvent[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const replayTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      replayTimersRef.current.forEach(id => window.clearTimeout(id));
      replayTimersRef.current = [];
    };
  }, []);

  useEffect(() => subscribeSession((take, isRec) => {
    setRecording(isRec);
    setEvents(take?.events ?? []);
  }), []);

  const durationMs = useMemo(() => {
    if (events.length === 0) return 4000;
    const last = events[events.length - 1];
    return Math.max(4000, last.t + (last.durationMs ?? 400) + 400);
  }, [events]);

  const bounce = async () => {
    setNotice('Bouncing the full session…');
    const blob = await exportFullSessionWav(replay);
    if (!blob) {
      setNotice('Bounce failed. Record a session first.');
      return;
    }
    downloadBlob(blob, 'sonic-os-session.wav');
    setNotice('Full session bounced to WAV.');
  };

  const replay = () => {
    replayTimersRef.current.forEach(id => window.clearTimeout(id));
    replayTimersRef.current = [];
    const take = getSessionEvents();
    take.forEach(ev => {
      const id = window.setTimeout(() => {
        if (ev.kind === 'drum' && ev.pad) triggerDrumPad(ev.pad as DrumPadId);
        else if (ev.midi && ev.midi.length > 1) playChordAudio(ev.midi, instrument);
        else if (ev.midi?.[0] !== undefined) playSingleNote(ev.midi[0], instrument);
      }, ev.t);
      replayTimersRef.current.push(id);
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-white">Session Recorder</h1>
        <p className="text-sm text-slate-300">Arm record, play any tool, then bounce the full take. Events land on the timeline below.</p>
      </div>
      <Panel className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Transport
            record
            playing={recording}
            onToggle={() => (recording ? stopSessionRecording() : startSessionRecording())}
            playLabel="Record session"
            stopLabel="Stop session"
          />
          <Button onClick={replay} disabled={events.length === 0}>Replay take</Button>
          <Button variant="neon" onClick={() => void bounce()} disabled={events.length === 0}>Bounce WAV</Button>
          <Button onClick={clearSession} disabled={events.length === 0 && !recording}>Clear</Button>
          <span className={`ml-auto text-xs font-mono ${recording ? 'text-rose-300' : 'text-slate-400'}`}>
            {recording ? 'Recording' : `${events.length} events`} · {(durationMs / 1000).toFixed(1)}s
          </span>
        </div>
        {notice && <Notice>{notice}</Notice>}
        <div className="space-y-2">
          <div className="flex justify-between text-[11px] font-mono text-slate-400 px-16">
            <span>0.0s</span>
            <span>{(durationMs / 2000).toFixed(1)}s</span>
            <span>{(durationMs / 1000).toFixed(1)}s</span>
          </div>
          {LANES.map(lane => {
            const laneEvents = events.filter(ev => ev.track === lane.id);
            return (
              <div key={lane.id} className="flex items-center gap-3">
                <div className="w-14 text-xs font-semibold text-slate-300">{lane.label}</div>
                <div className="relative flex-1 h-9 rounded-lg bg-black/40 border border-slate-800 overflow-hidden">
                  {laneEvents.map((ev, idx) => (
                    <span
                      key={`${ev.t}-${idx}`}
                      title={`${Math.round(ev.t)} ms · ${ev.kind} ${ev.pad ?? ev.midi?.join(',') ?? ''}`}
                      className={`absolute top-1.5 h-6 w-1.5 rounded-full ${lane.color}`}
                      style={{ left: `${Math.min(98, (ev.t / durationMs) * 100)}%` }}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
        {events.length === 0 ? (
          <Notice>No events yet. Press Record session, then play synth, drums, or MIDI in any tool.</Notice>
        ) : (
          <div className="max-h-40 overflow-y-auto text-xs font-mono text-slate-300 space-y-1">
            {events.map((ev, idx) => (
              <div key={`${ev.t}-${idx}`}>
                {(ev.t / 1000).toFixed(2)}s · {ev.track} · {ev.kind} {ev.pad ?? ev.midi?.join(',') ?? ''}
              </div>
            ))}
          </div>
        )}
      </Panel>
    </div>
  );
};

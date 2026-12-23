import React, { useEffect, useState } from 'react';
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
} from '../../studio/sessionRecorder';

export const SessionView: React.FC = () => {
  const { instrument } = useStudio();
  const [recording, setRecording] = useState(false);
  const [events, setEvents] = useState<SessionEvent[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => subscribeSession((take, isRec) => {
    setRecording(isRec);
    setEvents(take?.events ?? []);
  }), []);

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
    const take = getSessionEvents();
    take.forEach(ev => {
      window.setTimeout(() => {
        if (ev.kind === 'drum' && ev.pad) triggerDrumPad(ev.pad as DrumPadId);
        else if (ev.midi && ev.midi.length > 1) playChordAudio(ev.midi, instrument);
        else if (ev.midi?.[0] !== undefined) playSingleNote(ev.midi[0], instrument);
      }, ev.t);
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold text-white">Session Recorder</h1>
        <p className="text-xs text-slate-400">Capture notes, chords, and drums across tools into one take, then bounce audio.</p>
      </div>
      <Panel className="p-4 space-y-3">
        <div className="flex flex-wrap gap-2">
          <Transport
            playing={recording}
            onToggle={() => (recording ? stopSessionRecording() : startSessionRecording())}
            playLabel="Record session"
            stopLabel="Stop session"
          />
          <Button onClick={replay} disabled={events.length === 0}>Replay take</Button>
          <Button variant="neon" onClick={() => void bounce()}>Bounce WAV</Button>
          <Button onClick={clearSession}>Clear</Button>
        </div>
        {notice && <Notice>{notice}</Notice>}
        <div className="max-h-64 overflow-y-auto text-[11px] font-mono text-slate-300 space-y-1">
          {events.length === 0 && <div>No events yet. Arm record, then play any tool.</div>}
          {events.map((ev, idx) => (
            <div key={`${ev.t}-${idx}`}>
              {Math.round(ev.t)} ms · {ev.track} · {ev.kind} {ev.pad ?? ev.midi?.join(',') ?? ''}
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
};

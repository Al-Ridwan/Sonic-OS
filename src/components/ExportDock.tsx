import React, { useState } from 'react';
import { Button, Notice, Panel } from './ui';
import { useStudio } from '../context/AppContext';
import {
  copyShareLink,
  downloadBlob,
  exportCurrentMidi,
  exportFullSessionWav,
  isWavCaptureActive,
  startMasterWavCapture,
  stopMasterWavCapture,
} from '../studio/exportStudio';
import { playChordAudio, playSingleNote } from '../audio/synth';
import { triggerDrumPad, type DrumPadId } from '../audio/drumMachine';
import { getSessionEvents } from '../studio/sessionRecorder';

export const ExportDock: React.FC = () => {
  const { activeTab, bpm, store, instrument } = useStudio();
  const [open, setOpen] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const replaySession = () => {
    getSessionEvents().forEach(ev => {
      window.setTimeout(() => {
        if (ev.kind === 'drum' && ev.pad) triggerDrumPad(ev.pad as DrumPadId);
        else if (ev.midi && ev.midi.length > 1) playChordAudio(ev.midi, instrument);
        else if (ev.midi?.[0] !== undefined) playSingleNote(ev.midi[0], instrument);
      }, ev.t);
    });
  };

  return (
    <div className="fixed bottom-[5.75rem] md:bottom-5 left-4 md:left-[17.5rem] z-50 flex flex-col items-start gap-2">
      {open && (
        <Panel className="p-3 w-60 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-widest text-cyan-300">One-tap Export</div>
          <Button
            className="w-full"
            variant={capturing ? 'danger' : 'ghost'}
            onClick={() => {
              if (!capturing && !isWavCaptureActive()) {
                startMasterWavCapture();
                setCapturing(true);
                setNotice('Recording master audio. Play the full session, then stop.');
                return;
              }
              void stopMasterWavCapture().then(blob => {
                setCapturing(false);
                if (!blob) {
                  setNotice('WAV export failed.');
                  return;
                }
                downloadBlob(blob, `sonic-os-${activeTab}.wav`);
                setNotice('Full WAV downloaded.');
              });
            }}
          >
            {capturing ? 'Stop & save WAV' : 'Record full WAV'}
          </Button>
          <Button
            className="w-full"
            onClick={() => {
              setNotice('Bouncing the full recorded session…');
              void exportFullSessionWav(replaySession).then(blob => {
                if (!blob) {
                  setNotice('No session events to bounce. Use Record full WAV instead.');
                  return;
                }
                downloadBlob(blob, 'sonic-os-session.wav');
                setNotice('Full session WAV downloaded.');
              });
            }}
          >
            Export session WAV
          </Button>
          <Button
            className="w-full"
            onClick={() => {
              const ok = exportCurrentMidi(activeTab, bpm, store, `sonic-os-${activeTab}.mid`);
              setNotice(ok ? 'MIDI downloaded from the current tool or arrangement.' : 'MIDI export failed.');
            }}
          >
            Export MIDI
          </Button>
          <Button
            className="w-full"
            onClick={() => {
              void copyShareLink(activeTab).then(link => setNotice(`Share link ready: ${link}`));
            }}
          >
            Copy share link
          </Button>
          {notice && <Notice className="break-all">{notice}</Notice>}
        </Panel>
      )}
      <Button variant="neon" onClick={() => setOpen(o => !o)}>Export</Button>
    </div>
  );
};

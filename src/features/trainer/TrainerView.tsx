import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Usb, Trophy, RotateCcw } from 'lucide-react';
import { getAudioContext } from '../../audio/context';
import { detectPitchFromBuffer } from '../../audio/pitch';
import { playSingleNote } from '../../audio/synth';
import { GuitarFretboardSVG } from '../../components/GuitarFretboardSVG';
import { PianoKeyboardSVG } from '../../components/PianoKeyboardSVG';
import { useMidi, useStudio } from '../../context/AppContext';
import { freqToNoteInfo, mod12, pitchClassToName, SHARP_NOTES } from '../../theory/notes';
import { STANDARD_GUITAR_HIGH_TO_LOW } from '../../theory/scales';

export const TrainerView: React.FC = () => {
  const { instrument, preferFlats, a4Hz } = useStudio();
  const {
    midiConnected,
    activeMidiNotes: globalMidiNotes,
    lastMidiEvent,
    midiError: globalMidiError,
    connectGlobalMidi,
    disconnectGlobalMidi,
  } = useMidi();
  const [targetPc, setTargetPc] = useState(() => Math.floor(Math.random() * 12));
  const [pianoRange, setPianoRange] = useState<'88' | '61' | '49' | '25'>('88');
  const [guitarFrets, setGuitarFrets] = useState<12 | 15 | 22>(22);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [status, setStatus] = useState<string>('Tap the note on screen, play a MIDI keyboard, or play your real instrument into the mic!');
  const [micOn, setMicOn] = useState(false);

  const targetRef = useRef(targetPc);
  targetRef.current = targetPc;

  const streamRef = useRef<MediaStream | null>(null);
  const srcRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const startingMicRef = useRef(false);
  const a4Ref = useRef(a4Hz);
  a4Ref.current = a4Hz;
  const preferFlatsRef = useRef(preferFlats);
  preferFlatsRef.current = preferFlats;
  const rafRef = useRef<number>(0);
  const cooldownRef = useRef<number>(0);

  const checkHit = (pc: number, source: string) => {
    const now = performance.now();
    if (now - cooldownRef.current < 450) return;
    if (mod12(pc) === targetRef.current) {
      cooldownRef.current = now;
      playSingleNote(60 + targetRef.current, instrument, 1.0);
      setScore(s => s + 1);
      setStreak(st => st + 1);
      const next = (targetRef.current + 1 + Math.floor(Math.random() * 11)) % 12;
      setTargetPc(next);
      setStatus(`Hit via ${source}! Now find ${pitchClassToName(next, preferFlatsRef.current)}.`);
    } else if (source === 'Tap' || source === 'MIDI') {
      setStreak(0);
      setStatus(`That was ${pitchClassToName(pc, preferFlatsRef.current)} — keep looking for ${pitchClassToName(targetRef.current, preferFlatsRef.current)}!`);
    }
  };

  // React to Global Web MIDI notes automatically!
  useEffect(() => {
    if (lastMidiEvent && lastMidiEvent.type === 'on') {
      checkHit(mod12(lastMidiEvent.midi), 'MIDI');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastMidiEvent]);

  const stopMic = () => {
    cancelAnimationFrame(rafRef.current);
    try {
      srcRef.current?.disconnect();
    } catch {
      // ignore
    }
    srcRef.current = null;
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setMicOn(false);
  };

  useEffect(() => {
    return () => {
      stopMic();
    };
  }, []);

  const startMic = async () => {
    if (startingMicRef.current) return;
    startingMicRef.current = true;
    try {
      const ctx = getAudioContext();
      if (ctx.state === 'suspended') void ctx.resume();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      await ctx.resume().catch(() => {});
      const src = ctx.createMediaStreamSource(stream);
      srcRef.current = src;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      src.connect(analyser);
      streamRef.current = stream;
      setMicOn(true);

      const buf = new Float32Array(analyser.fftSize);
      const loop = () => {
        if (!streamRef.current) return;
        analyser.getFloatTimeDomainData(buf);
        const res = detectPitchFromBuffer(buf, ctx.sampleRate);
        if (res.freq) {
          const info = freqToNoteInfo(res.freq, a4Ref.current);
          if (Math.abs(info.cents) < 22) {
            checkHit(mod12(info.midi), 'Mic');
          }
        }
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);
    } catch {
      setStatus('Microphone permission denied — you can still tap or use Web MIDI!');
    } finally {
      startingMicRef.current = false;
    }
  };

  const toggleMidi = async () => {
    if (midiConnected) {
      disconnectGlobalMidi();
    } else {
      await connectGlobalMidi();
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white">
            Note Mastery Trainer &amp; Web MIDI Sync
          </h1>
          <p className="text-xs text-slate-400">
            Master the fretboard &amp; keyboard — verified by tap, USB/Bluetooth MIDI, or your real instrument via mic
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={micOn ? stopMic : startMic}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              micOn ? 'bg-rose-500/20 border border-rose-400/60 text-rose-200' : 'btn-neon'
            }`}
          >
            {micOn ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            {micOn ? 'Stop Mic Listen' : 'Listen via Mic'}
          </button>

          <button
            onClick={toggleMidi}
            className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
              midiConnected
                ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                : 'border-slate-700 text-slate-200 hover:border-cyan-400'
            }`}
          >
            <Usb className="w-3.5 h-3.5" />
            {midiConnected ? 'Global MIDI Live' : 'Connect Web MIDI'}
          </button>
        </div>
      </div>

      {globalMidiError && (
        <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
          {globalMidiError}
        </div>
      )}

      {/* Target Challenge Banner */}
      <div className="glass rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-2xl bg-[#070c18] border border-cyan-400/50 flex items-center justify-center shadow-[0_0_20px_rgba(0,240,255,0.22)]">
            <span className="text-4xl font-black font-mono neon-cyan">
              {pitchClassToName(targetPc, preferFlats)}
            </span>
          </div>
          <div>
            <div className="text-xs uppercase tracking-wider text-slate-400">Find &amp; Play Note</div>
            <div className="text-sm text-slate-200 mt-1">{status}</div>
          </div>
        </div>

        <div className="flex items-center gap-4 font-mono">
          <div className="text-center">
            <div className="text-[10px] text-slate-400">SCORE</div>
            <div className="text-xl font-bold neon-emerald">{score}</div>
          </div>
          <div className="text-center">
            <div className="text-[10px] text-slate-400 flex items-center gap-1">
              <Trophy className="w-3 h-3 text-amber-300" /> STREAK
            </div>
            <div className="text-xl font-bold text-amber-300">{streak}</div>
          </div>
          <button
            onClick={() => {
              setScore(0);
              setStreak(0);
              setTargetPc(Math.floor(Math.random() * 12));
            }}
            className="p-2 rounded-xl border border-slate-700 text-slate-400 hover:text-white cursor-pointer"
            title="Reset drill"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Interactive Drill Surface */}
      <div className="glass rounded-2xl p-5 space-y-3 min-w-0 overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-slate-400">
            {instrument === 'guitar'
              ? `Guitar Fretboard (0–${guitarFrets} frets)`
              : `Piano Keyboard (${pianoRange === '88' ? 'Full 88 Keys: A0–C8' : pianoRange === '61' ? '61 Keys: C2–C7' : pianoRange === '49' ? '49 Keys: C2–C6' : '25 Keys: C3–C5'})`}
          </span>
          {instrument === 'guitar' ? (
            <div className="flex gap-1">
              {([12, 15, 22] as const).map(f => (
                <button
                  key={f}
                  onClick={() => setGuitarFrets(f)}
                  className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] cursor-pointer ${
                    guitarFrets === f ? 'pill-active' : 'border-slate-700 text-slate-400'
                  }`}
                >
                  {f} Frets
                </button>
              ))}
            </div>
          ) : (
            <div className="flex gap-1">
              {(['88', '61', '49', '25'] as const).map(r => (
                <button
                  key={r}
                  onClick={() => setPianoRange(r)}
                  className={`px-2.5 py-1 rounded-lg border font-mono text-[11px] cursor-pointer ${
                    pianoRange === r ? 'pill-active' : 'border-slate-700 text-slate-400'
                  }`}
                >
                  {r} Keys
                </button>
              ))}
            </div>
          )}
        </div>

        {instrument === 'guitar' ? (
          <GuitarFretboardSVG
            maxFrets={guitarFrets}
            interactive
            onToggleFret={(s, f) => {
              const midi = STANDARD_GUITAR_HIGH_TO_LOW[s] + f;
              playSingleNote(midi, 'guitar', 1.2);
              checkHit(mod12(midi), 'Tap');
            }}
            preferFlats={preferFlats}
          />
        ) : (
          <PianoKeyboardSVG
            activeMidiNotes={globalMidiNotes}
            interactive
            onToggleMidi={midi => {
              playSingleNote(midi, 'piano', 1.2);
              checkHit(mod12(midi), 'Tap');
            }}
            startMidi={pianoRange === '88' ? 21 : pianoRange === '61' || pianoRange === '49' ? 36 : 48}
            endMidi={pianoRange === '88' ? 108 : pianoRange === '61' ? 96 : pianoRange === '49' ? 84 : 72}
            preferFlats={preferFlats}
          />
        )}

        <div className="text-[11px] text-slate-500 text-center">
          Quick test notes: {SHARP_NOTES.join(' • ')}
        </div>
      </div>
    </div>
  );
};

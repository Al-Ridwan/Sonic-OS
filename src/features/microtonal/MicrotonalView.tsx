import React, { useEffect, useRef, useState } from 'react';
import { Globe, Upload, Play } from 'lucide-react';
import { getAudioContext } from '../../audio/context';
import { getChannelInput } from '../../audio/studioBus';
import { useStudio } from '../../context/AppContext';

interface MicrotonalScale {
  id: string;
  name: string;
  description: string;
  cents: number[]; // step offsets from root (0..1200)
}

const BUILTIN_TUNINGS: MicrotonalScale[] = [
  {
    id: '12tet',
    name: '12-TET (Western Standard)',
    description: 'Equal 100-cent semitones',
    cents: [0, 100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200],
  },
  {
    id: 'just-major',
    name: '5-Limit Just Intonation (Pure Ratios)',
    description: 'Beatless harmonic intervals: 1/1, 9/8, 5/4, 4/3, 3/2, 5/3, 15/8, 2/1',
    cents: [0, 203.91, 386.31, 498.04, 701.96, 884.36, 1088.27, 1200],
  },
  {
    id: 'arabic-bayati',
    name: 'Arabic Maqam Bayati (Quarter-Tones)',
    description: 'Authentic 3/4-tone neutral 2nd (150¢) & 6th (850¢)',
    cents: [0, 150, 300, 500, 700, 850, 1000, 1200],
  },
  {
    id: 'indian-shruti',
    name: 'Indian 22-Shruti (Raga Yaman / Pure)',
    description: 'Classic microtonal Shruti intervals over a Sa root',
    cents: [0, 90, 204, 294, 386, 498, 590, 702, 792, 906, 996, 1088, 1200],
  },
  {
    id: '19tet',
    name: '19-TET (Extended Meantone)',
    description: '19 equal divisions per octave (~63.16¢ steps) with sweeter thirds',
    cents: Array.from({ length: 20 }, (_, i) => Number(((i * 1200) / 19).toFixed(2))),
  },
];

function parseScalaScl(raw: string, fallbackName: string): MicrotonalScale | null {
  const lines = raw
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l.length > 0 && !l.startsWith('!'));
  if (lines.length < 3) return null;
  const desc = lines[0] || fallbackName;
  const count = parseInt(lines[1], 10);
  if (!Number.isFinite(count) || count < 1 || count > 64) return null;
  const cents: number[] = [0];
  for (let i = 2; i < Math.min(lines.length, 2 + count); i++) {
    const token = lines[i].split(/\s+/)[0];
    if (token.includes('.')) {
      const c = parseFloat(token);
      if (Number.isFinite(c)) cents.push(Number(c.toFixed(2)));
    } else if (token.includes('/')) {
      const [num, den] = token.split('/').map(Number);
      if (num > 0 && den > 0) {
        cents.push(Number((1200 * Math.log2(num / den)).toFixed(2)));
      }
    } else {
      const ratio = Number(token);
      if (ratio > 0) cents.push(Number((1200 * Math.log2(ratio)).toFixed(2)));
    }
  }
  return cents.length > 1
    ? { id: `scl-${Date.now()}`, name: fallbackName, description: desc, cents }
    : null;
}

function playMicrotonalFreq(freq: number, dur = 1.4): void {
  const ctx = getAudioContext();
  const t0 = ctx.currentTime;
  const osc = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const g2 = ctx.createGain();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc2.type = 'sine';
  osc.frequency.setValueAtTime(freq, t0);
  osc2.frequency.setValueAtTime(freq * 2, t0);
  g2.gain.value = 0.2;
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(0.22, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain);
  osc2.connect(g2).connect(gain);
  gain.connect(getChannelInput('other', ctx));
  osc.onended = () => {
    try {
      osc.disconnect();
      osc2.disconnect();
      g2.disconnect();
      gain.disconnect();
    } catch {
      // ignore
    }
  };
  osc.start(t0);
  osc2.start(t0);
  osc.stop(t0 + dur + 0.05);
  osc2.stop(t0 + dur + 0.05);
}

export const MicrotonalView: React.FC = () => {
  const { a4Hz } = useStudio();
  const [scales, setScales] = useState<MicrotonalScale[]>(BUILTIN_TUNINGS);
  const [selectedId, setSelectedId] = useState<string>(BUILTIN_TUNINGS[1].id);
  const [rootHz, setRootHz] = useState<number>(() => Number((a4Hz * Math.pow(2, -9 / 12)).toFixed(2))); // C4
  const [sclNotice, setSclNotice] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const scaleTimersRef = useRef<number[]>([]);

  useEffect(() => {
    return () => {
      scaleTimersRef.current.forEach(id => window.clearTimeout(id));
      scaleTimersRef.current = [];
    };
  }, []);

  const activeScale = scales.find(s => s.id === selectedId) ?? scales[0];

  const handleImportScl = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const parsed = parseScalaScl(String(reader.result ?? ''), file.name.replace(/\.scl$/i, ''));
      if (parsed) {
        setScales(prev => [parsed, ...prev]);
        setSelectedId(parsed.id);
        setSclNotice(`Loaded Scala tuning "${parsed.name}" (${parsed.cents.length - 1} steps/octave).`);
      } else {
        setSclNotice('Could not parse .scl file — verify standard Scala format.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handlePlayScale = () => {
    scaleTimersRef.current.forEach(id => window.clearTimeout(id));
    scaleTimersRef.current = [];
    activeScale.cents.forEach((c, idx) => {
      const hz = rootHz * Math.pow(2, c / 1200);
      const id = window.setTimeout(() => playMicrotonalFreq(hz, 0.85), idx * 240);
      scaleTimersRef.current.push(id);
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-wide text-white flex items-center gap-2">
            <Globe className="w-5 h-5 text-fuchsia-400" />
            Microtonal &amp; Scala (.scl) Tuning Lab
          </h1>
          <p className="text-xs text-slate-400">
            Explore Just Intonation, Arabic Maqam quarter-tones, Indian Shruti, 19-TET, or import any custom Scala (.scl) tuning file offline
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input ref={fileRef} type="file" accept=".scl,.txt" onChange={handleImportScl} className="hidden" />
          <button
            onClick={() => fileRef.current?.click()}
            className="px-3.5 py-2 rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/10 text-xs font-semibold text-fuchsia-200 flex items-center gap-1.5 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> Import .SCL File
          </button>
          <button
            onClick={handlePlayScale}
            className="btn-neon px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" /> Audition Scale
          </button>
        </div>
      </div>

      {sclNotice && (
        <div className="rounded-xl border border-emerald-400/40 bg-emerald-500/10 px-4 py-2 text-xs text-emerald-200">
          {sclNotice}
        </div>
      )}

      {/* Tuning Selector + Root Frequency */}
      <div className="glass rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {scales.map(sc => (
            <button
              key={sc.id}
              onClick={() => setSelectedId(sc.id)}
              className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                sc.id === activeScale.id
                  ? 'pill-active'
                  : 'border-slate-700/80 text-slate-300 hover:border-cyan-500/40'
              }`}
            >
              {sc.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 pt-1">
          <span>{activeScale.description}</span>
          <label className="flex items-center gap-2 font-mono text-cyan-300">
            <span>Root: {rootHz.toFixed(1)} Hz</span>
            <input
              type="range"
              min={130}
              max={523}
              step={1}
              value={rootHz}
              onChange={e => setRootHz(Number(e.target.value))}
              className="accent-cyan-400"
            />
          </label>
        </div>
      </div>

      {/* Playable Microtonal Keyboard Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-7 gap-2.5">
        {activeScale.cents.map((c, idx) => {
          const hz = rootHz * Math.pow(2, c / 1200);
          return (
            <button
              key={idx}
              onClick={() => playMicrotonalFreq(hz, 1.5)}
              className="glass rounded-2xl p-3.5 border border-cyan-500/25 hover:border-cyan-400 hover:bg-cyan-500/12 text-left transition cursor-pointer"
            >
              <div className="text-[10px] font-mono text-fuchsia-300">Step {idx}</div>
              <div className="text-base font-black font-mono text-white mt-0.5">
                +{c.toFixed(1)}¢
              </div>
              <div className="text-[11px] font-mono text-cyan-300 mt-1">
                {hz.toFixed(2)} Hz
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

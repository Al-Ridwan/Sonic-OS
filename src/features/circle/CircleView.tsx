import React, { useState } from 'react';
import { ArrowRight, Volume2, Plus, Trash2, Radio } from 'lucide-react';
import { playChordAudio } from '../../audio/synth';
import { CircleOfFifthsSVG } from '../../components/CircleOfFifthsSVG';
import { useStudio } from '../../context/AppContext';
import { getChordData } from '../../theory/chords';
import { CIRCLE_OF_FIFTHS } from '../../theory/circle';
import { mod12, pitchClassToName } from '../../theory/notes';

export const CircleView: React.FC = () => {
  const {
    instrument,
    openChord,
    openScale,
    sendToTransposer,
    droneOn,
    setDroneRoot,
    toggleDrone,
  } = useStudio();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedMode, setSelectedMode] = useState<'major' | 'minor'>('major');
  const [wheelQueue, setWheelQueue] = useState<string[]>([]);

  const keyDef = CIRCLE_OF_FIFTHS[selectedIndex];
  const diatonics = selectedMode === 'major' ? keyDef.diatonicMajor : keyDef.diatonicMinor;
  const activeRoot = selectedMode === 'major' ? keyDef.rootPc : keyDef.minorRootPc;

  // Borrowed Parallel-Minor chords (modal interchange)
  const borrowed = [
    { roman: 'iv', rootPc: mod12(keyDef.rootPc + 5), qualityId: 'Minor', sym: `${pitchClassToName(mod12(keyDef.rootPc + 5), true)}m` },
    { roman: 'bVI', rootPc: mod12(keyDef.rootPc + 8), qualityId: 'Major', sym: pitchClassToName(mod12(keyDef.rootPc + 8), true) },
    { roman: 'bVII', rootPc: mod12(keyDef.rootPc + 10), qualityId: 'Major', sym: pitchClassToName(mod12(keyDef.rootPc + 10), true) },
    { roman: 'bIII', rootPc: mod12(keyDef.rootPc + 3), qualityId: 'Major', sym: pitchClassToName(mod12(keyDef.rootPc + 3), true) },
  ];

  const handleSelect = (idx: number, mode: 'major' | 'minor') => {
    setSelectedIndex(idx);
    setSelectedMode(mode);
    const k = CIRCLE_OF_FIFTHS[idx];
    const data = getChordData(
      mode === 'major' ? k.rootPc : k.minorRootPc,
      mode === 'major' ? 'Major' : 'Minor',
      k.preferFlats
    );
    playChordAudio(data.midiNotes, instrument, 2.2);
  };

  const fnTag = (idx: number) => {
    if (selectedMode === 'minor') {
      return idx === 0 || idx === 2 ? 'Tonic' : idx === 1 || idx === 3 || idx === 5 ? 'Subdom' : 'Dom';
    }
    return idx === 0 || idx === 5 ? 'Tonic' : idx === 1 || idx === 3 ? 'Subdom' : idx === 4 || idx === 6 ? 'Dom' : 'Med';
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-wide text-white">
          Interactive Circle of Fifths &amp; Modal Interchange
        </h1>
        <p className="text-xs text-slate-400">
          Inspect harmonic functions, borrowed parallel-minor chords, and build progressions right off the wheel
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-center">
        <div className="glass rounded-2xl p-4 flex justify-center">
          <CircleOfFifthsSVG
            selectedIndex={selectedIndex}
            selectedMode={selectedMode}
            onSelect={handleSelect}
          />
        </div>

        <div className="glass rounded-2xl p-5 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Selected Key</div>
              <div
                className={`text-3xl font-black font-mono ${
                  selectedMode === 'major' ? 'neon-cyan' : 'neon-violet'
                }`}
              >
                {selectedMode === 'major'
                  ? `${keyDef.majorName} Major`
                  : `${keyDef.minorName.replace('m', '')} Minor`}
              </div>
              <div className="text-xs text-slate-400 mt-1">
                Key Signature:{' '}
                <span className="font-mono text-slate-200">
                  {keyDef.accidentals === '0' ? 'No sharps or flats' : keyDef.accidentals}
                </span>
              </div>
            </div>
            <div className="text-right space-y-1.5">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                {selectedMode === 'major' ? 'Relative Minor' : 'Relative Major'}
              </div>
              <div className="text-lg font-mono font-bold text-fuchsia-300">
                {selectedMode === 'major' ? keyDef.minorName : `${keyDef.majorName} Maj`}
              </div>
              <button
                onClick={() => {
                  setDroneRoot(activeRoot);
                  if (!droneOn) toggleDrone();
                }}
                className="px-2.5 py-1 rounded-lg border border-fuchsia-500/45 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-[11px] font-semibold text-fuchsia-200 inline-flex items-center gap-1 cursor-pointer"
                title="Start Background Drone Pad in this key"
              >
                <Radio className="w-3 h-3" />
                Drone in Key
              </button>
            </div>
          </div>

          <div>
            <div className="text-xs uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
              Diatonic Chords (Click to Play &amp; Queue)
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {diatonics.map((d, idx) => (
                <div key={d.roman} className="flex flex-col gap-1">
                  <button
                    onClick={() => {
                      const data = getChordData(d.rootPc, d.qualityId, keyDef.preferFlats);
                      playChordAudio(data.midiNotes, instrument);
                      openChord(d.rootPc, d.qualityId);
                    }}
                    className="px-1.5 py-2 rounded-xl bg-slate-900/90 border border-cyan-500/30 hover:border-cyan-400 hover:bg-cyan-500/15 text-center cursor-pointer transition"
                  >
                    <div className="text-[10px] font-mono text-fuchsia-300">{d.roman}</div>
                    <div className="text-sm font-mono font-bold text-white">{d.symbol}</div>
                    <div className="text-[9px] text-slate-500">{fnTag(idx)}</div>
                  </button>
                  <button
                    onClick={() => setWheelQueue(q => [...q, d.symbol])}
                    className="text-[10px] py-0.5 rounded bg-slate-800/80 hover:bg-cyan-500/20 text-cyan-300 flex items-center justify-center cursor-pointer"
                    title={`Add ${d.symbol} to wheel progression`}
                  >
                    <Plus className="w-2.5 h-2.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Borrowed Parallel Minor Chords */}
          <div>
            <div className="text-[11px] uppercase tracking-wider text-fuchsia-300 mb-1.5">
              Borrowed Modal Interchange (Parallel Minor of {keyDef.majorName}):
            </div>
            <div className="flex flex-wrap gap-2">
              {borrowed.map(b => (
                <button
                  key={b.roman}
                  onClick={() => {
                    const data = getChordData(b.rootPc, b.qualityId, true);
                    playChordAudio(data.midiNotes, instrument);
                    setWheelQueue(q => [...q, b.sym]);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-fuchsia-500/10 border border-fuchsia-500/35 hover:border-fuchsia-400 font-mono text-xs text-fuchsia-200 cursor-pointer"
                >
                  <span className="text-slate-400 mr-1">{b.roman}</span> {b.sym}
                </button>
              ))}
            </div>
          </div>

          {/* Wheel Progression Builder Queue */}
          {wheelQueue.length > 0 && (
            <div className="glass-subtle rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-cyan-200">{wheelQueue.join(' – ')}</span>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => sendToTransposer(wheelQueue.join(' '))}
                  className="btn-neon px-3 py-1 rounded-lg text-[11px] font-semibold cursor-pointer"
                >
                  Send to Jam →
                </button>
                <button
                  onClick={() => setWheelQueue([])}
                  className="p-1 text-slate-500 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800/80">
            <button
              onClick={() =>
                openScale(activeRoot, selectedMode === 'major' ? 'Major' : 'Natural Minor')
              }
              className="btn-neon px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              Open in Scale Dictionary <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

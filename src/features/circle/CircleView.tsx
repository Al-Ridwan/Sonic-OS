import React, { useState } from 'react';
import { ArrowRight, Volume2 } from 'lucide-react';
import { playChordAudio } from '../../audio/synth';
import { CircleOfFifthsSVG } from '../../components/CircleOfFifthsSVG';
import { useApp } from '../../context/AppContext';
import { getChordData } from '../../theory/chords';
import { CIRCLE_OF_FIFTHS } from '../../theory/circle';

export const CircleView: React.FC = () => {
  const { instrument, openChord, openScale, sendToTransposer } = useApp();
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedMode, setSelectedMode] = useState<'major' | 'minor'>('major');

  const keyDef = CIRCLE_OF_FIFTHS[selectedIndex];
  const diatonics = selectedMode === 'major' ? keyDef.diatonicMajor : keyDef.diatonicMinor;
  const activeRoot = selectedMode === 'major' ? keyDef.rootPc : keyDef.minorRootPc;

  const handleSelect = (idx: number, mode: 'major' | 'minor') => {
    setSelectedIndex(idx);
    setSelectedMode(mode);
    const k = CIRCLE_OF_FIFTHS[idx];
    const data = getChordData(mode === 'major' ? k.rootPc : k.minorRootPc, mode === 'major' ? 'Major' : 'Minor', k.preferFlats);
    playChordAudio(data.midiNotes, instrument, 2.2);
  };

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold tracking-wide text-white">Interactive Circle of Fifths</h1>
        <p className="text-xs text-slate-400">
          Click any Major (outer) or Minor (inner) key to audition it, inspect diatonic chords, and jump to Chords or Scales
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

        <div className="glass rounded-2xl p-5 space-y-5">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-slate-400">Selected Key</div>
              <div className={`text-3xl font-black font-mono ${selectedMode === 'major' ? 'neon-cyan' : 'neon-violet'}`}>
                {selectedMode === 'major' ? `${keyDef.majorName} Major` : `${keyDef.minorName.replace('m', '')} Minor`}
              </div>
              <div className="text-xs text-slate-400 mt-1">
                Key Signature: <span className="font-mono text-slate-200">{keyDef.accidentals === '0' ? 'No sharps or flats' : keyDef.accidentals}</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] uppercase tracking-wider text-slate-400">
                {selectedMode === 'major' ? 'Relative Minor' : 'Relative Major'}
              </div>
              <div className="text-lg font-mono font-bold text-fuchsia-300">
                {selectedMode === 'major' ? keyDef.minorName : `${keyDef.majorName} Maj`}
              </div>
            </div>
          </div>

          <div>
            <div className="text-xs uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
              <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
              Diatonic Chords (Click to Play &amp; Open)
            </div>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {diatonics.map(d => (
                <button
                  key={d.roman}
                  onClick={() => {
                    const data = getChordData(d.rootPc, d.qualityId, keyDef.preferFlats);
                    playChordAudio(data.midiNotes, instrument);
                    openChord(d.rootPc, d.qualityId);
                  }}
                  className="px-2 py-2.5 rounded-xl bg-slate-900/90 border border-cyan-500/30 hover:border-cyan-400 hover:bg-cyan-500/15 text-center cursor-pointer transition"
                >
                  <div className="text-[10px] font-mono text-fuchsia-300">{d.roman}</div>
                  <div className="text-sm font-mono font-bold text-white mt-0.5">{d.symbol}</div>
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-800/80">
            <button
              onClick={() =>
                openScale(activeRoot, selectedMode === 'major' ? 'Major' : 'Natural Minor')
              }
              className="btn-neon px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              Open in Scale Dictionary <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={() => {
                const prog = `${diatonics[0].symbol} ${diatonics[4].symbol} ${diatonics[5].symbol} ${diatonics[3].symbol}`;
                sendToTransposer(prog);
              }}
              className="px-4 py-2 rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/10 hover:bg-fuchsia-500/20 text-xs font-semibold text-fuchsia-200 cursor-pointer"
            >
              Send I–V–vi–IV to Transposer
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

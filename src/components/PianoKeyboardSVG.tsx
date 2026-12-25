import React from 'react';
import { mod12, pitchClassToName } from '../theory/notes';

interface PianoKeyboardSVGProps {
  activePitchClasses?: number[];
  activeMidiNotes?: number[];
  rootPc?: number;
  octaves?: number;
  startOctave?: number;
  /** Optional explicit MIDI range (e.g. 21..108 for a full 88-key piano) */
  startMidi?: number;
  endMidi?: number;
  preferFlats?: boolean;
  interactive?: boolean;
  onToggleMidi?: (midi: number) => void;
}

const BLACK_PCS = new Set([1, 3, 6, 8, 10]);

export const PianoKeyboardSVG: React.FC<PianoKeyboardSVGProps> = ({
  activePitchClasses,
  activeMidiNotes,
  rootPc = -1,
  octaves = 2,
  startOctave = 3,
  startMidi,
  endMidi,
  preferFlats = false,
  interactive = false,
  onToggleMidi,
}) => {
  const fromMidi = startMidi ?? (startOctave + 1) * 12;
  const toMidi = endMidi ?? fromMidi + octaves * 12 - 1;

  const kw = 30;
  const kh = 132;

  const isKeyActive = (midi: number, pc: number) => {
    if (activeMidiNotes && activeMidiNotes.length > 0) return activeMidiNotes.includes(midi);
    if (activePitchClasses) return activePitchClasses.includes(pc);
    return false;
  };

  const whiteKeys: { x: number; midi: number; pc: number; octave: number }[] = [];
  const blackKeys: { x: number; midi: number; pc: number }[] = [];

  let wi = 0;
  for (let midi = fromMidi; midi <= toMidi; midi++) {
    const pc = mod12(midi);
    const octave = Math.floor(midi / 12) - 1;
    if (!BLACK_PCS.has(pc)) {
      whiteKeys.push({ x: wi * kw, midi, pc, octave });
      wi++;
    } else {
      // Position black key straddling the boundary between previous and next white key
      blackKeys.push({ x: wi * kw - 9.5, midi, pc });
    }
  }

  const totalW = Math.max(kw, whiteKeys.length * kw);
  const isWide = whiteKeys.length > 16;

  return (
    <div className={`w-full overflow-x-auto pb-1 ${isWide ? '' : 'flex justify-center'}`}>
      <svg
        viewBox={`0 0 ${totalW} ${kh}`}
        style={isWide ? { width: `${totalW}px`, minWidth: `${totalW}px` } : undefined}
        className={`${isWide ? 'h-36' : 'w-full max-w-[460px] h-36'} svg-glow select-none`}
      >
        <defs>
          <linearGradient id="ivoryKey" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#f1f5f9" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </linearGradient>
          <linearGradient id="ebonyKey" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#090e1a" />
          </linearGradient>
        </defs>

        {/* White keys */}
        {whiteKeys.map(k => {
          const active = isKeyActive(k.midi, k.pc);
          const isRoot = active && rootPc >= 0 && mod12(k.pc) === mod12(rootPc);
          const fill = isRoot ? '#d078ff' : active ? '#00f0ff' : 'url(#ivoryKey)';
          return (
            <g
              key={k.midi}
              data-midi={k.midi}
              className={interactive ? 'cursor-pointer' : undefined}
              onClick={() => interactive && onToggleMidi?.(k.midi)}
            >
              <rect
                x={k.x + 1}
                y={1}
                width={kw - 2}
                height={kh - 2}
                rx={4.5}
                fill={fill}
                stroke="#0f172a"
                strokeWidth="1.2"
              />
              {active ? (
                <text
                  x={k.x + kw / 2}
                  y={kh - 12}
                  textAnchor="middle"
                  fill="#060912"
                  fontSize="10.5"
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  {pitchClassToName(k.pc, preferFlats)}
                </text>
              ) : (
                k.pc === 0 && (
                  <text
                    x={k.x + kw / 2}
                    y={kh - 10}
                    textAnchor="middle"
                    fill="#64748b"
                    fontSize="9.5"
                    fontFamily="monospace"
                  >
                    C{k.octave}
                  </text>
                )
              )}
            </g>
          );
        })}

        {/* Black keys */}
        {blackKeys.map(k => {
          const active = isKeyActive(k.midi, k.pc);
          const isRoot = active && rootPc >= 0 && mod12(k.pc) === mod12(rootPc);
          const fill = isRoot ? '#d078ff' : active ? '#00f0ff' : 'url(#ebonyKey)';
          return (
            <g
              key={k.midi}
              data-midi={k.midi}
              className={interactive ? 'cursor-pointer' : undefined}
              onClick={() => interactive && onToggleMidi?.(k.midi)}
            >
              <rect
                x={k.x}
                y={1}
                width={19}
                height={kh * 0.6}
                rx={3.5}
                fill={fill}
                stroke={active ? '#060912' : '#334155'}
                strokeWidth="1.2"
              />
              {active && (
                <text
                  x={k.x + 9.5}
                  y={kh * 0.6 - 8}
                  textAnchor="middle"
                  fill="#060912"
                  fontSize="8.5"
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  {pitchClassToName(k.pc, preferFlats)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

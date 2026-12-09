import React from 'react';
import { mod12, pitchClassToName } from '../theory/notes';

interface PianoKeyboardSVGProps {
  activePitchClasses?: number[];
  activeMidiNotes?: number[];
  rootPc?: number;
  octaves?: number;
  startOctave?: number;
  preferFlats?: boolean;
  interactive?: boolean;
  onToggleMidi?: (midi: number) => void;
}

const WHITE_OFFSETS = [0, 2, 4, 5, 7, 9, 11];
const BLACK_OFFSETS = [1, 3, -1, 6, 8, 10, -1];

export const PianoKeyboardSVG: React.FC<PianoKeyboardSVGProps> = ({
  activePitchClasses,
  activeMidiNotes,
  rootPc = -1,
  octaves = 2,
  startOctave = 3,
  preferFlats = false,
  interactive = false,
  onToggleMidi,
}) => {
  const kw = 32;
  const kh = 128;
  const totalW = WHITE_OFFSETS.length * octaves * kw;

  const isKeyActive = (midi: number, pc: number) => {
    if (activeMidiNotes && activeMidiNotes.length > 0) return activeMidiNotes.includes(midi);
    if (activePitchClasses) return activePitchClasses.includes(pc);
    return false;
  };

  const whiteKeys: { x: number; midi: number; pc: number }[] = [];
  const blackKeys: { x: number; midi: number; pc: number }[] = [];

  let wi = 0;
  for (let o = 0; o < octaves; o++) {
    const baseMidi = (startOctave + 1 + o) * 12;
    WHITE_OFFSETS.forEach((off, idx) => {
      whiteKeys.push({ x: wi * kw, midi: baseMidi + off, pc: off });
      const bOff = BLACK_OFFSETS[idx];
      if (bOff !== -1) {
        blackKeys.push({ x: (wi + 1) * kw - 10, midi: baseMidi + bOff, pc: bOff });
      }
      wi++;
    });
  }

  return (
    <div className="w-full overflow-x-auto flex justify-center">
      <svg
        viewBox={`0 0 ${totalW} ${kh}`}
        className="w-full max-w-[460px] h-36 svg-glow select-none"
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
          const isRoot = active && mod12(k.pc) === mod12(rootPc);
          const fill = isRoot ? '#d078ff' : active ? '#00f0ff' : 'url(#ivoryKey)';
          return (
            <g
              key={k.midi}
              className={interactive ? 'cursor-pointer' : undefined}
              onClick={() => interactive && onToggleMidi?.(k.midi)}
            >
              <rect
                x={k.x + 1}
                y={1}
                width={kw - 2}
                height={kh - 2}
                rx={5}
                fill={fill}
                stroke="#0f172a"
                strokeWidth="1.2"
              />
              {active && (
                <text
                  x={k.x + kw / 2}
                  y={kh - 12}
                  textAnchor="middle"
                  fill="#060912"
                  fontSize="11"
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  {pitchClassToName(k.pc, preferFlats)}
                </text>
              )}
            </g>
          );
        })}

        {/* Black keys */}
        {blackKeys.map(k => {
          const active = isKeyActive(k.midi, k.pc);
          const isRoot = active && mod12(k.pc) === mod12(rootPc);
          const fill = isRoot ? '#d078ff' : active ? '#00f0ff' : 'url(#ebonyKey)';
          return (
            <g
              key={k.midi}
              className={interactive ? 'cursor-pointer' : undefined}
              onClick={() => interactive && onToggleMidi?.(k.midi)}
            >
              <rect
                x={k.x}
                y={1}
                width={20}
                height={kh * 0.6}
                rx={4}
                fill={fill}
                stroke={active ? '#060912' : '#334155'}
                strokeWidth="1.2"
              />
              {active && (
                <text
                  x={k.x + 10}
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

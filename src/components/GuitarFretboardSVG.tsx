import React from 'react';
import { mod12, pitchClassToName } from '../theory/notes';
import { STANDARD_GUITAR_HIGH_TO_LOW, type FretPosition } from '../theory/scales';

interface GuitarFretboardSVGProps {
  maxFrets?: number;
  positions?: FretPosition[];
  labelMode?: 'notes' | 'intervals';
  preferFlats?: boolean;
  tuningHighToLow?: number[];
  stringNames?: string[];
  highlightChordPcs?: number[];
  // Interactive mode for Reverse Chord Finder
  interactive?: boolean;
  selectedFrets?: (number | null)[];
  onToggleFret?: (stringIndex: number, fret: number) => void;
}

const INLAY_FRETS = new Set([3, 5, 7, 9, 12, 15]);

export const GuitarFretboardSVG: React.FC<GuitarFretboardSVGProps> = ({
  maxFrets = 15,
  positions = [],
  labelMode = 'notes',
  preferFlats = false,
  tuningHighToLow = STANDARD_GUITAR_HIGH_TO_LOW,
  stringNames = ['e', 'B', 'G', 'D', 'A', 'E'],
  highlightChordPcs = [],
  interactive = false,
  selectedFrets,
  onToggleFret,
}) => {
  const fretW = 50;
  const stringH = 26;
  const padL = 38;
  const padT = 18;
  const strCount = tuningHighToLow.length;
  const totalW = padL + maxFrets * fretW + 18;
  const totalH = padT + (strCount - 1) * stringH + 34;

  const posMap = new Map<string, FretPosition>();
  positions.forEach(p => posMap.set(`${p.stringIndex}:${p.fret}`, p));
  const highlightSet = new Set(highlightChordPcs.map(mod12));
  const stringLabels = stringNames;

  return (
    <div className="w-full overflow-x-auto pb-1">
      <svg
        viewBox={`0 0 ${totalW} ${totalH}`}
        className="min-w-[740px] w-full svg-glow select-none"
      >
        <defs>
          <linearGradient id="fbWood" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0d1323" />
            <stop offset="50%" stopColor="#141c31" />
            <stop offset="100%" stopColor="#0d1323" />
          </linearGradient>
        </defs>

        <rect
          x={padL}
          y={padT - 6}
          width={maxFrets * fretW}
          height={(strCount - 1) * stringH + 12}
          rx={5}
          fill="url(#fbWood)"
          stroke="rgba(0,240,255,0.14)"
        />

        {/* Fret markers & inlay dots */}
        {Array.from({ length: maxFrets + 1 }).map((_, f) => {
          const x = padL + f * fretW;
          const cx = x - fretW / 2;
          return (
            <g key={f}>
              <line
                x1={x}
                y1={padT - 6}
                x2={x}
                y2={padT + (strCount - 1) * stringH + 6}
                stroke={f === 0 ? '#00f0ff' : '#334155'}
                strokeWidth={f === 0 ? 4 : 1.3}
              />
              {f > 0 && (
                <text
                  x={cx}
                  y={padT + (strCount - 1) * stringH + 24}
                  textAnchor="middle"
                  fill={INLAY_FRETS.has(f) ? '#94a3b8' : '#475569'}
                  fontSize="11"
                  fontFamily="monospace"
                >
                  {f}
                </text>
              )}
              {f > 0 && INLAY_FRETS.has(f) && (
                <circle
                  cx={cx}
                  cy={padT + ((strCount - 1) * stringH) / 2}
                  r={3.5}
                  fill="rgba(148,163,184,0.26)"
                />
              )}
            </g>
          );
        })}

        {/* Strings */}
        {tuningHighToLow.map((openMidi, s) => {
          const y = padT + s * stringH;
          return (
            <g key={s}>
              <text
                x={12}
                y={y + 4}
                textAnchor="middle"
                fill="#64748b"
                fontSize="11"
                fontFamily="monospace"
              >
                {stringLabels[s]}
              </text>
              <line
                x1={padL}
                y1={y}
                x2={padL + maxFrets * fretW}
                y2={y}
                stroke="#64748b"
                strokeOpacity="0.65"
                strokeWidth={1 + s * 0.26}
              />

              {/* Interactive tap targets or Scale dots */}
              {Array.from({ length: maxFrets + 1 }).map((_, f) => {
                const cx = f === 0 ? padL - 12 : padL + (f - 0.5) * fretW;
                if (interactive && onToggleFret) {
                  const isSelected = selectedFrets?.[s] === f;
                  const pc = mod12(openMidi + f);
                  return (
                    <g
                      key={f}
                      className="cursor-pointer"
                      onClick={() => onToggleFret(s, f)}
                    >
                      <rect
                        x={f === 0 ? padL - 22 : padL + (f - 1) * fretW}
                        y={y - stringH / 2}
                        width={f === 0 ? 22 : fretW}
                        height={stringH}
                        fill="transparent"
                      />
                      {isSelected && (
                        <>
                          <circle cx={cx} cy={y} r={9.5} fill="#00f0ff" stroke="#060912" strokeWidth="1.5" />
                          <text
                            x={cx}
                            y={y + 3.5}
                            textAnchor="middle"
                            fill="#060912"
                            fontSize="9"
                            fontWeight="bold"
                            fontFamily="monospace"
                          >
                            {pitchClassToName(pc, preferFlats)}
                          </text>
                        </>
                      )}
                    </g>
                  );
                }

                const pos = posMap.get(`${s}:${f}`);
                if (!pos) return null;
                const isChordTone = highlightSet.has(pos.pitchClass);
                return (
                  <g key={f}>
                    {isChordTone && (
                      <circle cx={cx} cy={y} r={12} fill="none" stroke="#00ff9d" strokeWidth="1.8" />
                    )}
                    <circle
                      cx={cx}
                      cy={y}
                      r={9.5}
                      fill={pos.isRoot ? '#d078ff' : isChordTone ? '#00ff9d' : '#00f0ff'}
                      stroke="#060912"
                      strokeWidth="1.4"
                    />
                    <text
                      x={cx}
                      y={y + 3.5}
                      textAnchor="middle"
                      fill="#060912"
                      fontSize="9"
                      fontWeight="bold"
                      fontFamily="monospace"
                    >
                      {labelMode === 'notes' ? pos.noteName : pos.intervalLabel}
                    </text>
                  </g>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

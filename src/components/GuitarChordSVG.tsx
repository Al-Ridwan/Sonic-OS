import React from 'react';
import { playSingleNote } from '../audio/synth';
import { GUITAR_OPEN_MIDI, type GuitarVoicing } from '../theory/chords';
import { mod12, pitchClassToName } from '../theory/notes';

interface GuitarChordSVGProps {
  voicing: GuitarVoicing;
  rootPc: number;
  preferFlats?: boolean;
  leftHanded?: boolean;
}

export const GuitarChordSVG: React.FC<GuitarChordSVGProps> = ({
  voicing,
  rootPc,
  preferFlats = false,
  leftHanded = false,
}) => {
  const baseNames = ['E', 'A', 'D', 'G', 'B', 'e'];
  const stringNames = leftHanded ? [...baseNames].reverse() : baseNames;
  const fretsArr = leftHanded ? [...voicing.frets].reverse() : voicing.frets;
  const openMidiArr = leftHanded ? [...GUITAR_OPEN_MIDI].reverse() : GUITAR_OPEN_MIDI;
  const startX = 42;
  const stringGap = 25;
  const startY = 34;
  const fretGap = 34;
  const numFrets = 4;

  // Barre span calculation
  let barreSpan: { minS: number; maxS: number; y: number } | null = null;
  if (voicing.barreFret) {
    const matchingStrings = fretsArr
      .map((f, s) => (f === voicing.barreFret ? s : -1))
      .filter(s => s >= 0);
    if (matchingStrings.length >= 3) {
      const rel = voicing.barreFret - voicing.baseFret + 1;
      barreSpan = {
        minS: Math.min(...matchingStrings),
        maxS: Math.max(...matchingStrings),
        y: startY + (rel - 0.5) * fretGap,
      };
    }
  }

  return (
    <svg viewBox="0 0 210 205" className="w-56 h-56 svg-glow select-none">
      <defs>
        <linearGradient id="woodNeck" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#0f1526" />
          <stop offset="50%" stopColor="#161d32" />
          <stop offset="100%" stopColor="#0f1526" />
        </linearGradient>
        <linearGradient id="fretWire" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#64748b" />
          <stop offset="50%" stopColor="#94a3b8" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
      </defs>

      {/* Rosewood-obsidian fretboard surface */}
      <rect
        x={startX - 4}
        y={startY}
        width={stringGap * 5 + 8}
        height={fretGap * numFrets}
        rx="4"
        fill="url(#woodNeck)"
        stroke="rgba(0,240,255,0.14)"
      />

      {/* Base fret indicator */}
      {voicing.baseFret > 1 && (
        <text
          x={14}
          y={startY + fretGap * 0.62}
          fill="#00f0ff"
          fontSize="12"
          fontWeight="bold"
          fontFamily="monospace"
        >
          {voicing.baseFret}fr
        </text>
      )}

      {/* Frets */}
      {Array.from({ length: numFrets + 1 }).map((_, f) => {
        const y = startY + f * fretGap;
        const isNut = f === 0 && voicing.baseFret === 1;
        return (
          <line
            key={f}
            x1={startX - 3}
            y1={y}
            x2={startX + stringGap * 5 + 3}
            y2={y}
            stroke={isNut ? '#00f0ff' : 'url(#fretWire)'}
            strokeWidth={isNut ? 4.2 : 1.5}
            strokeLinecap="round"
          />
        );
      })}

      {/* Strings */}
      {Array.from({ length: 6 }).map((_, s) => {
        const x = startX + s * stringGap;
        return (
          <g key={s}>
            <line
              x1={x}
              y1={startY}
              x2={x}
              y2={startY + fretGap * numFrets}
              stroke="#64748b"
              strokeOpacity="0.75"
              strokeWidth={2.4 - s * 0.24}
            />
            <text
              x={x}
              y={startY + fretGap * numFrets + 18}
              textAnchor="middle"
              fill="#64748b"
              fontSize="11"
              fontFamily="monospace"
            >
              {stringNames[s]}
            </text>
          </g>
        );
      })}

      {/* Barre bar */}
      {barreSpan && (
        <rect
          x={startX + barreSpan.minS * stringGap - 9}
          y={barreSpan.y - 7}
          width={(barreSpan.maxS - barreSpan.minS) * stringGap + 18}
          height={14}
          rx={7}
          fill="rgba(0, 240, 255, 0.28)"
          stroke="#00f0ff"
          strokeWidth="1.2"
        />
      )}

      {/* Finger dots, open circles, and muted X (click any note to pluck!) */}
      {fretsArr.map((fr, s) => {
        const x = startX + s * stringGap;
        if (fr === -1) {
          return (
            <text
              key={s}
              x={x}
              y={startY - 12}
              textAnchor="middle"
              fill="#64748b"
              fontSize="14"
              fontFamily="monospace"
            >
              ×
            </text>
          );
        }
        const midi = openMidiArr[s] + fr;
        const pc = mod12(midi);
        const isRoot = pc === mod12(rootPc);
        if (fr === 0) {
          return (
            <circle
              key={s}
              cx={x}
              cy={startY - 15}
              r={6}
              fill="none"
              stroke={isRoot ? '#d078ff' : '#00ff9d'}
              strokeWidth="2.2"
              className="cursor-pointer"
              onClick={() => playSingleNote(midi, 'guitar', 2.2)}
            />
          );
        }
        const rel = fr - voicing.baseFret + 1;
        if (rel < 1 || rel > numFrets) return null;
        const y = startY + (rel - 0.5) * fretGap;
        return (
          <g key={s} className="cursor-pointer" onClick={() => playSingleNote(midi, 'guitar', 2.2)}>
            <circle
              cx={x}
              cy={y}
              r={9.5}
              fill={isRoot ? '#d078ff' : '#00f0ff'}
              stroke="#060912"
              strokeWidth="1.5"
            />
            <text
              x={x}
              y={y + 3.5}
              textAnchor="middle"
              fill="#060912"
              fontSize="9.5"
              fontWeight="bold"
              fontFamily="monospace"
            >
              {pitchClassToName(pc, preferFlats)}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

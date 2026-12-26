import React from 'react';
import type { StaffNoteDef } from '../../academy/staffNotes';

export const StaffSVG: React.FC<{
  note: StaffNoteDef;
  status?: 'idle' | 'correct' | 'wrong';
  showHint?: boolean;
}> = ({ note, status = 'idle', showHint = false }) => {
  const bottomLineY = 104;
  const stepPx = 7; // Half-space = 7px, line spacing = 14px
  const noteY = bottomLineY - note.stepFromBottomLine * stepPx;
  const noteX = 190;
  const stemUp = note.stepFromBottomLine < 4;

  const fill =
    status === 'correct' ? '#34d399' : status === 'wrong' ? '#fb7185' : '#22d3ee';

  const ledgerYs: number[] = [];
  if (note.stepFromBottomLine <= -2) {
    for (let s = -2; s >= note.stepFromBottomLine; s -= 2) {
      ledgerYs.push(bottomLineY - s * stepPx);
    }
  } else if (note.stepFromBottomLine >= 10) {
    for (let s = 10; s <= note.stepFromBottomLine; s += 2) {
      ledgerYs.push(bottomLineY - s * stepPx);
    }
  }

  return (
    <svg
      viewBox="0 0 360 144"
      className="w-full max-w-md mx-auto rounded-xl bg-[#050914] border border-cyan-500/25"
      role="img"
      aria-label={`${note.clef} clef staff showing a note`}
    >
      {/* 5 Staff Lines */}
      {[0, 1, 2, 3, 4].map(line => {
        const y = bottomLineY - line * 14;
        return (
          <line
            key={line}
            x1="28"
            y1={y}
            x2="332"
            y2={y}
            stroke="rgba(148, 163, 184, 0.48)"
            strokeWidth="1.2"
          />
        );
      })}

      {/* Left barline & Clef Glyph */}
      <line x1="28" y1={bottomLineY - 56} x2="28" y2={bottomLineY} stroke="#64748b" strokeWidth="2" />
      <text
        x="40"
        y={note.clef === 'treble' ? 98 : 88}
        fill="#a5b4fc"
        fontSize={note.clef === 'treble' ? '64' : '48'}
        fontFamily="serif"
      >
        {note.clef === 'treble' ? '𝄞' : '𝄢'}
      </text>

      {/* Ledger Lines */}
      {ledgerYs.map(ly => (
        <line
          key={ly}
          x1={noteX - 18}
          y1={ly}
          x2={noteX + 18}
          y2={ly}
          stroke="rgba(226, 232, 240, 0.75)"
          strokeWidth="1.6"
        />
      ))}

      {/* Accidental if any */}
      {note.accidental && (
        <text x={noteX - 24} y={noteY + 5} fill={fill} fontSize="18" fontWeight="bold">
          {note.accidental}
        </text>
      )}

      {/* Notehead */}
      <ellipse
        cx={noteX}
        cy={noteY}
        rx="9.5"
        ry="6.8"
        transform={`rotate(-18 ${noteX} ${noteY})`}
        fill={fill}
      />

      {/* Stem */}
      <line
        x1={stemUp ? noteX + 8.5 : noteX - 8.5}
        y1={noteY}
        x2={stemUp ? noteX + 8.5 : noteX - 8.5}
        y2={stemUp ? noteY - 40 : noteY + 40}
        stroke={fill}
        strokeWidth="2.2"
      />

      {showHint && (
        <text x={noteX + 26} y={noteY + 4} fill="#94a3b8" fontSize="12" fontFamily="monospace">
          {note.label}
        </text>
      )}
    </svg>
  );
};

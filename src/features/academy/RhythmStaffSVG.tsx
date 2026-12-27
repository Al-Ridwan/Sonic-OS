import React from 'react';
import type { RhythmPatternDef } from '../../academy/masteryEngine';

export const RhythmStaffSVG: React.FC<{
  pattern: RhythmPatternDef;
  activeBeat: number | null;
  tappedBeats: number[];
}> = ({ pattern, activeBeat, tappedBeats }) => {
  const startX = 48;
  const endX = 412;
  const spanX = endX - startX;
  const totalBeats = pattern.beatsPerBar ?? 4;
  const denom = totalBeats === 6 || totalBeats === 7 ? 8 : 4;
  const beatToX = (beat: number) => startX + (beat / totalBeats) * spanX;
  const beatMarkers = Array.from({ length: totalBeats }, (_, b) => b);

  return (
    <svg
      viewBox="0 0 440 112"
      className="w-full rounded-xl bg-[#050914] border border-fuchsia-500/25"
      role="img"
      aria-label={`Rhythm notation for ${pattern.title}`}
    >
      {/* Time Signature */}
      <text x="16" y="48" fill="#cbd5e1" fontSize="18" fontWeight="bold" fontFamily="monospace">
        {totalBeats}
      </text>
      <text x="16" y="68" fill="#cbd5e1" fontSize="18" fontWeight="bold" fontFamily="monospace">
        {denom}
      </text>

      {/* Percussion Staff Line */}
      <line x1="38" y1="56" x2="424" y2="56" stroke="rgba(148,163,184,0.45)" strokeWidth="1.5" />

      {/* Beat Grid Markers */}
      {beatMarkers.map(b => {
        const x = beatToX(b);
        return (
          <g key={b}>
            <line x1={x} y1="22" x2={x} y2="86" stroke="rgba(56,189,248,0.14)" strokeDasharray="3 3" />
            <text x={x - 3} y="102" fill="#64748b" fontSize="10" fontFamily="monospace">
              {b + 1}
            </text>
          </g>
        );
      })}

      {/* Playhead Cursor */}
      {activeBeat !== null && activeBeat >= 0 && activeBeat <= totalBeats && (
        <line
          x1={beatToX(activeBeat)}
          y1="14"
          x2={beatToX(activeBeat)}
          y2="90"
          stroke="#f472b6"
          strokeWidth="2.5"
        />
      )}

      {/* Written Rhythm Tokens */}
      {pattern.tokens.map((tok, i) => {
        const x = beatToX(tok.beat);
        if (tok.kind === 'rest') {
          return (
            <text key={i} x={x - 5} y="62" fill="#94a3b8" fontSize="22" fontFamily="serif">
              𝄽
            </text>
          );
        }
        return (
          <g key={i}>
            <ellipse cx={x} cy="56" rx="7.5" ry="5.5" transform={`rotate(-18 ${x} 56)`} fill="#22d3ee" />
            <line x1={x + 6.5} y1="56" x2={x + 6.5} y2="24" stroke="#22d3ee" strokeWidth="2" />
            {tok.kind === 'eighth' && (
              <path d={`M ${x + 6.5} 24 Q ${x + 17} 30 ${x + 14} 40`} stroke="#22d3ee" strokeWidth="2" fill="none" />
            )}
            {tok.kind === 'dotted' && <circle cx={x + 13} cy="53" r="2.2" fill="#fbbf24" />}
          </g>
        );
      })}

      {/* User Tapped Hits */}
      {tappedBeats.map((tb, idx) => (
        <circle
          key={idx}
          cx={beatToX(Math.max(0, Math.min(totalBeats - 0.05, tb)))}
          cy="78"
          r="4"
          fill="#34d399"
          opacity="0.9"
        />
      ))}
    </svg>
  );
};

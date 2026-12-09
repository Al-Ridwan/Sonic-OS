import React from 'react';
import { CIRCLE_OF_FIFTHS } from '../theory/circle';

interface CircleOfFifthsSVGProps {
  selectedIndex: number;
  selectedMode: 'major' | 'minor';
  onSelect: (index: number, mode: 'major' | 'minor') => void;
}

export const CircleOfFifthsSVG: React.FC<CircleOfFifthsSVGProps> = ({
  selectedIndex,
  selectedMode,
  onSelect,
}) => {
  const cx = 175;
  const cy = 175;
  const rOut = 160;
  const rMid = 110;
  const rIn = 62;

  const current = CIRCLE_OF_FIFTHS[selectedIndex];

  const wedgePath = (a1: number, a2: number, r1: number, r2: number) =>
    `M ${cx + r1 * Math.cos(a1)} ${cy + r1 * Math.sin(a1)} ` +
    `A ${r1} ${r1} 0 0 1 ${cx + r1 * Math.cos(a2)} ${cy + r1 * Math.sin(a2)} ` +
    `L ${cx + r2 * Math.cos(a2)} ${cy + r2 * Math.sin(a2)} ` +
    `A ${r2} ${r2} 0 0 0 ${cx + r2 * Math.cos(a1)} ${cy + r2 * Math.sin(a1)} Z`;

  return (
    <svg viewBox="0 0 350 350" className="w-full max-w-[340px] svg-glow select-none">
      {CIRCLE_OF_FIFTHS.map((k, i) => {
        const a1 = ((i * 30 - 105) * Math.PI) / 180;
        const a2 = (((i + 1) * 30 - 105) * Math.PI) / 180;
        const am = (a1 + a2) / 2;
        const isSel = i === selectedIndex;
        const isAdj = i === (selectedIndex + 1) % 12 || i === (selectedIndex + 11) % 12;

        return (
          <g key={k.majorName}>
            {/* Major outer ring */}
            <path
              d={wedgePath(a1, a2, rOut, rMid)}
              fill={
                isSel && selectedMode === 'major'
                  ? 'rgba(0, 240, 255, 0.28)'
                  : isSel
                    ? 'rgba(0, 240, 255, 0.14)'
                    : isAdj
                      ? 'rgba(0, 240, 255, 0.07)'
                      : 'rgba(13, 19, 36, 0.92)'
              }
              stroke={isSel ? '#00f0ff' : 'rgba(148, 163, 184, 0.2)'}
              strokeWidth={isSel ? 2 : 1}
              className="cursor-pointer transition-colors hover:fill-cyan-500/20"
              onClick={() => onSelect(i, 'major')}
            />
            <text
              x={cx + 135 * Math.cos(am)}
              y={cy + 135 * Math.sin(am) + 5}
              textAnchor="middle"
              fill={isSel ? '#00f0ff' : '#e2e8f0'}
              fontSize="14"
              fontWeight="bold"
              fontFamily="monospace"
              className="pointer-events-none"
            >
              {k.majorName}
            </text>

            {/* Minor inner ring */}
            <path
              d={wedgePath(a1, a2, rMid, rIn)}
              fill={
                isSel && selectedMode === 'minor'
                  ? 'rgba(208, 120, 255, 0.3)'
                  : isSel
                    ? 'rgba(208, 120, 255, 0.14)'
                    : 'rgba(9, 14, 27, 0.94)'
              }
              stroke={isSel ? '#d078ff' : 'rgba(148, 163, 184, 0.16)'}
              strokeWidth={isSel ? 1.8 : 1}
              className="cursor-pointer transition-colors hover:fill-fuchsia-500/20"
              onClick={() => onSelect(i, 'minor')}
            />
            <text
              x={cx + 86 * Math.cos(am)}
              y={cy + 86 * Math.sin(am) + 4}
              textAnchor="middle"
              fill={isSel ? '#e879f9' : '#94a3b8'}
              fontSize="11.5"
              fontFamily="monospace"
              className="pointer-events-none"
            >
              {k.minorName}
            </text>
          </g>
        );
      })}

      {/* Center hub */}
      <circle cx={cx} cy={cy} r={rIn - 5} fill="#060912" stroke="rgba(0,240,255,0.35)" strokeWidth="1.5" />
      <text
        x={cx}
        y={cy - 4}
        textAnchor="middle"
        fill={selectedMode === 'major' ? '#00f0ff' : '#d078ff'}
        fontSize="20"
        fontWeight="bold"
        fontFamily="monospace"
      >
        {selectedMode === 'major' ? current.majorName : current.minorName}
      </text>
      <text
        x={cx}
        y={cy + 16}
        textAnchor="middle"
        fill="#94a3b8"
        fontSize="11"
        fontFamily="monospace"
      >
        {current.accidentals === '0' ? 'No ♯/♭' : current.accidentals}
      </text>
    </svg>
  );
};

import React from 'react';
import type { KalimbaTine } from '../theory/kalimba';

interface KalimbaSVGProps {
  tines: KalimbaTine[];
  highlightedIndices?: number[]; // e.g., chord tones or lesson target tines
  activeIndices?: number[]; // currently plucked / glowing tines
  onPluckTine?: (tine: KalimbaTine) => void;
  showNoteNames?: boolean;
}

export const KalimbaSVG: React.FC<KalimbaSVGProps> = ({
  tines,
  highlightedIndices = [],
  activeIndices = [],
  onPluckTine,
  showNoteNames = true,
}) => {
  const count = tines.length;
  const width = Math.max(620, count * 38 + 80);
  const height = 310;
  const boardPadX = 36;
  const tineStep = (width - boardPadX * 2) / count;
  const tineW = Math.min(28, tineStep - 6);
  const bridgeY = 58;
  const maxTineLen = 210;

  const highlightSet = new Set(highlightedIndices);
  const activeSet = new Set(activeIndices);

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full max-w-[780px] mx-auto select-none"
        role="img"
        aria-label="Interactive Kalimba Thumb Piano"
      >
        <defs>
          <linearGradient id="kalimbaBody" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#121a30" />
            <stop offset="55%" stopColor="#0c1222" />
            <stop offset="100%" stopColor="#080c18" />
          </linearGradient>
          <linearGradient id="tineSteel" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#94a3b8" />
            <stop offset="55%" stopColor="#cbd5e1" />
            <stop offset="100%" stopColor="#64748b" />
          </linearGradient>
          <linearGradient id="tineMarked" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e3a5f" />
            <stop offset="60%" stopColor="#29527a" />
            <stop offset="100%" stopColor="#162b47" />
          </linearGradient>
          <linearGradient id="tineHighlight" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00f0ff" />
            <stop offset="100%" stopColor="#0284c7" />
          </linearGradient>
          <linearGradient id="tineActive" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#00ff9d" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
        </defs>

        {/* Obsidian Resonant Body */}
        <rect
          x="14"
          y="14"
          width={width - 28}
          height={height - 28}
          rx="28"
          fill="url(#kalimbaBody)"
          stroke="rgba(0, 240, 255, 0.28)"
          strokeWidth="2"
        />

        {/* Sound Hole */}
        <circle
          cx={width / 2}
          cy={height - 62}
          r="34"
          fill="#04070e"
          stroke="rgba(208, 120, 255, 0.35)"
          strokeWidth="2"
        />
        <circle
          cx={width / 2}
          cy={height - 62}
          r="39"
          fill="none"
          stroke="rgba(0, 240, 255, 0.16)"
          strokeWidth="1"
          strokeDasharray="4 4"
        />

        {/* Upper Bridge Bar + Screws */}
        <rect
          x="26"
          y={bridgeY - 18}
          width={width - 52}
          height="16"
          rx="4"
          fill="#1e293b"
          stroke="rgba(148, 163, 184, 0.45)"
          strokeWidth="1"
        />
        <line
          x1="28"
          y1={bridgeY + 4}
          x2={width - 28}
          y2={bridgeY + 4}
          stroke="#94a3b8"
          strokeWidth="2.5"
        />

        {/* Left / Right Side Labels */}
        <text
          x="42"
          y="33"
          fill="#94a3b8"
          fontSize="10"
          fontWeight="700"
          letterSpacing="1.5"
        >
          ← LEFT THUMB
        </text>
        <text
          x={width - 42}
          y="33"
          textAnchor="end"
          fill="#94a3b8"
          fontSize="10"
          fontWeight="700"
          letterSpacing="1.5"
        >
          RIGHT THUMB →
        </text>

        {/* Tines */}
        {tines.map((tine, idx) => {
          const cx = boardPadX + idx * tineStep + tineStep / 2;
          const x = cx - tineW / 2;
          const len = Math.round(maxTineLen * tine.lengthRatio);
          const isActive = activeSet.has(idx);
          const isHighlighted = highlightSet.has(idx);

          const fill = isActive
            ? 'url(#tineActive)'
            : isHighlighted
              ? 'url(#tineHighlight)'
              : tine.marked
                ? 'url(#tineMarked)'
                : 'url(#tineSteel)';

          const textColor = isActive || isHighlighted
            ? '#04070e'
            : tine.marked
              ? '#e0f2fe'
              : '#0f172a';

          return (
            <g
              key={tine.index}
              onClick={() => onPluckTine?.(tine)}
              className="cursor-pointer transition-transform"
              style={{
                filter: isActive
                  ? 'drop-shadow(0 0 10px rgba(0,255,157,0.85))'
                  : isHighlighted
                    ? 'drop-shadow(0 0 8px rgba(0,240,255,0.65))'
                    : undefined,
              }}
            >
              {/* Tine metal bar */}
              <rect
                x={x}
                y={bridgeY - 4}
                width={tineW}
                height={len}
                rx={tineW / 2.6}
                fill={fill}
                stroke={
                  isActive
                    ? '#6ee7b7'
                    : isHighlighted
                      ? '#67e8f9'
                      : 'rgba(15, 23, 42, 0.5)'
                }
                strokeWidth={isActive || isHighlighted ? 1.8 : 1}
              />

              {/* Subtle center ridge line */}
              <line
                x1={cx}
                y1={bridgeY + 6}
                x2={cx}
                y2={bridgeY + len - 44}
                stroke="rgba(255,255,255,0.22)"
                strokeWidth="1"
              />

              {/* Jianpu Number Notation near tip */}
              <text
                x={cx}
                y={bridgeY + len - 24}
                textAnchor="middle"
                fill={textColor}
                fontSize="12"
                fontWeight="800"
                fontFamily="ui-monospace, SFMono-Regular, monospace"
              >
                {tine.jianpu}
              </text>

              {/* Letter Note Name */}
              {showNoteNames && (
                <text
                  x={cx}
                  y={bridgeY + len - 10}
                  textAnchor="middle"
                  fill={textColor}
                  fontSize="9.5"
                  fontWeight="700"
                  opacity={0.9}
                >
                  {tine.noteName}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

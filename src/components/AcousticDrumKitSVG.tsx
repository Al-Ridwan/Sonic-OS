import React from 'react';
import type { DrumPadId } from '../audio/drumMachine';

interface AcousticDrumKitSVGProps {
  activePads: Set<DrumPadId>;
  onHit: (pad: DrumPadId) => void;
}

/**
 * Interactive top-down Acoustic Studio Drum Kit SVG.
 * Every drum head & cymbal is clickable/tappable and glows when struck or sequenced.
 */
export const AcousticDrumKitSVG: React.FC<AcousticDrumKitSVGProps> = ({ activePads, onHit }) => {
  const isLit = (id: DrumPadId) => activePads.has(id);

  return (
    <div className="w-full overflow-x-auto">
      <svg
        viewBox="0 0 680 340"
        className="w-full max-w-[680px] mx-auto select-none"
        role="img"
        aria-label="Interactive Acoustic Drum Kit"
      >
        <defs>
          <radialGradient id="cymbalGold" cx="45%" cy="40%" r="55%">
            <stop offset="0%" stopColor="#fde68a" />
            <stop offset="60%" stopColor="#d97706" />
            <stop offset="100%" stopColor="#78350f" />
          </radialGradient>
          <radialGradient id="drumHead" cx="45%" cy="40%" r="60%">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="85%" stopColor="#0f172a" />
            <stop offset="100%" stopColor="#020617" />
          </radialGradient>
        </defs>

        {/* Studio Stage Rug */}
        <rect
          x="18"
          y="14"
          width="644"
          height="312"
          rx="28"
          fill="rgba(8, 12, 24, 0.72)"
          stroke="rgba(0, 240, 255, 0.22)"
          strokeWidth="1.5"
        />

        {/* KICK BASS DRUM (Center Top) */}
        <g
          onClick={() => onHit('kick')}
          className="cursor-pointer"
          style={{
            filter: isLit('kick') ? 'drop-shadow(0 0 18px #00f0ff)' : undefined,
          }}
        >
          <rect
            x="255"
            y="42"
            width="170"
            height="108"
            rx="22"
            fill={isLit('kick') ? 'rgba(0, 240, 255, 0.25)' : '#0f172a'}
            stroke={isLit('kick') ? '#00f0ff' : '#38bdf8'}
            strokeWidth={isLit('kick') ? 4 : 2.5}
          />
          <text x="340" y="92" textAnchor="middle" fill="#e0f2fe" fontSize="15" fontWeight="900">
            KICK DRUM
          </text>
          <text x="340" y="112" textAnchor="middle" fill="#7dd3fc" fontSize="10" fontFamily="monospace">
            [Key 1]
          </text>
        </g>

        {/* CRASH CYMBAL (Top Left) */}
        <g
          onClick={() => onHit('crash')}
          className="cursor-pointer"
          style={{
            filter: isLit('crash') ? 'drop-shadow(0 0 18px #fb7185)' : undefined,
          }}
        >
          <circle
            cx="138"
            cy="88"
            r="58"
            fill="url(#cymbalGold)"
            opacity={isLit('crash') ? 1 : 0.85}
            stroke={isLit('crash') ? '#fb7185' : '#fcd34d'}
            strokeWidth={isLit('crash') ? 4 : 2}
          />
          <circle cx="138" cy="88" r="14" fill="#92400e" stroke="#fef08a" strokeWidth="1.5" />
          <text x="138" y="130" textAnchor="middle" fill="#1e1b4b" fontSize="11" fontWeight="900">
            CRASH [8]
          </text>
        </g>

        {/* RIDE / RIM CYMBAL (Top Right) */}
        <g
          onClick={() => onHit('rim')}
          className="cursor-pointer"
          style={{
            filter: isLit('rim') ? 'drop-shadow(0 0 18px #a78bfa)' : undefined,
          }}
        >
          <circle
            cx="542"
            cy="92"
            r="64"
            fill="url(#cymbalGold)"
            opacity={isLit('rim') ? 1 : 0.84}
            stroke={isLit('rim') ? '#a78bfa' : '#fcd34d'}
            strokeWidth={isLit('rim') ? 4 : 2}
          />
          <circle cx="542" cy="92" r="16" fill="#92400e" stroke="#fef08a" strokeWidth="1.5" />
          <text x="542" y="138" textAnchor="middle" fill="#1e1b4b" fontSize="11" fontWeight="900">
            RIDE / RIM [7]
          </text>
        </g>

        {/* HI-HAT CLOSED (Left) */}
        <g
          onClick={() => onHit('closedHat')}
          className="cursor-pointer"
          style={{
            filter: isLit('closedHat') ? 'drop-shadow(0 0 16px #00ff9d)' : undefined,
          }}
        >
          <circle
            cx="104"
            cy="214"
            r="46"
            fill="url(#cymbalGold)"
            opacity={isLit('closedHat') ? 1 : 0.86}
            stroke={isLit('closedHat') ? '#00ff9d' : '#fde68a'}
            strokeWidth={isLit('closedHat') ? 4 : 2}
          />
          <circle cx="104" cy="214" r="9" fill="#064e3b" />
          <text x="104" y="246" textAnchor="middle" fill="#022c22" fontSize="10" fontWeight="900">
            HI-HAT [4]
          </text>
        </g>

        {/* OPEN HI-HAT (Bottom Left) */}
        <g
          onClick={() => onHit('openHat')}
          className="cursor-pointer"
          style={{
            filter: isLit('openHat') ? 'drop-shadow(0 0 16px #38bdf8)' : undefined,
          }}
        >
          <circle
            cx="166"
            cy="274"
            r="34"
            fill="url(#cymbalGold)"
            opacity={isLit('openHat') ? 1 : 0.78}
            stroke={isLit('openHat') ? '#38bdf8' : '#fde68a'}
            strokeWidth={isLit('openHat') ? 4 : 2}
          />
          <text x="166" y="278" textAnchor="middle" fill="#0c4a6e" fontSize="9.5" fontWeight="900">
            OPEN [5]
          </text>
        </g>

        {/* SNARE DRUM (Center Left) */}
        <g
          onClick={() => onHit('snare')}
          className="cursor-pointer"
          style={{
            filter: isLit('snare') ? 'drop-shadow(0 0 18px #d078ff)' : undefined,
          }}
        >
          <circle
            cx="265"
            cy="226"
            r="58"
            fill={isLit('snare') ? 'rgba(208, 120, 255, 0.25)' : 'url(#drumHead)'}
            stroke={isLit('snare') ? '#d078ff' : '#c084fc'}
            strokeWidth={isLit('snare') ? 4.5 : 3}
          />
          <circle cx="265" cy="226" r="46" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
          <text x="265" y="224" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="900">
            SNARE
          </text>
          <text x="265" y="241" textAnchor="middle" fill="#e879f9" fontSize="10" fontFamily="monospace">
            [Key 2]
          </text>
        </g>

        {/* RACK TOM / FLOOR TOM (Center Right) */}
        <g
          onClick={() => onHit('tom')}
          className="cursor-pointer"
          style={{
            filter: isLit('tom') ? 'drop-shadow(0 0 18px #fbbf24)' : undefined,
          }}
        >
          <circle
            cx="422"
            cy="218"
            r="56"
            fill={isLit('tom') ? 'rgba(251, 191, 36, 0.24)' : 'url(#drumHead)'}
            stroke={isLit('tom') ? '#fbbf24' : '#f59e0b'}
            strokeWidth={isLit('tom') ? 4.5 : 3}
          />
          <text x="422" y="216" textAnchor="middle" fill="#ffffff" fontSize="14" fontWeight="900">
            TOMS
          </text>
          <text x="422" y="233" textAnchor="middle" fill="#fde68a" fontSize="10" fontFamily="monospace">
            [Key 6]
          </text>
        </g>

        {/* HAND CLAP / PERC PAD (Far Right) */}
        <g
          onClick={() => onHit('clap')}
          className="cursor-pointer"
          style={{
            filter: isLit('clap') ? 'drop-shadow(0 0 18px #f472b6)' : undefined,
          }}
        >
          <rect
            x="512"
            y="196"
            width="116"
            height="72"
            rx="18"
            fill={isLit('clap') ? 'rgba(244, 114, 182, 0.28)' : 'url(#drumHead)'}
            stroke={isLit('clap') ? '#f472b6' : '#ec4899'}
            strokeWidth={isLit('clap') ? 4 : 2.5}
          />
          <text x="570" y="229" textAnchor="middle" fill="#ffffff" fontSize="13" fontWeight="900">
            CLAP / PERC
          </text>
          <text x="570" y="246" textAnchor="middle" fill="#f9a8d4" fontSize="10" fontFamily="monospace">
            [Key 3]
          </text>
        </g>
      </svg>
    </div>
  );
};

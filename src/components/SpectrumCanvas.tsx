import React, { useEffect, useRef } from 'react';

interface SpectrumCanvasProps {
  analyser: AnalyserNode | null;
  sampleRate: number;
  active: boolean;
  onPeakHz?: (hz: number | null) => void;
}

export const SpectrumCanvas: React.FC<SpectrumCanvasProps> = ({
  analyser,
  sampleRate,
  active,
  onPeakHz,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const peakHoldRef = useRef<Float32Array>(new Float32Array(48));

  useEffect(() => {
    let rafId = 0;
    const bars = 48;
    const minFreq = 50;
    const maxFreq = 2000;
    const freqData = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;

    const draw = () => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const w = canvas.width;
          const h = canvas.height;
          ctx.clearRect(0, 0, w, h);

          // Subtle horizontal studio grid lines
          ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
          ctx.lineWidth = 1;
          for (let g = 1; g < 4; g++) {
            const gy = (h / 4) * g;
            ctx.beginPath();
            ctx.moveTo(0, gy);
            ctx.lineTo(w, gy);
            ctx.stroke();
          }

          let peakBinVal = 0;
          let peakBinHz: number | null = null;

          if (active && analyser && freqData) {
            analyser.getByteFrequencyData(freqData);
            const nyquist = sampleRate / 2;
            const binCount = freqData.length;

            for (let b = 0; b < bars; b++) {
              const f0 = minFreq * Math.pow(maxFreq / minFreq, b / bars);
              const f1 = minFreq * Math.pow(maxFreq / minFreq, (b + 1) / bars);
              const i0 = Math.max(0, Math.floor((f0 / nyquist) * binCount));
              const i1 = Math.min(binCount - 1, Math.max(i0, Math.ceil((f1 / nyquist) * binCount)));

              let maxVal = 0;
              for (let i = i0; i <= i1; i++) {
                if (freqData[i] > maxVal) maxVal = freqData[i];
              }
              const norm = maxVal / 255;
              if (maxVal > peakBinVal && maxVal > 28) {
                peakBinVal = maxVal;
                peakBinHz = (f0 + f1) / 2;
              }
              peakHoldRef.current[b] = Math.max(norm, peakHoldRef.current[b] - 0.012);

              const barH = Math.max(2, norm * (h - 18));
              const x = b * (w / bars) + 1.5;
              const bw = Math.max(2, w / bars - 3);
              const grad = ctx.createLinearGradient(0, h, 0, h - barH);
              grad.addColorStop(0, '#00f0ff');
              grad.addColorStop(0.65, '#38bdf8');
              grad.addColorStop(1, '#d078ff');
              ctx.fillStyle = grad;
              ctx.fillRect(x, h - barH, bw, barH);

              // Peak hold cap
              const py = h - Math.max(3, peakHoldRef.current[b] * (h - 18));
              ctx.fillStyle = '#00ff9d';
              ctx.fillRect(x, py - 2, bw, 2);
            }
            const now = performance.now();
            if (now - lastPeakEmit > 100) {
              lastPeakEmit = now;
              onPeakHz?.(peakBinHz);
            }
          } else {
            // Idle baseline bars (drawn once, no 60fps loop when inactive)
            for (let b = 0; b < bars; b++) {
              const x = b * (w / bars) + 1.5;
              const bw = Math.max(2, w / bars - 3);
              ctx.fillStyle = 'rgba(0, 240, 255, 0.16)';
              ctx.fillRect(x, h - 4, bw, 4);
            }
            return;
          }
        }
      }
      rafId = requestAnimationFrame(draw);
    };

    let lastPeakEmit = 0;
    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [analyser, sampleRate, active, onPeakHz]);

  return (
    <canvas
      ref={canvasRef}
      width={520}
      height={190}
      className="w-full h-44 rounded-xl bg-[#050811] border border-cyan-500/20"
    />
  );
};

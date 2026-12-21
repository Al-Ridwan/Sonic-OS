import React, { useEffect, useRef } from 'react';
import { useTransport } from '../context/AppContext';

/**
 * Lightweight 60fps ambient aurora + perspective horizon canvas that breathes
 * subtly and pulses on every metronome beat. Respects Pure OLED Black theme.
 */
export const ReactiveStudioBackdrop: React.FC = () => {
  const { metroRunning, metroBeat, beatPulseKey } = useTransport();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pulseRef = useRef<number>(0);

  useEffect(() => {
    if (metroRunning) {
      pulseRef.current = metroBeat === 0 ? 1.0 : 0.65;
    }
  }, [beatPulseKey, metroRunning, metroBeat]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let t = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const particles = Array.from({ length: 28 }, (_, i) => ({
      x: ((i * 137.5) % 100) / 100,
      y: ((i * 73.1) % 100) / 100,
      r: 1 + (i % 3) * 0.7,
      vy: 0.00018 + (i % 4) * 0.00009,
    }));

    const render = () => {
      t += 0.012;
      pulseRef.current *= 0.92;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const theme = document.documentElement.getAttribute('data-theme') || 'cyber';

      if (theme === 'oled') {
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, w, h);
        raf = requestAnimationFrame(render);
        return;
      }

      const style = getComputedStyle(document.documentElement);
      const rgb1 = style.getPropertyValue('--sonic-accent-rgb').trim() || '0, 240, 255';
      const rgb2 = style.getPropertyValue('--sonic-accent2-rgb').trim() || '208, 120, 255';
      const bg = style.getPropertyValue('--sonic-bg').trim() || '#060912';

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // Drifting Aurora Orbs (breathe + react to beat pulse)
      const pBoost = pulseRef.current * 0.14;
      const orb1X = w * (0.18 + Math.sin(t * 0.5) * 0.08);
      const orb1Y = h * (0.16 + Math.cos(t * 0.4) * 0.06);
      const g1 = ctx.createRadialGradient(orb1X, orb1Y, 10, orb1X, orb1Y, Math.max(w, h) * 0.48);
      g1.addColorStop(0, `rgba(${rgb1}, ${(0.18 + pBoost).toFixed(3)})`);
      g1.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g1;
      ctx.fillRect(0, 0, w, h);

      const orb2X = w * (0.82 + Math.cos(t * 0.45) * 0.08);
      const orb2Y = h * (0.8 + Math.sin(t * 0.35) * 0.06);
      const g2 = ctx.createRadialGradient(orb2X, orb2Y, 10, orb2X, orb2Y, Math.max(w, h) * 0.5);
      g2.addColorStop(0, `rgba(${rgb2}, ${(0.16 + pBoost * 0.8).toFixed(3)})`);
      g2.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g2;
      ctx.fillRect(0, 0, w, h);

      // Perspective Synth Horizon Grid at bottom 28%
      const horizonY = h * 0.72;
      ctx.strokeStyle = `rgba(${rgb1}, ${(0.075 + pulseRef.current * 0.09).toFixed(3)})`;
      ctx.lineWidth = 1;
      for (let i = 0; i < 8; i++) {
        const frac = Math.pow(i / 7, 1.7);
        const y = horizonY + frac * (h - horizonY);
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      const centerX = w / 2;
      for (let k = -8; k <= 8; k++) {
        ctx.beginPath();
        ctx.moveTo(centerX + k * 28, horizonY);
        ctx.lineTo(centerX + k * 155, h);
        ctx.stroke();
      }

      // Floating Harmonic Particles
      ctx.fillStyle = `rgba(${rgb1}, 0.38)`;
      for (const pt of particles) {
        pt.y -= pt.vy;
        if (pt.y < 0) pt.y = 1;
        ctx.beginPath();
        ctx.arc(pt.x * w, pt.y * h, pt.r + pulseRef.current * 1.1, 0, Math.PI * 2);
        ctx.fill();
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 -z-10 w-full h-full pointer-events-none"
    />
  );
};

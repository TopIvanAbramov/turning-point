import { useEffect, useRef } from 'react';
import { tokenRgb } from '../lib/color';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A fixed, seeded star field behind the globe. Redrawn on resize, never animated. */
export function Starfield() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let frame = 0;
    const draw = () => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, rect.width, rect.height);

      const rand = mulberry32(1600);
      const ink = tokenRgb('--star-ink');
      const warm = tokenRgb('--star-ink-warm');
      const count = Math.min(420, Math.round((rect.width * rect.height) / 3800));

      for (let i = 0; i < count; i += 1) {
        const x = rand() * rect.width;
        const y = rand() * rect.height;
        const size = rand() < 0.86 ? 0.4 + rand() * 0.7 : 1.1 + rand() * 0.9;
        const alpha = 0.12 + rand() * rand() * 0.55;
        const color = rand() < 0.72 ? ink : warm;
        ctx.beginPath();
        ctx.fillStyle = `rgba(${color.r}, ${color.g}, ${color.b}, ${alpha.toFixed(3)})`;
        ctx.arc(x, y, size, 0, Math.PI * 2);
        ctx.fill();
      }

      // A sparse, tilted band of faint dust gives the field depth without a glow.
      ctx.save();
      ctx.translate(rect.width * 0.5, rect.height * 0.48);
      ctx.rotate(-0.46);
      for (let i = 0; i < 120; i += 1) {
        const along = (rand() - 0.5) * rect.width * 1.3;
        const across = (rand() - 0.5) * rect.height * 0.22;
        const alpha = 0.025 + rand() * 0.06;
        ctx.beginPath();
        ctx.fillStyle = `rgba(${ink.r}, ${ink.g}, ${ink.b}, ${alpha.toFixed(3)})`;
        ctx.arc(along, across, 0.5 + rand() * 0.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(draw);
    };

    schedule();
    const observer = new ResizeObserver(schedule);
    observer.observe(canvas);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return <canvas ref={canvasRef} className="starfield" aria-hidden="true" />;
}

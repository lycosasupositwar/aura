import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';

interface AuroraIntroProps {
  onComplete: () => void;
}

interface Star {
  x: number;
  y: number;
  size: number;
  alpha: number;
  phase: number;
  tint: string;
}

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  color: string;
}

interface AuroraRibbon {
  baseYRatio: number;
  amp1: number;
  amp2: number;
  freq1: number;
  freq2: number;
  speed: number;
  phase: number;
  rayHeightRatio: number;
  baseColor: [number, number, number];
  topColor: [number, number, number];
  opacity: number;
}

const TOTAL_DURATION_MS = 4800;

const RIBBONS: AuroraRibbon[] = [
  {
    baseYRatio: 0.42,
    amp1: 58,
    amp2: 26,
    freq1: 0.0021,
    freq2: 0.0052,
    speed: 0.00055,
    phase: 0.2,
    rayHeightRatio: 0.42,
    baseColor: [16, 185, 129], // emerald
    topColor: [56, 189, 248],  // cyan
    opacity: 0.28,
  },
  {
    baseYRatio: 0.36,
    amp1: 68,
    amp2: 28,
    freq1: 0.0017,
    freq2: 0.0044,
    speed: 0.00042,
    phase: 1.8,
    rayHeightRatio: 0.46,
    baseColor: [52, 211, 153], // mint
    topColor: [99, 102, 241],  // indigo
    opacity: 0.22,
  },
  {
    baseYRatio: 0.32,
    amp1: 52,
    amp2: 22,
    freq1: 0.0024,
    freq2: 0.0058,
    speed: 0.00068,
    phase: 3.1,
    rayHeightRatio: 0.38,
    baseColor: [56, 189, 248], // sky cyan
    topColor: [168, 85, 247],  // violet
    opacity: 0.2,
  },
  {
    baseYRatio: 0.48,
    amp1: 42,
    amp2: 18,
    freq1: 0.0019,
    freq2: 0.0046,
    speed: 0.0005,
    phase: 4.4,
    rayHeightRatio: 0.3,
    baseColor: [16, 185, 129], // emerald
    topColor: [245, 158, 11],  // subtle warm amber tip
    opacity: 0.14,
  },
  {
    baseYRatio: 0.28,
    amp1: 62,
    amp2: 24,
    freq1: 0.0014,
    freq2: 0.0038,
    speed: 0.00035,
    phase: 5.5,
    rayHeightRatio: 0.44,
    baseColor: [99, 102, 241], // indigo
    topColor: [56, 189, 248],  // cyan
    opacity: 0.16,
  },
];

function drawMountainRidge(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  baseY: number,
  peaks: Array<[number, number]>,
  fill: string,
) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, height);
  ctx.lineTo(0, baseY);
  for (const [rx, ry] of peaks) {
    ctx.lineTo(rx * width, baseY - ry * height);
  }
  ctx.lineTo(width, baseY + 12);
  ctx.lineTo(width, height);
  ctx.closePath();
  ctx.fill();
}

/**
 * Pure procedural Full HD / 4K Retina 60 FPS Aurora Borealis Awakening intro.
 * Zero external image payload, razor-sharp at every resolution, CSP compliant.
 */
export function AuroraIntro({ onComplete }: AuroraIntroProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const doneRef = useRef(false);
  const [fading, setFading] = useState(false);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onComplete();
  };

  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const quick = window.setTimeout(finish, 900);
      return () => window.clearTimeout(quick);
    }

    const tFade = window.setTimeout(() => setFading(true), TOTAL_DURATION_MS - 950);
    const tEnd = window.setTimeout(finish, TOTAL_DURATION_MS);
    return () => {
      window.clearTimeout(tFade);
      window.clearTimeout(tEnd);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const starTints = ['#f8fafc', '#e0f2fe', '#d1fae5', '#fef3c7', '#e0e7ff'];
    const stars: Star[] = Array.from({ length: 220 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height * 0.86,
      size: Math.random() * 1.65 + 0.35,
      alpha: Math.random() * 0.65 + 0.25,
      phase: Math.random() * Math.PI * 2,
      tint: starTints[Math.floor(Math.random() * starTints.length)] ?? '#f8fafc',
    }));

    const moteColors = [
      'rgba(52, 211, 153, ',
      'rgba(56, 189, 248, ',
      'rgba(253, 230, 138, ',
      'rgba(199, 210, 254, ',
    ];
    const motes: DustMote[] = Array.from({ length: 50 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.24,
      vy: -Math.random() * 0.38 - 0.1,
      size: Math.random() * 2.2 + 0.7,
      alpha: Math.random() * 0.45 + 0.2,
      color: moteColors[Math.floor(Math.random() * moteColors.length)] ?? 'rgba(56, 189, 248, ',
    }));

    const startTime = performance.now();
    let rafId = 0;

    const shootStart = 1200;
    const shootDuration = 1050;

    const render = (now: number) => {
      const elapsed = now - startTime;
      const reveal = Math.min(1, elapsed / 1100);

      // 1. Deep Nordic night sky gradient
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#02050d');
      sky.addColorStop(0.38, '#061124');
      sky.addColorStop(0.72, '#091f2f');
      sky.addColorStop(1, '#05161f');
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // Subtle atmospheric aurora glow on horizon
      const horizonGlow = ctx.createRadialGradient(
        width * 0.5,
        height * 0.72,
        10,
        width * 0.5,
        height * 0.72,
        Math.max(width, height) * 0.62,
      );
      horizonGlow.addColorStop(0, `rgba(16, 185, 129, ${0.14 * reveal})`);
      horizonGlow.addColorStop(0.45, `rgba(56, 189, 248, ${0.08 * reveal})`);
      horizonGlow.addColorStop(1, 'rgba(4, 8, 20, 0)');
      ctx.fillStyle = horizonGlow;
      ctx.fillRect(0, 0, width, height);

      // 2. Twinkling pinpoint starfield
      for (const s of stars) {
        const twinkle = 0.62 + 0.38 * Math.sin(elapsed * 0.0026 + s.phase);
        ctx.globalAlpha = s.alpha * twinkle;
        ctx.fillStyle = s.tint;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 3. Multi-layered vertical ray Aurora Borealis curtains (polar-light shimmer)
      ctx.globalCompositeOperation = 'lighter';
      const raySpacing = Math.max(8, Math.floor(width / 110));

      for (const r of RIBBONS) {
        const baseY = height * r.baseYRatio;
        const maxRayH = height * r.rayHeightRatio;
        const [br, bg, bb] = r.baseColor;
        const [tr, tg, tb] = r.topColor;

        for (let x = -raySpacing; x <= width + raySpacing; x += raySpacing) {
          const wave =
            Math.sin(x * r.freq1 + elapsed * r.speed + r.phase) * r.amp1 +
            Math.cos(x * r.freq2 - elapsed * r.speed * 0.65 + r.phase) * r.amp2;

          // Subtle vertical brightness striping creates realistic silk curtain folds.
          const fold =
            0.48 +
            0.52 *
              Math.sin(x * 0.022 + elapsed * r.speed * 1.8 + r.phase) *
              Math.cos(x * 0.009 - elapsed * r.speed * 0.9);
          const alpha = Math.max(0.02, r.opacity * fold * reveal);
          const localH = maxRayH * (0.68 + 0.32 * fold);
          const yBottom = baseY + wave;
          const yTop = yBottom - localH;

          const grad = ctx.createLinearGradient(0, yBottom, 0, yTop);
          grad.addColorStop(0, `rgba(${br}, ${bg}, ${bb}, 0)`);
          grad.addColorStop(0.18, `rgba(${br}, ${bg}, ${bb}, ${alpha})`);
          grad.addColorStop(0.62, `rgba(${tr}, ${tg}, ${tb}, ${alpha * 0.55})`);
          grad.addColorStop(1, `rgba(${tr}, ${tg}, ${tb}, 0)`);

          ctx.fillStyle = grad;
          ctx.fillRect(x, yTop, raySpacing * 1.55, localH + 14);
        }
      }

      // 4. Single graceful shooting star
      if (elapsed >= shootStart && elapsed <= shootStart + shootDuration) {
        const p = (elapsed - shootStart) / shootDuration;
        const sx = width * 0.14 + p * width * 0.62;
        const sy = height * 0.12 + p * height * 0.24;
        const tailLen = 120;
        const fade = Math.sin(p * Math.PI);
        const sg = ctx.createLinearGradient(sx - tailLen, sy - tailLen * 0.38, sx, sy);
        sg.addColorStop(0, 'rgba(255, 255, 255, 0)');
        sg.addColorStop(1, `rgba(224, 242, 254, ${fade * 0.92})`);
        ctx.strokeStyle = sg;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx - tailLen, sy - tailLen * 0.38);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }

      // 5. Gently drifting luminous motes
      for (const m of motes) {
        m.x += m.vx;
        m.y += m.vy;
        if (m.y < -12) {
          m.y = height + 12;
          m.x = Math.random() * width;
        }
        if (m.x < -12) m.x = width + 12;
        if (m.x > width + 12) m.x = -12;
        const pulse = 0.6 + 0.4 * Math.sin(elapsed * 0.0022 + m.x * 0.01);
        ctx.fillStyle = `${m.color}${m.alpha * pulse * reveal})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // 6. Minimalist silhouetted Nordic mountain horizon (grounding depth)
      ctx.globalCompositeOperation = 'source-over';
      drawMountainRidge(
        ctx,
        width,
        height,
        height * 0.91,
        [
          [0.08, 0.06],
          [0.19, 0.11],
          [0.31, 0.05],
          [0.44, 0.13],
          [0.57, 0.07],
          [0.72, 0.12],
          [0.85, 0.06],
          [0.95, 0.09],
        ],
        'rgba(5, 13, 24, 0.85)',
      );
      drawMountainRidge(
        ctx,
        width,
        height,
        height * 0.95,
        [
          [0.12, 0.05],
          [0.25, 0.08],
          [0.39, 0.03],
          [0.52, 0.09],
          [0.66, 0.04],
          [0.81, 0.08],
          [0.94, 0.05],
        ],
        '#030712',
      );

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <motion.div
      role="dialog"
      aria-label="Bienvenue sur Aura Dashboard"
      initial={{ opacity: 1 }}
      animate={{ opacity: fading ? 0 : 1 }}
      transition={{ duration: 0.95, ease: 'easeInOut' }}
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#02050d]"
    >
      {/* Full HD / 4K procedural Aurora Borealis Canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Centered frosted-glass Aura prism & serene wordmark reveal */}
      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <motion.div
          initial={{ opacity: 0, scale: 0.78, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 1.15, delay: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="relative mb-7 flex h-24 w-24 items-center justify-center rounded-[28px] border border-white/25 bg-white/10 shadow-[0_0_90px_rgba(16,185,129,0.3)] backdrop-blur-2xl sm:h-28 sm:w-28 sm:rounded-[32px]"
        >
          <motion.div
            aria-hidden="true"
            animate={{ scale: [1, 1.18, 1], opacity: [0.45, 0.8, 0.45] }}
            transition={{ repeat: Infinity, duration: 3.4, ease: 'easeInOut' }}
            className="pointer-events-none absolute -inset-4 rounded-[40px] bg-gradient-to-br from-amber-300/35 via-emerald-400/35 to-sky-400/35 blur-2xl"
          />

          <svg viewBox="0 0 128 128" className="relative h-14 w-14 sm:h-16 sm:w-16" aria-hidden="true">
            <defs>
              <linearGradient id="auraPrismIntro" x1="0.15" y1="0.1" x2="0.88" y2="0.92">
                <stop offset="0%" stopColor="#FDE68A" />
                <stop offset="46%" stopColor="#34D399" />
                <stop offset="100%" stopColor="#38BDF8" />
              </linearGradient>
            </defs>
            <path
              d="M64 16 L106 106 H85 L76 84 H52 L43 106 H22 Z M64 43 L56 68 H72 Z"
              fill="url(#auraPrismIntro)"
              fillRule="evenodd"
            />
          </svg>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, letterSpacing: '0.62em', y: 10 }}
          animate={{ opacity: 1, letterSpacing: '0.38em', y: 0 }}
          transition={{ duration: 1.3, delay: 0.75, ease: [0.22, 1, 0.36, 1] }}
          className="pl-[0.38em] text-4xl font-light text-white drop-shadow-[0_2px_28px_rgba(56,189,248,0.4)] sm:text-5xl"
        >
          AURA
        </motion.h1>

        <motion.div
          initial={{ scaleX: 0, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ duration: 0.9, delay: 1.25, ease: 'easeOut' }}
          className="my-4 h-px w-24 bg-gradient-to-r from-transparent via-emerald-300/85 to-transparent"
        />

        <motion.p
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 0.9, y: 0 }}
          transition={{ duration: 0.9, delay: 1.45, ease: 'easeOut' }}
          className="text-xs font-medium uppercase tracking-[0.26em] text-sky-100/85 sm:text-sm"
        >
          Bienvenue chez vous
        </motion.p>
      </div>

      {/* Discreet top-right Skip pill */}
      <button
        type="button"
        onClick={finish}
        className="glass-pill absolute right-4 top-4 z-20 inline-flex items-center gap-1.5 border-white/20 bg-slate-950/35 px-3.5 py-2 text-xs font-semibold text-white/90 transition hover:bg-white/20 active:scale-95"
      >
        <span>Passer</span>
        <X className="h-3.5 w-3.5" />
      </button>
    </motion.div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';

interface RocketLaunchIntroProps {
  onComplete: () => void;
}

interface Star {
  x: number;
  y: number;
  size: number;
  speed: number;
  alpha: number;
  twinklePhase: number;
  tint: string;
}

interface ExhaustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  radius: number;
  hue: 'white' | 'amber' | 'cyan' | 'smoke';
}

const TOTAL_DURATION_MS = 5000;

/**
 * Full HD (devicePixelRatio-scaled) 60 FPS first-launch rocket liftoff animation
 * carrying the frosted-glass Aura Dashboard capsule into the Milky Way galaxy.
 */
export function RocketLaunchIntro({ onComplete }: RocketLaunchIntroProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const doneRef = useRef(false);
  const [phase, setPhase] = useState<'ignition' | 'liftoff' | 'warp' | 'fade'>('ignition');

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    onComplete();
  };

  useEffect(() => {
    // Respect user reduced-motion preference gracefully.
    if (
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      const quick = window.setTimeout(finish, 900);
      return () => window.clearTimeout(quick);
    }

    const t1 = window.setTimeout(() => setPhase('liftoff'), 750);
    const t2 = window.setTimeout(() => setPhase('warp'), 2400);
    const t3 = window.setTimeout(() => setPhase('fade'), 4150);
    const t4 = window.setTimeout(finish, TOTAL_DURATION_MS);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      window.clearTimeout(t4);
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

    // 260 crisp multi-depth stars matching the Milky Way color temperature.
    const tints = ['#ffffff', '#e0f2fe', '#fef3c7', '#c7d2fe', '#bae6fd'];
    const stars: Star[] = Array.from({ length: 260 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() * 1.9 + 0.5,
      speed: Math.random() * 1.6 + 0.4,
      alpha: Math.random() * 0.65 + 0.35,
      twinklePhase: Math.random() * Math.PI * 2,
      tint: tints[Math.floor(Math.random() * tints.length)] ?? '#ffffff',
    }));

    const particles: ExhaustParticle[] = [];
    const startTime = performance.now();
    let rafId = 0;

    const render = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / TOTAL_DURATION_MS);

      ctx.clearRect(0, 0, width, height);

      // Compute dynamic starfield warp speed across phases.
      const warpFactor =
        t < 0.16
          ? 0.6
          : t < 0.5
            ? 0.6 + ((t - 0.16) / 0.34) * 14
            : t < 0.82
              ? 14.6 + ((t - 0.5) / 0.32) * 28
              : 42.6 - ((t - 0.82) / 0.18) * 32;

      // 1. Starfield & warp streaks
      for (const s of stars) {
        s.y += s.speed * warpFactor * 0.45;
        if (s.y > height + 30) {
          s.y = -20;
          s.x = Math.random() * width;
        }
        const twinkle = 0.72 + 0.28 * Math.sin(elapsed * 0.004 + s.twinklePhase);
        ctx.globalAlpha = s.alpha * twinkle;
        ctx.fillStyle = s.tint;

        if (warpFactor > 4) {
          const streakLen = Math.min(68, warpFactor * s.speed * 1.15);
          ctx.beginPath();
          ctx.strokeStyle = s.tint;
          ctx.lineWidth = s.size * 0.85;
          ctx.moveTo(s.x, s.y - streakLen);
          ctx.lineTo(s.x, s.y);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // 2. Compute rocket nozzle world coordinates (mirrors Framer Motion curve).
      let rocketY: number;
      if (t < 0.16) {
        rocketY = height * 0.66;
      } else if (t < 0.82) {
        const p = (t - 0.16) / 0.66;
        const eased = p * p * (3 - 2 * p);
        rocketY = height * 0.66 - eased * (height * 0.42);
      } else {
        const p = (t - 0.82) / 0.18;
        rocketY = height * 0.24 - p * p * (height * 0.85);
      }
      const nozzleX = width * 0.5 + (t < 0.18 ? (Math.random() - 0.5) * 2.5 : 0);
      const nozzleY = rocketY + 86;

      // 3. Emit dense plasma thruster exhaust particles
      const emitCount = t < 0.14 ? 4 : 9;
      for (let i = 0; i < emitCount; i++) {
        const r = Math.random();
        const hue: ExhaustParticle['hue'] =
          r < 0.28 ? 'white' : r < 0.64 ? 'amber' : r < 0.85 ? 'cyan' : 'smoke';
        particles.push({
          x: nozzleX + (Math.random() - 0.5) * (hue === 'smoke' ? 30 : 12),
          y: nozzleY + Math.random() * 8,
          vx: (Math.random() - 0.5) * (hue === 'smoke' ? 90 : 42),
          vy: (hue === 'smoke' ? 120 : 280) + Math.random() * 240,
          life: 0,
          maxLife: hue === 'smoke' ? 0.95 : 0.45 + Math.random() * 0.3,
          radius: hue === 'smoke' ? 16 + Math.random() * 18 : 3 + Math.random() * 5,
          hue,
        });
      }

      // 4. Update & render exhaust particles with additive plasma glow
      const dt = 0.016;
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        if (!p) continue;
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const progress = p.life / p.maxLife;
        const alpha = Math.max(0, 1 - progress);

        if (p.hue === 'smoke') {
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = `rgba(148, 163, 184, ${alpha * 0.14})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * (1 + progress * 1.4), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.globalCompositeOperation = 'lighter';
          const color =
            p.hue === 'white'
              ? `rgba(255, 255, 255, ${alpha * 0.9})`
              : p.hue === 'amber'
                ? `rgba(245, 158, 11, ${alpha * 0.8})`
                : `rgba(56, 189, 248, ${alpha * 0.7})`;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius * (1 - progress * 0.45), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalCompositeOperation = 'source-over';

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
      aria-label="Lancement d’Aura Dashboard"
      initial={{ opacity: 1 }}
      animate={{ opacity: phase === 'fade' ? 0 : 1 }}
      transition={{ duration: 0.85, ease: 'easeInOut' }}
      className="fixed inset-0 z-[100] overflow-hidden bg-[#050814]"
    >
      {/* Layer 1: Full HD Milky Way galactic backdrop with cinematic parallax */}
      <motion.img
        src="./milky-way-hd.jpg"
        alt=""
        aria-hidden="true"
        initial={{ scale: 1.08, y: 18, opacity: 0.85 }}
        animate={{
          scale: phase === 'warp' || phase === 'fade' ? 1.24 : 1.12,
          y: phase === 'warp' || phase === 'fade' ? -28 : 0,
          opacity: 1,
        }}
        transition={{ duration: 4.8, ease: 'easeOut' }}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />

      {/* Subtle vignette to sharpen contrast around rocket & dashboard capsule */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_45%,transparent_15%,rgba(5,8,20,0.72)_100%)]"
      />

      {/* Layer 2: HiDPI 60 FPS Starfield, warp streaks & volumetric exhaust canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      />

      {/* Layer 3: Frosted-glass Aura Dashboard capsule being lifted into the galaxy */}
      <motion.div
        aria-hidden="true"
        initial={{ y: '34vh', opacity: 0, scale: 0.72 }}
        animate={
          phase === 'ignition'
            ? { y: '30vh', opacity: 0.75, scale: 0.78 }
            : phase === 'liftoff'
              ? { y: '8vh', opacity: 0.95, scale: 0.9 }
              : phase === 'warp'
                ? { y: '-4vh', opacity: 1, scale: 1 }
                : { y: '-12vh', opacity: 0, scale: 1.12 }
        }
        transition={{ duration: 1.65, ease: [0.22, 1, 0.36, 1] }}
        className="pointer-events-none absolute inset-x-0 top-1/2 mx-auto w-[280px] -translate-y-1/2 rounded-3xl border border-white/25 bg-slate-900/45 p-4 shadow-[0_0_80px_rgba(56,189,248,0.28)] backdrop-blur-xl sm:w-[340px]"
      >
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400 shadow-[0_0_12px_rgba(251,191,36,0.9)]" />
            <span className="text-xs font-semibold tracking-wider text-white/90">
              AURA DASHBOARD
            </span>
          </div>
          <span className="rounded-full bg-emerald-400/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
            EN ORBITE
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="h-12 rounded-2xl border border-white/10 bg-white/10" />
          <div className="h-12 rounded-2xl border border-amber-400/30 bg-amber-400/15" />
          <div className="h-12 rounded-2xl border border-sky-400/30 bg-sky-400/15" />
        </div>
        <div className="mt-2 h-14 rounded-2xl border border-white/10 bg-gradient-to-r from-amber-400/15 via-sky-400/20 to-indigo-400/15" />
      </motion.div>

      {/* Layer 4: Ultra-detailed Titanium & Glass Aura Rocket */}
      <motion.div
        aria-hidden="true"
        initial={{ y: '18vh', scale: 0.92 }}
        animate={
          phase === 'ignition'
            ? {
                y: '18vh',
                x: [0, -1.5, 1.5, -1, 1, 0],
                scale: 0.95,
              }
            : phase === 'liftoff'
              ? { y: '-2vh', x: 0, scale: 1 }
              : phase === 'warp'
                ? { y: '-26vh', x: 0, scale: 0.92 }
                : { y: '-115vh', x: 0, scale: 0.78 }
        }
        transition={
          phase === 'ignition'
            ? { x: { repeat: Infinity, duration: 0.14 }, duration: 0.4 }
            : { duration: 1.55, ease: [0.32, 0, 0.2, 1] }
        }
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 drop-shadow-[0_0_32px_rgba(245,158,11,0.55)]"
      >
        <svg viewBox="0 0 180 260" className="h-56 w-40 sm:h-64 sm:w-44">
          <defs>
            <linearGradient id="hull" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#94A3B8" />
              <stop offset="32%" stopColor="#F8FAFC" />
              <stop offset="68%" stopColor="#E2E8F0" />
              <stop offset="100%" stopColor="#475569" />
            </linearGradient>
            <linearGradient id="nose" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
            <linearGradient id="finGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#1E3A8A" />
            </linearGradient>
            <linearGradient id="flameOuter" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="35%" stopColor="#FBBF24" />
              <stop offset="72%" stopColor="#38BDF8" stopOpacity="0.85" />
              <stop offset="100%" stopColor="#6366F1" stopOpacity="0" />
            </linearGradient>
            <radialGradient id="porthole" cx="35%" cy="30%" r="70%">
              <stop offset="0%" stopColor="#E0F2FE" />
              <stop offset="55%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#0C4A6E" />
            </radialGradient>
          </defs>

          {/* Animated plasma shock plume */}
          <motion.ellipse
            cx="90"
            cy="218"
            rx="16"
            ry="42"
            fill="url(#flameOuter)"
            animate={{ ry: [36, 54, 40], rx: [14, 18, 15], opacity: [0.92, 1, 0.88] }}
            transition={{ repeat: Infinity, duration: 0.16, ease: 'easeInOut' }}
          />
          <motion.ellipse
            cx="90"
            cy="204"
            rx="8"
            ry="20"
            fill="#FFFFFF"
            animate={{ ry: [16, 26, 18] }}
            transition={{ repeat: Infinity, duration: 0.12 }}
          />

          {/* Left & Right aerodynamic fins */}
          <path d="M56 142 L26 184 L58 178 Z" fill="url(#finGrad)" />
          <path d="M124 142 L154 184 L122 178 Z" fill="url(#finGrad)" />

          {/* Side boosters */}
          <rect x="46" y="114" width="14" height="62" rx="7" fill="url(#hull)" />
          <rect x="120" y="114" width="14" height="62" rx="7" fill="url(#hull)" />
          <path d="M47 176 L59 176 L56 186 L50 186 Z" fill="#334155" />
          <path d="M121 176 L133 176 L130 186 L124 186 Z" fill="#334155" />

          {/* Main rocket fuselage */}
          <path
            d="M90 14 C118 46 124 94 124 176 L56 176 C56 94 62 46 90 14 Z"
            fill="url(#hull)"
          />

          {/* Metallic nose cone */}
          <path
            d="M90 14 C105 32 114 52 118 72 L62 72 C66 52 75 32 90 14 Z"
            fill="url(#nose)"
          />

          {/* Structural titanium rings */}
          <rect x="61" y="72" width="58" height="4" rx="2" fill="#334155" opacity="0.65" />
          <rect x="56" y="148" width="68" height="4" rx="2" fill="#334155" opacity="0.5" />

          {/* Glass cockpit porthole */}
          <circle cx="90" cy="104" r="18" fill="#1E293B" />
          <circle cx="90" cy="104" r="14" fill="url(#porthole)" />
          <ellipse cx="84" cy="98" rx="4.5" ry="2.5" fill="#FFFFFF" opacity="0.7" transform="rotate(-25 84 98)" />

          {/* Subtle Aura prism stripe */}
          <path
            d="M90 130 L99 144 H93 L91.5 140 H88.5 L87 144 H81 Z"
            fill="#F59E0B"
            opacity="0.9"
          />

          {/* Engine bell nozzle */}
          <path d="M74 176 L106 176 L112 194 L68 194 Z" fill="#1E293B" />
          <rect x="68" y="191" width="44" height="4" rx="2" fill="#475569" />
        </svg>
      </motion.div>

      {/* Bottom tagline */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: phase === 'fade' ? 0 : 1, y: 0 }}
        transition={{ delay: 0.3, duration: 0.6 }}
        className="pointer-events-none absolute inset-x-0 bottom-10 flex flex-col items-center gap-1 text-center"
      >
        <p className="text-sm font-semibold tracking-[0.28em] text-white/95">
          AURA DASHBOARD
        </p>
        <p className="text-xs text-sky-200/80">
          {phase === 'ignition'
            ? 'Allumage des moteurs…'
            : phase === 'liftoff'
              ? 'Décollage vers la Voie Lactée…'
              : 'Mise en orbite réussie'}
        </p>
      </motion.div>

      {/* Top-right Skip button */}
      <button
        type="button"
        onClick={finish}
        className="glass-pill absolute right-4 top-4 z-10 inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/20 active:scale-95"
      >
        <span>Passer</span>
        <X className="h-3.5 w-3.5" />
      </button>
    </motion.div>
  );
}

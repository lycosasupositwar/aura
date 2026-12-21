import { useId } from 'react';
import { motion } from 'framer-motion';

interface GarageDoorIconProps {
  isOpen: boolean;
  isMoving?: boolean;
  size?: 'sm' | 'md' | 'banner';
}

/**
 * Animated sectional garage door SVG visually distinct from a classic hinged door.
 * Slats glide upward smoothly inside the frame to reveal a subtle warm interior
 * with a minimalist car silhouette and top status LED.
 */
export function GarageDoorIcon({
  isOpen,
  isMoving = false,
  size = 'md',
}: GarageDoorIconProps) {
  const rawId = useId();
  const ledColor = isMoving ? '#38bdf8' : isOpen ? '#f59e0b' : '#10b981';
  const clipId = `garage-clip-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  if (size === 'banner') {
    return (
      <div
        className={`relative flex h-20 w-full items-center justify-center overflow-hidden rounded-2xl border transition-colors ${
          isMoving
            ? 'border-sky-400/50 bg-sky-500/10'
            : isOpen
              ? 'border-amber-400/50 bg-amber-500/10'
              : 'border-emerald-400/35 bg-emerald-500/10'
        }`}
      >
        <svg viewBox="0 0 220 84" className="h-full w-auto" aria-hidden="true">
          <defs>
            <clipPath id={clipId}>
              <rect x="34" y="20" width="152" height="58" rx="3" />
            </clipPath>
          </defs>

          {/* Architectural roof fascia */}
          <path d="M16 20 L110 4 L204 20 L196 24 L24 24 Z" fill="currentColor" className="text-slate-700/80 dark:text-slate-200/80" />

          {/* Status LED bar */}
          <motion.rect
            x="92"
            y="14"
            width="36"
            height="3.5"
            rx="1.75"
            fill={ledColor}
            animate={isMoving ? { opacity: [1, 0.3, 1] } : { opacity: 1 }}
            transition={isMoving ? { repeat: Infinity, duration: 0.7 } : undefined}
          />

          {/* Garage opening interior */}
          <rect x="32" y="20" width="156" height="58" rx="4" fill="#0f172a" />
          <motion.rect
            x="34"
            y="20"
            width="152"
            height="58"
            rx="3"
            fill="#fef3c7"
            initial={false}
            animate={{ opacity: isOpen ? 0.14 : 0.02 }}
            transition={{ duration: 0.5 }}
          />

          {/* Minimalist car silhouette revealed when door opens */}
          <motion.g
            initial={false}
            animate={{ opacity: isOpen ? 0.85 : 0.15, y: isOpen ? 0 : 4 }}
            transition={{ duration: 0.55, ease: 'easeOut' }}
          >
            <path
              d="M66 64 L76 48 H144 L154 64 Z"
              fill="#38bdf8"
              fillOpacity="0.28"
              stroke="#7dd3fc"
              strokeWidth="1.2"
            />
            <rect x="60" y="60" width="100" height="12" rx="4" fill="#1e293b" stroke="#64748b" strokeWidth="1" />
            {/* Headlights */}
            <circle cx="72" cy="66" r="2.8" fill="#fef08a" />
            <circle cx="148" cy="66" r="2.8" fill="#fef08a" />
          </motion.g>

          {/* Animated sectional garage slats sliding vertically */}
          <g clipPath={`url(#${clipId})`}>
            <motion.g
              initial={false}
              animate={{ y: isOpen ? -48 : 0 }}
              transition={{ type: 'spring', stiffness: 120, damping: 20, mass: 1 }}
            >
              {[0, 1, 2, 3].map((idx) => {
                const sy = 20 + idx * 14.5;
                return (
                  <g key={idx}>
                    <rect
                      x="34"
                      y={sy}
                      width="152"
                      height="13"
                      rx="1.5"
                      className="fill-slate-300 dark:fill-slate-600"
                    />
                    <line
                      x1="40"
                      y1={sy + 6.5}
                      x2="180"
                      y2={sy + 6.5}
                      className="stroke-slate-400/60 dark:stroke-slate-400/35"
                      strokeWidth="1"
                    />
                    {/* Subtle handle/grip on bottom slat */}
                    {idx === 3 && (
                      <rect
                        x="98"
                        y={sy + 5}
                        width="24"
                        height="3"
                        rx="1.5"
                        className="fill-slate-600 dark:fill-slate-300"
                      />
                    )}
                  </g>
                );
              })}
              {/* Tiny windows on top slat */}
              <rect x="50" y="24" width="24" height="5.5" rx="1.2" fill="#0f172a" fillOpacity="0.55" />
              <rect x="86" y="24" width="48" height="5.5" rx="1.2" fill="#0f172a" fillOpacity="0.55" />
              <rect x="146" y="24" width="24" height="5.5" rx="1.2" fill="#0f172a" fillOpacity="0.55" />
            </motion.g>
          </g>

          {/* Outer frame rails */}
          <rect x="31" y="20" width="4" height="58" rx="1.5" className="fill-slate-500/80 dark:fill-slate-400/70" />
          <rect x="185" y="20" width="4" height="58" rx="1.5" className="fill-slate-500/80 dark:fill-slate-400/70" />
        </svg>

        <span
          className={`absolute right-2.5 top-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
            isMoving
              ? 'bg-sky-500/20 text-sky-700 dark:text-sky-200'
              : isOpen
                ? 'bg-amber-500/25 text-amber-800 dark:text-amber-200'
                : 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-200'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${isMoving ? 'animate-ping bg-sky-400' : isOpen ? 'bg-amber-400' : 'bg-emerald-400'}`}
          />
          {isMoving ? 'En cours' : isOpen ? 'Ouverte' : 'Fermée'}
        </span>
      </div>
    );
  }

  const dim = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  return (
    <svg viewBox="0 0 28 28" className={dim} aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          <rect x="5" y="10" width="18" height="14" rx="1" />
        </clipPath>
      </defs>
      {/* Roof */}
      <path d="M2.5 11 L14 4 L25.5 11" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      {/* Opening */}
      <rect x="5" y="10" width="18" height="14" rx="1" fill="currentColor" fillOpacity="0.16" />
      {/* Sliding slats */}
      <g clipPath={`url(#${clipId})`}>
        <motion.g
          initial={false}
          animate={{ y: isOpen ? -10 : 0 }}
          transition={{ type: 'spring', stiffness: 160, damping: 20 }}
        >
          <rect x="5" y="10" width="18" height="3.2" fill="currentColor" />
          <rect x="5" y="14.2" width="18" height="3.2" fill="currentColor" />
          <rect x="5" y="18.4" width="18" height="3.2" fill="currentColor" />
          <rect x="5" y="22.4" width="18" height="1.8" fill="currentColor" />
        </motion.g>
      </g>
      {/* Side pillars */}
      <path d="M5 10 V24 M23 10 V24" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

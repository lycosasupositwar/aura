import { motion } from 'framer-motion';
import { Car } from 'lucide-react';

interface GarageDoorIconProps {
  isOpen: boolean;
  isMoving?: boolean;
  size?: 'sm' | 'md' | 'banner';
}

/**
 * Clean, distortion-proof sectional garage door visual:
 * - 'sm' / 'md': crisp 24x24 Lucide-matched stroke icon with animated slats.
 * - 'banner': responsive pure CSS + Framer Motion architectural garage bay
 *   with sliding sectional panels, subtle Car silhouette, and status LED bar.
 */
export function GarageDoorIcon({
  isOpen,
  isMoving = false,
  size = 'md',
}: GarageDoorIconProps) {
  if (size === 'banner') {
    return (
      <div
        className={`relative flex h-20 w-full flex-col overflow-hidden rounded-2xl border bg-slate-900 transition-colors dark:bg-slate-950 ${
          isMoving
            ? 'border-sky-400/50'
            : isOpen
              ? 'border-amber-400/50'
              : 'border-emerald-400/35'
        }`}
        aria-hidden="true"
      >
        {/* Recessed interior bay with subtle warm light & Car icon when open */}
        <motion.div
          initial={false}
          animate={{ opacity: isOpen ? 1 : 0.25 }}
          transition={{ duration: 0.45 }}
          className="absolute inset-0 flex items-center justify-center bg-[radial-gradient(circle_at_50%_75%,rgba(251,191,36,0.22),transparent_70%)]"
        >
          <motion.div
            initial={false}
            animate={{ scale: isOpen ? 1 : 0.9, opacity: isOpen ? 0.9 : 0.12 }}
            transition={{ duration: 0.5, ease: 'easeOut' }}
            className="flex items-center gap-2 text-sky-200/90"
          >
            <Car className="h-9 w-9 stroke-[1.5]" />
          </motion.div>
        </motion.div>

        {/* Sliding architectural sectional panels (4 horizontal slats) */}
        <motion.div
          initial={false}
          animate={{ y: isOpen ? '-76%' : '0%' }}
          transition={{ type: 'spring', stiffness: 130, damping: 22 }}
          className="relative z-10 flex h-full w-full flex-col justify-between bg-slate-200/95 p-1 shadow-lg dark:bg-slate-700/95"
        >
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="relative flex h-[22%] w-full items-center justify-center rounded-md border border-slate-300/80 bg-gradient-to-b from-white/75 to-slate-200/90 dark:border-slate-500/40 dark:from-slate-600 dark:to-slate-700"
            >
              {/* Subtle top-slat frosted window panes */}
              {idx === 0 && (
                <div className="flex w-2/3 items-center justify-center gap-2">
                  <span className="h-1.5 flex-1 rounded-sm bg-slate-900/25 dark:bg-slate-950/55" />
                  <span className="h-1.5 flex-1 rounded-sm bg-slate-900/25 dark:bg-slate-950/55" />
                  <span className="h-1.5 flex-1 rounded-sm bg-slate-900/25 dark:bg-slate-950/55" />
                </div>
              )}
              {/* Bottom slat handle */}
              {idx === 3 && (
                <span className="h-1 w-8 rounded-full bg-slate-500/60 dark:bg-slate-300/50" />
              )}
            </div>
          ))}
        </motion.div>

        {/* Thin top header rail with LED status bar */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex h-2 items-center justify-center bg-slate-800/80 dark:bg-slate-900/90">
          <motion.span
            className={`h-1 w-10 rounded-full ${
              isMoving ? 'bg-sky-400' : isOpen ? 'bg-amber-400' : 'bg-emerald-400'
            }`}
            animate={isMoving ? { opacity: [1, 0.25, 1] } : { opacity: 1 }}
            transition={isMoving ? { repeat: Infinity, duration: 0.7 } : undefined}
          />
        </div>

        {/* Crisp corner status pill */}
        <span
          className={`absolute bottom-1.5 right-2 z-20 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-md ${
            isMoving
              ? 'bg-slate-900/70 text-sky-200'
              : isOpen
                ? 'bg-slate-900/70 text-amber-200'
                : 'bg-slate-900/65 text-emerald-300'
          }`}
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isMoving ? 'animate-ping bg-sky-400' : isOpen ? 'bg-amber-400' : 'bg-emerald-400'
            }`}
          />
          {isMoving ? 'En cours' : isOpen ? 'Ouverte' : 'Fermée'}
        </span>
      </div>
    );
  }

  // Exact 24x24 Lucide-matched stroke icon (zero distortion at any size).
  const dim = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  return (
    <svg
      viewBox="0 0 24 24"
      preserveAspectRatio="xMidYMid meet"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`${dim} shrink-0`}
      aria-hidden="true"
    >
      {/* Clean garage frame */}
      <path d="M3 20V8l9-4 9 4v12" />
      <path d="M7 20V11h10v9" />
      {/* Animated sectional slats */}
      <motion.g
        initial={false}
        animate={{ opacity: isOpen ? 0.25 : 1, y: isOpen ? -2.5 : 0 }}
        transition={{ type: 'spring', stiffness: 200, damping: 22 }}
      >
        <path d="M7 14h10" />
        <path d="M7 17h10" />
      </motion.g>
    </svg>
  );
}

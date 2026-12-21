import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Check,
  Home,
  LogOut,
  Moon,
  Plane,
  type LucideIcon,
} from 'lucide-react';
import type { HouseMode } from '../schemas/ha';

interface HouseModesBarProps {
  activeMode: HouseMode;
  onSelectMode: (mode: HouseMode) => Promise<string | null>;
}

const MODES: Array<{
  id: HouseMode;
  label: string;
  icon: LucideIcon;
  activeClass: string;
}> = [
  {
    id: 'home',
    label: 'Maison',
    icon: Home,
    activeClass: 'bg-emerald-500 text-white shadow-sm shadow-emerald-500/30',
  },
  {
    id: 'away',
    label: 'Absent',
    icon: LogOut,
    activeClass: 'bg-amber-500 text-slate-950 shadow-sm shadow-amber-500/30',
  },
  {
    id: 'night',
    label: 'Nuit',
    icon: Moon,
    activeClass: 'bg-indigo-600 text-white shadow-sm shadow-indigo-500/30',
  },
  {
    id: 'vacation',
    label: 'Vacances',
    icon: Plane,
    activeClass: 'bg-sky-600 text-white shadow-sm shadow-sky-500/30',
  },
];

export function HouseModesBar({ activeMode, onSelectMode }: HouseModesBarProps) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleClick = async (mode: HouseMode) => {
    if (busy) return;
    setBusy(true);
    try {
      const msg = await onSelectMode(mode);
      if (msg) {
        setFeedback(msg);
        window.setTimeout(() => {
          setFeedback((cur) => (cur === msg ? null : cur));
        }, 3500);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-2">
      <div
        role="group"
        aria-label="Modes de la maison"
        className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5"
      >
        {MODES.map((m) => {
          const Icon = m.icon;
          const isSelected = activeMode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              disabled={busy}
              onClick={() => void handleClick(m.id)}
              aria-pressed={isSelected}
              className={`relative inline-flex shrink-0 items-center gap-2 rounded-2xl px-4 py-2 text-xs font-semibold transition active:scale-95 disabled:opacity-70 ${
                isSelected
                  ? 'text-white'
                  : 'glass-pill text-slate-700 hover:bg-white/90 dark:text-slate-200 dark:hover:bg-slate-800/80'
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="active-house-mode"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className={`absolute inset-0 rounded-2xl ${m.activeClass}`}
                  aria-hidden="true"
                />
              )}
              <span
                className={`relative flex items-center gap-1.5 ${
                  isSelected && m.id === 'away' ? 'text-slate-950' : ''
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span className="whitespace-nowrap">{m.label}</span>
              </span>
            </button>
          );
        })}

        {feedback && (
          <motion.span
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-500/15 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
          >
            <Check className="h-3 w-3" />
            {feedback}
          </motion.span>
        )}
      </div>
    </div>
  );
}

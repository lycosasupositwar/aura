import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Delete,
  Home,
  Moon,
  Shield,
  ShieldAlert,
  ShieldCheck,
  ShieldOff,
  X,
} from 'lucide-react';
import type { HAEntity } from '../schemas/ha';

interface AlarmControlModalProps {
  entity: HAEntity | null;
  onClose: () => void;
  onCallService: (
    domain: string,
    service: string,
    entityId: string,
    data?: Record<string, unknown>,
  ) => Promise<void>;
}

const ALARM_STATUS_LABELS: Record<string, { label: string; colorClass: string }> = {
  disarmed: {
    label: 'Désarmée',
    colorClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  },
  armed_home: {
    label: 'Armée · Maison',
    colorClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  armed_night: {
    label: 'Armée · Nuit',
    colorClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
  },
  armed_away: {
    label: 'Armée · Absent',
    colorClass: 'bg-amber-600/20 text-amber-800 dark:text-amber-200',
  },
  arming: {
    label: 'Armement…',
    colorClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  },
  pending: {
    label: 'Délai d’entrée…',
    colorClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
  },
  triggered: {
    label: 'ALARME DÉCLENCHÉE',
    colorClass: 'bg-rose-500/25 text-rose-700 dark:text-rose-200',
  },
};

const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'DEL'] as const;

export function AlarmControlModal({
  entity,
  onClose,
  onCallService,
}: AlarmControlModalProps) {
  const [pin, setPin] = useState('');

  useEffect(() => {
    if (!entity) setPin('');
  }, [entity]);

  const statusMeta = entity
    ? ALARM_STATUS_LABELS[entity.state] ?? {
        label: entity.state,
        colorClass: 'bg-slate-500/15 text-slate-700 dark:text-slate-300',
      }
    : ALARM_STATUS_LABELS.disarmed!;

  const requiresKeypad = Boolean(entity?.attributes.code_format);
  const isArmed =
    entity !== null &&
    entity.state !== 'disarmed' &&
    entity.state !== 'unknown' &&
    entity.state !== 'unavailable';

  const triggerAction = async (service: string) => {
    if (!entity) return;
    const payload = pin.length > 0 ? { code: pin } : undefined;
    // Clear PIN immediately from memory after sending (never stored or logged).
    setPin('');
    await onCallService('alarm_control_panel', service, entity.entity_id, payload);
  };

  const handleKey = (key: (typeof KEYPAD)[number]) => {
    if (key === 'C') {
      setPin('');
      return;
    }
    if (key === 'DEL') {
      setPin((prev) => prev.slice(0, -1));
      return;
    }
    setPin((prev) => (prev.length < 12 ? `${prev}${key}` : prev));
  };

  return (
    <AnimatePresence>
      {entity && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center p-4 sm:items-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
            onClick={() => {
              setPin('');
              onClose();
            }}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="glass-modal relative z-10 w-full max-w-sm p-6"
          >
            <div className="mb-5 flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-11 w-11 items-center justify-center rounded-2xl ${statusMeta.colorClass}`}
                >
                  {entity.state === 'triggered' ? (
                    <ShieldAlert className="h-5 w-5" />
                  ) : isArmed ? (
                    <ShieldCheck className="h-5 w-5" />
                  ) : (
                    <Shield className="h-5 w-5" />
                  )}
                </span>
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    {entity.friendly_name}
                  </h2>
                  <span
                    className={`mt-0.5 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusMeta.colorClass}`}
                  >
                    {statusMeta.label}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setPin('');
                  onClose();
                }}
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {requiresKeypad && (
              <div className="mb-5 space-y-3">
                <div className="flex h-12 items-center justify-center rounded-2xl border border-white/60 bg-white/60 text-xl tracking-[0.5em] text-slate-900 dark:border-white/10 dark:bg-slate-800/60 dark:text-white">
                  {pin.length > 0 ? '•'.repeat(pin.length) : <span className="text-xs tracking-normal text-slate-400">Code PIN (si requis)</span>}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {KEYPAD.map((key) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleKey(key)}
                      className="flex h-12 items-center justify-center rounded-2xl border border-white/50 bg-white/60 text-sm font-semibold text-slate-900 transition hover:bg-white active:scale-95 dark:border-white/10 dark:bg-slate-800/60 dark:text-white dark:hover:bg-slate-700"
                    >
                      {key === 'DEL' ? <Delete className="h-4 w-4" /> : key}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => void triggerAction('alarm_arm_home')}
                className="flex items-center justify-center gap-2 rounded-2xl bg-amber-500/15 px-3 py-3 text-xs font-semibold text-amber-800 transition hover:bg-amber-500/25 active:scale-95 dark:text-amber-200"
              >
                <Home className="h-4 w-4" />
                Maison
              </button>
              <button
                type="button"
                onClick={() => void triggerAction('alarm_arm_night')}
                className="flex items-center justify-center gap-2 rounded-2xl bg-indigo-500/15 px-3 py-3 text-xs font-semibold text-indigo-800 transition hover:bg-indigo-500/25 active:scale-95 dark:text-indigo-200"
              >
                <Moon className="h-4 w-4" />
                Nuit
              </button>
              <button
                type="button"
                onClick={() => void triggerAction('alarm_arm_away')}
                className="flex items-center justify-center gap-2 rounded-2xl bg-amber-600/90 px-3 py-3 text-xs font-semibold text-white transition hover:bg-amber-600 active:scale-95"
              >
                <ShieldCheck className="h-4 w-4" />
                Absent
              </button>
              <button
                type="button"
                onClick={() => void triggerAction('alarm_disarm')}
                className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600/90 px-3 py-3 text-xs font-semibold text-white transition hover:bg-emerald-600 active:scale-95"
              >
                <ShieldOff className="h-4 w-4" />
                Désarmer
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

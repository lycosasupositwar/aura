import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Lock, X } from 'lucide-react';

interface GuestUnlockModalProps {
  open: boolean;
  onUnlock: (pin: string) => Promise<boolean>;
  onClose: () => void;
}

const KEYPAD = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];

export function GuestUnlockModal({ open, onUnlock, onClose }: GuestUnlockModalProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);

  const handleDigit = (d: string) => {
    if (pin.length >= 8) return;
    setError(null);
    setPin((p) => p + d);
  };

  const handleSubmit = async () => {
    if (pin.length < 4) {
      setError('Entrez votre code (4 à 8 chiffres).');
      return;
    }
    setChecking(true);
    try {
      const ok = await onUnlock(pin);
      if (ok) {
        setPin('');
        setError(null);
        onClose();
      } else {
        setError('Code incorrect.');
        setPin('');
      }
    } finally {
      setChecking(false);
    }
  };

  const handleCancel = () => {
    setPin('');
    setError(null);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleCancel}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label="Quitter le mode Invité"
            className="glass-card w-full max-w-xs space-y-4 p-6 text-center"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-slate-900 dark:text-white">
                <Lock className="h-4 w-4 text-indigo-500" />
                <h2 className="text-base font-semibold">Quitter le mode Invité</h2>
              </div>
              <button
                type="button"
                onClick={handleCancel}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900/5 text-slate-500 dark:bg-white/10"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex h-12 items-center justify-center rounded-2xl bg-slate-900/5 text-2xl font-bold tracking-[0.4em] text-slate-900 dark:bg-white/10 dark:text-white">
              {'•'.repeat(pin.length)}
            </div>

            {error && (
              <p className="text-xs font-semibold text-rose-600 dark:text-rose-300">
                {error}
              </p>
            )}

            <div className="grid grid-cols-3 gap-2">
              {KEYPAD.slice(0, 9).map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => handleDigit(d)}
                  className="h-12 rounded-2xl bg-white/80 text-lg font-semibold text-slate-900 shadow-sm transition hover:bg-white active:scale-95 dark:bg-slate-800/80 dark:text-white"
                >
                  {d}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPin((p) => p.slice(0, -1))}
                className="h-12 rounded-2xl bg-slate-900/5 text-xs font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300"
              >
                Effacer
              </button>
              <button
                type="button"
                onClick={() => handleDigit('0')}
                className="h-12 rounded-2xl bg-white/80 text-lg font-semibold text-slate-900 shadow-sm transition hover:bg-white active:scale-95 dark:bg-slate-800/80 dark:text-white"
              >
                0
              </button>
              <button
                type="button"
                disabled={checking}
                onClick={() => void handleSubmit()}
                className="h-12 rounded-2xl bg-indigo-600 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 active:scale-95 disabled:opacity-50"
              >
                OK
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CloudSun, Sun, UtilityPole } from 'lucide-react';
import type { HAEntity } from '../schemas/ha';
import type { AnomalyAlert } from '../utils/anomalies';
import { formatWatts, type EnergySummary } from '../utils/energy';
import { clampNumber } from '../utils/security';

interface AmbientScreensaverProps {
  open: boolean;
  weatherEntity?: HAEntity;
  energySummary: EnergySummary | null;
  topAlert?: AnomalyAlert;
  onWake: () => void;
}

export function AmbientScreensaver({
  open,
  weatherEntity,
  energySummary,
  topAlert,
  onWake,
}: AmbientScreensaverProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    if (!open) return;
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 10_000);
    const onKey = () => onWake();
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onWake]);

  const timeLabel = new Intl.DateTimeFormat('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(now);

  const dateLabel = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now);

  const weatherTemp = weatherEntity
    ? clampNumber(weatherEntity.attributes.temperature, -40, 60, 19)
    : null;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45 }}
          onClick={onWake}
          role="dialog"
          aria-modal="true"
          aria-label="Mode veille tablette murale"
          className="fixed inset-0 z-[70] flex cursor-pointer flex-col items-center justify-center overflow-hidden bg-slate-950 px-6 text-center text-white"
        >
          {/* Soft OLED-friendly Aurora glow */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-24 top-1/4 h-96 w-96 rounded-full bg-emerald-500/15 blur-[120px]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 bottom-1/4 h-96 w-96 rounded-full bg-indigo-500/20 blur-[120px]"
          />

          <div className="relative space-y-4">
            <p className="text-sm font-medium uppercase tracking-[0.28em] text-slate-400">
              {dateLabel}
            </p>
            <p className="text-7xl font-light tracking-tight tabular-nums text-white sm:text-9xl">
              {timeLabel}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              {weatherTemp !== null && (
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium text-slate-200 backdrop-blur">
                  <CloudSun className="h-4 w-4 text-amber-400" />
                  <span className="tabular-nums">{weatherTemp.toFixed(1)}°C</span>
                </span>
              )}

              {energySummary && energySummary.solarW !== null && energySummary.solarW > 5 && (
                <span className="inline-flex items-center gap-2 rounded-full border border-amber-400/25 bg-amber-500/10 px-4 py-2 text-sm font-medium text-amber-200 backdrop-blur">
                  <Sun className="h-4 w-4 text-amber-400" />
                  <span className="tabular-nums">{formatWatts(energySummary.solarW)}</span>
                </span>
              )}

              {energySummary && energySummary.gridImportW !== null && (
                <span className="inline-flex items-center gap-2 rounded-full border border-sky-400/20 bg-sky-500/10 px-4 py-2 text-sm font-medium text-sky-200 backdrop-blur">
                  <UtilityPole className="h-4 w-4 text-sky-400" />
                  <span className="tabular-nums">{formatWatts(energySummary.gridImportW)}</span>
                </span>
              )}
            </div>

            {topAlert && (
              <div className="mx-auto mt-4 inline-flex max-w-md items-center gap-2 rounded-2xl border border-amber-400/40 bg-amber-500/15 px-4 py-2.5 text-sm font-medium text-amber-100">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                <span className="truncate">{topAlert.title}</span>
              </div>
            )}

            <p className="pt-8 text-xs font-medium tracking-widest text-slate-500 uppercase">
              Touchez l’écran pour réveiller Aura
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

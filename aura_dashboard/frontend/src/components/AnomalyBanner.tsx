import { AlertTriangle, Flame, X } from 'lucide-react';
import type { AnomalyAlert } from '../utils/anomalies';

interface AnomalyBannerProps {
  alerts: AnomalyAlert[];
  onFix: (alert: AnomalyAlert) => Promise<void>;
  onDismiss: (id: string) => void;
}

export function AnomalyBanner({ alerts, onFix, onDismiss }: AnomalyBannerProps) {
  if (alerts.length === 0) return null;

  return (
    <section className="space-y-2" aria-label="Alertes proactives">
      {alerts.map((alert) => {
        const isCritical = alert.severity === 'critical';
        return (
          <div
            key={alert.id}
            role="status"
            className={`glass-card flex flex-col justify-between gap-3 px-4 py-3 sm:flex-row sm:items-center ${
              isCritical
                ? 'border-rose-400/70 bg-rose-500/10 dark:border-rose-400/40 dark:bg-rose-500/15'
                : 'border-amber-400/60 bg-amber-500/10 dark:border-amber-400/35 dark:bg-amber-500/15'
            }`}
          >
            <div className="flex min-w-0 items-start gap-3">
              <span
                className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                  isCritical
                    ? 'bg-rose-500 text-white'
                    : 'bg-amber-400 text-slate-950'
                }`}
              >
                {isCritical ? (
                  <Flame className="h-4 w-4" />
                ) : (
                  <AlertTriangle className="h-4 w-4" />
                )}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {alert.title}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {alert.detail}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {alert.actionLabel && alert.targetEntities && alert.targetEntities.length > 0 && (
                <button
                  type="button"
                  onClick={() => void onFix(alert)}
                  className={`rounded-xl px-3.5 py-2 text-xs font-semibold shadow-sm transition active:scale-95 ${
                    isCritical
                      ? 'bg-rose-600 text-white hover:bg-rose-700'
                      : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900'
                  }`}
                >
                  {alert.actionLabel}
                </button>
              )}
              <button
                type="button"
                onClick={() => onDismiss(alert.id)}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900/5 text-slate-500 transition hover:bg-slate-900/15 dark:bg-white/10 dark:text-slate-300"
                aria-label={`Fermer l'alerte ${alert.title}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </section>
  );
}

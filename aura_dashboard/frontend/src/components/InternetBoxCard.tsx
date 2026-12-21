import { motion } from 'framer-motion';
import { ArrowDown, ArrowUp, Router, Wifi, WifiOff } from 'lucide-react';
import {
  formatTemperature,
  type InternetBoxSummary,
  type ISPBrand,
} from '../utils/security';

interface InternetBoxCardProps {
  box: InternetBoxSummary;
  onCallService: (
    domain: string,
    service: string,
    entityId: string,
    data?: Record<string, unknown>,
  ) => Promise<void>;
}

const BRAND_THEME: Record<
  ISPBrand,
  { badge: string; glow: string; badgeClass: string; iconBg: string }
> = {
  freebox: {
    badge: 'Free',
    glow: 'bg-rose-500',
    badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
    iconBg: 'bg-rose-600 text-white shadow-rose-500/25',
  },
  orange: {
    badge: 'Orange',
    glow: 'bg-orange-500',
    badgeClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-300',
    iconBg: 'bg-orange-500 text-white shadow-orange-500/25',
  },
  sosh: {
    badge: 'Sosh',
    glow: 'bg-pink-500',
    badgeClass: 'bg-pink-500/15 text-pink-700 dark:text-pink-300',
    iconBg: 'bg-pink-500 text-white shadow-pink-500/25',
  },
  bouygues: {
    badge: 'Bbox',
    glow: 'bg-cyan-500',
    badgeClass: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300',
    iconBg: 'bg-cyan-600 text-white shadow-cyan-500/25',
  },
  sfr: {
    badge: 'SFR',
    glow: 'bg-red-500',
    badgeClass: 'bg-red-500/15 text-red-700 dark:text-red-300',
    iconBg: 'bg-red-600 text-white shadow-red-500/25',
  },
  starlink: {
    badge: 'Starlink',
    glow: 'bg-sky-500',
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    iconBg: 'bg-slate-900 text-white dark:bg-white dark:text-slate-900',
  },
  router: {
    badge: 'Réseau',
    glow: 'bg-indigo-500',
    badgeClass: 'bg-indigo-500/15 text-indigo-700 dark:text-indigo-300',
    iconBg: 'bg-indigo-600 text-white shadow-indigo-500/25',
  },
};

export function InternetBoxCard({ box, onCallService }: InternetBoxCardProps) {
  const theme = BRAND_THEME[box.brand];
  const isOnline = box.online !== false;

  return (
    <motion.article
      layout
      whileHover={{ y: -2 }}
      className="glass-card flex min-h-[132px] flex-col justify-between gap-3 p-4"
    >
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-20 blur-3xl ${theme.glow}`}
      />

      <div className="relative flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl shadow-sm ${
              isOnline
                ? theme.iconBg
                : 'bg-slate-300 text-slate-600 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            <Router className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {box.name}
            </p>
            <p className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
              <span
                className={`h-2 w-2 rounded-full ${
                  isOnline ? 'bg-emerald-400' : 'bg-rose-500'
                }`}
              />
              <span>{box.online === null ? 'Détectée' : isOnline ? 'En ligne' : 'Hors ligne'}</span>
              {box.pingSensor && (
                <span className="tabular-nums">
                  · {formatTemperature(box.pingSensor.state)} {box.pingSensor.unit}
                </span>
              )}
            </p>
          </div>
        </div>

        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${theme.badgeClass}`}
        >
          {theme.badge}
        </span>
      </div>

      {/* Speeds & 1-tap Wi-Fi toggle */}
      <div className="relative flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5 text-xs font-semibold tabular-nums text-slate-700 dark:text-slate-200">
          {box.downloadSensor && (
            <span className="inline-flex items-center gap-0.5">
              <ArrowDown className="h-3.5 w-3.5 text-emerald-500" />
              {formatTemperature(box.downloadSensor.state)}
              <span className="ml-0.5 text-[10px] font-normal text-slate-500">
                {box.downloadSensor.unit}
              </span>
            </span>
          )}
          {box.uploadSensor && (
            <span className="inline-flex items-center gap-0.5">
              <ArrowUp className="h-3.5 w-3.5 text-sky-500" />
              {formatTemperature(box.uploadSensor.state)}
              <span className="ml-0.5 text-[10px] font-normal text-slate-500">
                {box.uploadSensor.unit}
              </span>
            </span>
          )}
        </div>

        {box.wifiSwitchEntityId && (
          <button
            type="button"
            onClick={() =>
              void onCallService('switch', 'toggle', box.wifiSwitchEntityId!)
            }
            className={`inline-flex h-8 shrink-0 items-center gap-1 rounded-xl px-2.5 text-[11px] font-semibold transition active:scale-95 ${
              box.wifiOn
                ? 'bg-emerald-500/15 text-emerald-700 hover:bg-emerald-500/25 dark:text-emerald-300'
                : 'bg-rose-500/15 text-rose-700 hover:bg-rose-500/25 dark:text-rose-300'
            }`}
            aria-label={`Basculer le Wi-Fi de ${box.name}`}
          >
            {box.wifiOn ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            <span>{box.wifiOn ? 'Wi-Fi' : 'Coupé'}</span>
          </button>
        )}
      </div>
    </motion.article>
  );
}

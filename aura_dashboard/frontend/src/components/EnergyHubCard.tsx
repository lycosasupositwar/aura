import { motion } from 'framer-motion';
import {
  ArrowDownLeft,
  ArrowUpRight,
  BatteryCharging,
  BatteryFull,
  Home,
  Sparkles,
  Sun,
  UtilityPole,
  Zap,
} from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import {
  computeEnergyCoachAdvice,
  formatKwh,
  formatWatts,
  type EnergySummary,
} from '../utils/energy';
import type { SmartApplianceSummary } from '../utils/appliances';

interface EnergyHubCardProps {
  summary: EnergySummary;
  primaryAppliance?: SmartApplianceSummary;
  onOpenApplianceOptions?: (appliance: SmartApplianceSummary) => void;
}

const TARIFF_STYLES: Record<EnergySummary['tariffTone'], string> = {
  blue: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
  white: 'bg-slate-500/15 text-slate-700 dark:text-slate-200',
  red: 'bg-rose-500/20 text-rose-700 dark:text-rose-200',
  hc: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
  hp: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
  neutral: 'bg-slate-500/15 text-slate-700 dark:text-slate-300',
};

export function EnergyHubCard({
  summary,
  primaryAppliance,
  onOpenApplianceOptions,
}: EnergyHubCardProps) {
  const {
    isLinky,
    hasSolar,
    hasBattery,
    hasGrid,
    gridImportW,
    gridExportW,
    solarW,
    homeW,
    batterySocPct,
    batteryChargeW,
    batteryDischargeW,
    solarDailyKwh,
    gridDailyKwh,
    autonomyPct,
    tariffLabel,
    tariffTone,
    powerSparkline,
  } = summary;

  const isCharging = (batteryChargeW ?? 0) > 5;
  const isDischarging = (batteryDischargeW ?? 0) > 5;
  const isExporting = (gridExportW ?? 0) > 5;
  const isImporting = (gridImportW ?? 0) > 5;
  const isProducing = (solarW ?? 0) > 5;

  const title = hasSolar
    ? hasBattery
      ? 'Solaire, Batterie & Réseau'
      : 'Énergie & Solaire'
    : isLinky
      ? 'Linky & Énergie'
      : 'Énergie Maison';

  const sparkData = powerSparkline.map((v, i) => ({ i, v }));
  const coach = computeEnergyCoachAdvice(summary);

  return (
    <motion.article
      layout
      whileHover={{ y: -2 }}
      className="glass-card col-span-2 flex flex-col justify-between gap-4 p-5"
    >
      {/* Ambient glow reflecting active solar or grid state */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full opacity-25 blur-3xl ${
          isProducing ? 'bg-amber-400' : isExporting ? 'bg-emerald-400' : 'bg-sky-400'
        }`}
      />

      {/* Header */}
      <div className="relative flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
            <Zap className="h-5 w-5" />
          </span>
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {isLinky ? 'Compteur Linky détecté' : 'Flux énergétique en direct'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {tariffLabel && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${TARIFF_STYLES[tariffTone]}`}
            >
              {tariffLabel}
            </span>
          )}
          {autonomyPct !== null && (
            <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
              {autonomyPct}% autonome
            </span>
          )}
        </div>
      </div>

      {/* Live Energy Nodes Grid */}
      <div className="relative grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {/* Solar PV */}
        {hasSolar && (
          <div className="rounded-2xl border border-amber-300/40 bg-amber-500/10 p-3 dark:border-amber-400/20">
            <div className="mb-1.5 flex items-center justify-between">
              <Sun
                className={`h-4 w-4 text-amber-500 ${isProducing ? 'animate-spin' : ''}`}
                style={isProducing ? { animationDuration: '14s' } : undefined}
              />
              {solarDailyKwh !== null && (
                <span className="text-[10px] font-medium tabular-nums text-amber-800/80 dark:text-amber-200/80">
                  {formatKwh(solarDailyKwh)}
                </span>
              )}
            </div>
            <p className="text-[11px] font-medium text-amber-900/75 dark:text-amber-200/75">
              Solaire
            </p>
            <p className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
              {formatWatts(solarW)}
            </p>
          </div>
        )}

        {/* Home Battery Storage */}
        {hasBattery && (
          <div className="rounded-2xl border border-emerald-300/40 bg-emerald-500/10 p-3 dark:border-emerald-400/20">
            <div className="mb-1.5 flex items-center justify-between">
              {isCharging ? (
                <BatteryCharging className="h-4 w-4 text-emerald-500" />
              ) : (
                <BatteryFull className="h-4 w-4 text-emerald-500" />
              )}
              {batterySocPct !== null && (
                <span className="text-[11px] font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                  {batterySocPct}%
                </span>
              )}
            </div>
            <p className="text-[11px] font-medium text-emerald-900/75 dark:text-emerald-200/75">
              {isCharging ? 'Charge' : isDischarging ? 'Décharge' : 'Batterie'}
            </p>
            <p className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
              {isCharging
                ? `+${formatWatts(batteryChargeW)}`
                : isDischarging
                  ? `−${formatWatts(batteryDischargeW)}`
                  : batterySocPct !== null
                    ? `${batterySocPct}%`
                    : 'Veille'}
            </p>
            {batterySocPct !== null && (
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-emerald-900/10 dark:bg-white/10">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${
                    batterySocPct < 20
                      ? 'bg-rose-500'
                      : batterySocPct < 50
                        ? 'bg-amber-400'
                        : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, batterySocPct))}%` }}
                />
              </div>
            )}
          </div>
        )}

        {/* Linky / Grid */}
        {hasGrid && (
          <div className="rounded-2xl border border-sky-300/40 bg-sky-500/10 p-3 dark:border-sky-400/20">
            <div className="mb-1.5 flex items-center justify-between">
              <UtilityPole className="h-4 w-4 text-sky-500" />
              {isExporting ? (
                <ArrowUpRight className="h-4 w-4 text-emerald-500" />
              ) : isImporting ? (
                <ArrowDownLeft className="h-4 w-4 text-sky-500" />
              ) : null}
            </div>
            <p className="text-[11px] font-medium text-sky-900/75 dark:text-sky-200/75">
              {isExporting ? 'Injection' : isLinky ? 'Linky' : 'Réseau'}
            </p>
            <p className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
              {isExporting
                ? formatWatts(gridExportW)
                : formatWatts(gridImportW)}
            </p>
            {gridDailyKwh !== null && (
              <p className="text-[10px] font-medium tabular-nums text-slate-500 dark:text-slate-400">
                {formatKwh(gridDailyKwh)} / jour
              </p>
            )}
          </div>
        )}

        {/* Home Load */}
        <div className="rounded-2xl border border-white/60 bg-white/60 p-3 dark:border-white/10 dark:bg-slate-800/60">
          <div className="mb-1.5 flex items-center justify-between">
            <Home className="h-4 w-4 text-indigo-500" />
          </div>
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">Maison</p>
          <p className="text-base font-bold tabular-nums text-slate-900 dark:text-white">
            {formatWatts(homeW)}
          </p>
        </div>
      </div>

      {/* Coach Énergie (Linky / Tempo / Surplus solaire <-> Électroménager) */}
      {coach && (
        <div
          className={`relative flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 text-xs ${
            coach.tone === 'critical'
              ? 'border-rose-400/50 bg-rose-500/12 text-rose-800 dark:text-rose-200'
              : coach.tone === 'good'
                ? 'border-emerald-400/50 bg-emerald-500/12 text-emerald-800 dark:text-emerald-200'
                : 'border-amber-400/50 bg-amber-500/12 text-amber-800 dark:text-amber-200'
          }`}
        >
          <div className="flex min-w-0 items-start gap-2">
            <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <div className="min-w-0">
              <p className="font-semibold leading-snug">{coach.headline}</p>
              <p className="text-[11px] opacity-85">{coach.detail}</p>
            </div>
          </div>
          {coach.ctaLabel && primaryAppliance && onOpenApplianceOptions && (
            <button
              type="button"
              onClick={() => onOpenApplianceOptions(primaryAppliance)}
              className="shrink-0 rounded-xl bg-white/85 px-2.5 py-1.5 text-[11px] font-semibold text-slate-900 shadow-sm transition hover:bg-white active:scale-95 dark:bg-slate-900/80 dark:text-white"
            >
              {coach.ctaLabel}
            </button>
          )}
        </div>
      )}

      {/* Sparkline footer */}
      {sparkData.length > 1 && (
        <div className="relative h-12 w-full" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={sparkData} margin={{ top: 2, right: 2, bottom: 0, left: 2 }}>
              <defs>
                <linearGradient id="energyHubGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="#f59e0b" stopOpacity={0} />
                </linearGradient>
              </defs>
              <Area
                type="monotone"
                dataKey="v"
                stroke="#f59e0b"
                strokeWidth={2}
                fill="url(#energyHubGrad)"
                dot={false}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </motion.article>
  );
}

import { motion } from 'framer-motion';
import {
  Clock,
  Coffee,
  DoorOpen,
  Flame,
  Power,
  SlidersHorizontal,
  Snowflake,
  Thermometer,
  Utensils,
  WashingMachine,
  Wind,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { ApplianceKind, SmartApplianceSummary } from '../utils/appliances';
import { formatTemperature } from '../utils/security';

interface ApplianceCardProps {
  appliance: SmartApplianceSummary;
  onCallService: (
    domain: string,
    service: string,
    entityId: string,
    data?: Record<string, unknown>,
  ) => Promise<void>;
  onOpenOptions?: (appliance: SmartApplianceSummary) => void;
}

const KIND_ICON: Record<ApplianceKind, LucideIcon> = {
  washer: WashingMachine,
  dryer: Wind,
  dishwasher: Utensils,
  oven: Flame,
  fridge: Snowflake,
  coffee: Coffee,
  generic: WashingMachine,
};

export function ApplianceCard({
  appliance,
  onCallService,
  onOpenOptions,
}: ApplianceCardProps) {
  const Icon = KIND_ICON[appliance.kind];
  const isRunning = appliance.running;
  const optionCount = appliance.optionEntities.length;
  const showOptionsBtn = optionCount > 0 && onOpenOptions !== undefined;

  const handleControl = () => {
    const ctrl = appliance.controlEntity;
    if (!ctrl) return;
    if (ctrl.domain === 'button') {
      void onCallService('button', 'press', ctrl.entityId);
    } else {
      void onCallService(ctrl.domain, 'toggle', ctrl.entityId);
    }
  };

  return (
    <motion.article
      layout
      whileHover={{ y: -2 }}
      className={`glass-card flex min-h-[138px] flex-col justify-between gap-3 p-4 ${
        isRunning ? 'aura-cycle-pulse border-cyan-400/50 dark:border-cyan-400/35' : ''
      }`}
    >
      {/* Subtle ambient glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full blur-3xl transition-opacity ${
          isRunning ? 'bg-cyan-400 opacity-30' : 'bg-indigo-400 opacity-12'
        }`}
      />

      {/* Top row: Icon + Name + Brand pill */}
      <div className="relative flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl transition ${
              isRunning
                ? 'bg-cyan-500 text-white shadow-sm shadow-cyan-500/30'
                : 'bg-slate-200/80 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {appliance.name}
            </p>
            <p
              className={`truncate text-xs font-medium ${
                isRunning
                  ? 'text-cyan-700 dark:text-cyan-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {appliance.stateLabel}
            </p>
          </div>
        </div>

        <span className="shrink-0 rounded-full bg-indigo-500/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
          {appliance.brand}
        </span>
      </div>

      {/* Live metrics badges (Remaining time, Power, Temp, Door) */}
      {(appliance.remainingTime ||
        appliance.powerSensor ||
        appliance.tempSensor ||
        appliance.doorOpen) && (
        <div className="relative flex flex-wrap items-center gap-1.5">
          {appliance.remainingTime && (
            <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-cyan-800 dark:text-cyan-200">
              <Clock className="h-3 w-3" />
              {appliance.remainingTime}
            </span>
          )}
          {appliance.powerSensor && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-amber-800 dark:text-amber-200">
              <Zap className="h-3 w-3" />
              {appliance.powerSensor.state} {appliance.powerSensor.unit}
            </span>
          )}
          {appliance.tempSensor && (
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/10 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-orange-800 dark:text-orange-200">
              <Thermometer className="h-3 w-3" />
              {formatTemperature(appliance.tempSensor.state)}
              {appliance.tempSensor.unit}
            </span>
          )}
          {appliance.doorOpen && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:text-amber-200">
              <DoorOpen className="h-3 w-3" />
              Porte ouverte
            </span>
          )}
        </div>
      )}

      {/* Program selector, Options drawer button & Power/Start action */}
      {(appliance.programSelect || appliance.controlEntity || showOptionsBtn) && (
        <div className="relative flex flex-wrap items-center gap-2">
          {appliance.programSelect && (
            <select
              value={appliance.programSelect.current}
              onChange={(e) =>
                void onCallService(
                  appliance.programSelect!.domain,
                  'select_option',
                  appliance.programSelect!.entityId,
                  { option: e.target.value },
                )
              }
              className="min-w-0 flex-1 rounded-xl border border-white/60 bg-white/75 px-2.5 py-1.5 text-[11px] font-medium text-slate-800 focus:outline-none dark:border-white/10 dark:bg-slate-800/80 dark:text-slate-100"
              aria-label={`Programme ${appliance.name}`}
            >
              {appliance.programSelect.options.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          )}
          {showOptionsBtn && (
            <button
              type="button"
              onClick={() => onOpenOptions?.(appliance)}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900/5 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 transition hover:bg-indigo-500/15 hover:text-indigo-700 active:scale-95 dark:bg-white/10 dark:text-slate-200 dark:hover:bg-indigo-400/20 dark:hover:text-indigo-200"
              aria-label={`Options ${appliance.name}`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Options ({optionCount})</span>
            </button>
          )}
          {appliance.controlEntity && (
            <button
              type="button"
              onClick={handleControl}
              className={`ml-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition active:scale-90 ${
                isRunning
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-slate-900/10 text-slate-700 hover:bg-cyan-500 hover:text-white dark:bg-white/10 dark:text-slate-200'
              }`}
              aria-label={`Contrôler ${appliance.name}`}
            >
              <Power className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </motion.article>
  );
}

import { AnimatePresence, motion } from 'framer-motion';
import {
  Coffee,
  Flame,
  Minus,
  Play,
  Plus,
  Snowflake,
  Utensils,
  WashingMachine,
  Wind,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { ApplianceKind, SmartApplianceSummary } from '../utils/appliances';
import { cleanDisplayName } from '../utils/security';

interface ApplianceOptionsModalProps {
  appliance: SmartApplianceSummary | null;
  onClose: () => void;
  onCallService: (
    domain: string,
    service: string,
    entityId: string,
    data?: Record<string, unknown>,
  ) => Promise<void>;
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

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function cleanOptionLabel(rawName: string, applianceName: string, brand: string): string {
  let label = rawName.trim();
  const prefixes = [
    brand,
    applianceName,
    'Lave-linge',
    'Lave linge',
    'Sèche-linge',
    'Seche linge',
    'Lave-vaisselle',
    'Lave vaisselle',
    'Washing machine',
    'Washer',
    'Dryer',
    'Dishwasher',
  ];
  for (const p of prefixes) {
    if (!p || p === 'Connecté') continue;
    const re = new RegExp(`^\\s*${escapeRegExp(p)}[\\s_\\-:·]*`, 'i');
    label = label.replace(re, '');
    label = label.replace(new RegExp(`\\b${escapeRegExp(p)}\\b`, 'ig'), '');
  }
  label = label.replace(/^[\s_\-:·]+|[\s_\-:·]+$/g, '').replace(/\s+/g, ' ').trim();
  if (!label) return cleanDisplayName(rawName);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

function numericAttr(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const parsed = Number(value.replace(',', '.'));
    if (Number.isFinite(parsed)) return parsed;
  }
  return fallback;
}

export function ApplianceOptionsModal({
  appliance,
  onClose,
  onCallService,
}: ApplianceOptionsModalProps) {
  const Icon = appliance ? KIND_ICON[appliance.kind] : WashingMachine;

  return (
    <AnimatePresence>
      {appliance && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={`Options ${appliance.name}`}
            className="glass-card flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl p-5 sm:rounded-3xl sm:p-6"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-slate-200/60 pb-4 dark:border-white/10">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${
                    appliance.running
                      ? 'bg-cyan-500 text-white shadow-sm shadow-cyan-500/30'
                      : 'bg-slate-200/80 text-slate-700 dark:bg-slate-800 dark:text-slate-200'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-lg font-semibold text-slate-900 dark:text-white">
                      {appliance.name}
                    </h2>
                    <span className="shrink-0 rounded-full bg-indigo-500/12 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                      {appliance.brand}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {appliance.stateLabel}
                    {appliance.remainingTime ? ` · ${appliance.remainingTime}` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900/5 text-slate-600 transition hover:bg-slate-900/10 dark:bg-white/10 dark:text-slate-300"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Scrollable options body */}
            <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
              {appliance.programSelect && (
                <div className="rounded-2xl border border-white/60 bg-white/65 p-3.5 dark:border-white/10 dark:bg-slate-800/55">
                  <label
                    htmlFor={`prog-${appliance.key}`}
                    className="mb-1.5 block text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    Programme principal
                  </label>
                  <select
                    id={`prog-${appliance.key}`}
                    value={appliance.programSelect.current}
                    onChange={(e) =>
                      void onCallService(
                        appliance.programSelect!.domain,
                        'select_option',
                        appliance.programSelect!.entityId,
                        { option: e.target.value },
                      )
                    }
                    className="w-full rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2.5 text-sm font-medium text-slate-900 focus:outline-none dark:border-white/10 dark:bg-slate-900/80 dark:text-white"
                  >
                    {appliance.programSelect.options.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {appliance.optionEntities.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                  Aucune option supplémentaire exposée pour cet appareil.
                </p>
              ) : (
                appliance.optionEntities.map((ent) => {
                  const label = cleanOptionLabel(
                    ent.friendly_name,
                    appliance.name,
                    appliance.brand,
                  );

                  if (ent.domain === 'select' || ent.domain === 'input_select') {
                    const rawOpts = Array.isArray(ent.attributes.options)
                      ? ent.attributes.options
                      : [];
                    const options = rawOpts.filter(
                      (o): o is string => typeof o === 'string',
                    );
                    return (
                      <div
                        key={ent.entity_id}
                        className="rounded-2xl border border-white/60 bg-white/65 p-3.5 dark:border-white/10 dark:bg-slate-800/55"
                      >
                        <label
                          htmlFor={`opt-${ent.entity_id}`}
                          className="mb-1.5 block text-xs font-semibold text-slate-800 dark:text-slate-100"
                        >
                          {label}
                        </label>
                        <select
                          id={`opt-${ent.entity_id}`}
                          value={ent.state}
                          onChange={(e) =>
                            void onCallService(ent.domain, 'select_option', ent.entity_id, {
                              option: e.target.value,
                            })
                          }
                          className="w-full rounded-xl border border-slate-200/80 bg-white/90 px-3 py-2 text-sm font-medium text-slate-900 focus:outline-none dark:border-white/10 dark:bg-slate-900/80 dark:text-white"
                        >
                          {!options.includes(ent.state) && (
                            <option value={ent.state}>{ent.state}</option>
                          )}
                          {options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  }

                  if (ent.domain === 'switch' || ent.domain === 'input_boolean') {
                    const isOn = ent.state === 'on';
                    return (
                      <button
                        key={ent.entity_id}
                        type="button"
                        onClick={() =>
                          void onCallService(ent.domain, 'toggle', ent.entity_id)
                        }
                        className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/60 bg-white/65 px-4 py-3 text-left transition hover:bg-white/90 active:scale-[0.99] dark:border-white/10 dark:bg-slate-800/55 dark:hover:bg-slate-800/80"
                        aria-pressed={isOn}
                      >
                        <span className="min-w-0 truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                          {label}
                        </span>
                        <span
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                            isOn ? 'bg-cyan-500' : 'bg-slate-300 dark:bg-slate-600'
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                              isOn ? 'translate-x-6' : 'translate-x-1'
                            }`}
                          />
                        </span>
                      </button>
                    );
                  }

                  if (ent.domain === 'number') {
                    const min = numericAttr(ent.attributes.min, 0);
                    const max = numericAttr(ent.attributes.max, 100);
                    const step = Math.max(0.1, numericAttr(ent.attributes.step, 1));
                    const rawVal = Number(ent.state.replace(',', '.'));
                    const current = Number.isFinite(rawVal) ? rawVal : min;
                    const precision = step < 1 ? 1 : 0;
                    const clampVal = (v: number) =>
                      Number(Math.min(max, Math.max(min, v)).toFixed(precision));

                    return (
                      <div
                        key={ent.entity_id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-white/60 bg-white/65 px-4 py-3 dark:border-white/10 dark:bg-slate-800/55"
                      >
                        <span className="min-w-0 truncate text-sm font-semibold text-slate-800 dark:text-slate-100">
                          {label}
                        </span>
                        <div className="flex shrink-0 items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void onCallService('number', 'set_value', ent.entity_id, {
                                value: clampVal(current - step),
                              })
                            }
                            className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900/5 text-slate-700 hover:bg-slate-900/15 active:scale-90 dark:bg-white/10 dark:text-slate-200"
                            aria-label={`Diminuer ${label}`}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-[3.2rem] text-center text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
                            {current.toFixed(precision)}
                            {ent.unit ? ` ${ent.unit}` : ''}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void onCallService('number', 'set_value', ent.entity_id, {
                                value: clampVal(current + step),
                              })
                            }
                            className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900/5 text-slate-700 hover:bg-slate-900/15 active:scale-90 dark:bg-white/10 dark:text-slate-200"
                            aria-label={`Augmenter ${label}`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  }

                  if (ent.domain === 'button') {
                    return (
                      <button
                        key={ent.entity_id}
                        type="button"
                        onClick={() =>
                          void onCallService('button', 'press', ent.entity_id)
                        }
                        className="flex w-full items-center justify-between gap-3 rounded-2xl border border-indigo-300/50 bg-indigo-500/10 px-4 py-3 text-left text-sm font-semibold text-indigo-800 transition hover:bg-indigo-500/20 active:scale-[0.99] dark:border-indigo-400/30 dark:bg-indigo-500/15 dark:text-indigo-200"
                      >
                        <span className="truncate">{label}</span>
                        <Play className="h-4 w-4 shrink-0" />
                      </button>
                    );
                  }

                  return null;
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

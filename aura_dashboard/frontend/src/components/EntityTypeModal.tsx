import { AnimatePresence, motion } from 'framer-motion';
import {
  Coffee,
  DoorClosed,
  Fan,
  Flame,
  Gamepad2,
  Lightbulb,
  Plug,
  Router,
  Sparkles,
  Tv,
  WashingMachine,
  X,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import type { CustomEntityType, HAEntity } from '../schemas/ha';
import { cleanDisplayName } from '../utils/security';
import type { LinkedSensorInfo } from '../utils/entityLinks';

interface EntityTypeModalProps {
  entity: HAEntity | null;
  currentType: CustomEntityType;
  linked?: LinkedSensorInfo;
  onSelect: (entityId: string, type: CustomEntityType) => Promise<void>;
  onClose: () => void;
}

const TYPE_OPTIONS: Array<{
  value: CustomEntityType;
  label: string;
  desc: string;
  icon: LucideIcon;
  color: string;
}> = [
  {
    value: '',
    label: 'Automatique',
    desc: 'Détection d’origine',
    icon: Sparkles,
    color: 'text-indigo-500 bg-indigo-500/15',
  },
  {
    value: 'light',
    label: 'Lampe',
    desc: 'Halo ambre & onglet Lumières',
    icon: Lightbulb,
    color: 'text-amber-500 bg-amber-500/15',
  },
  {
    value: 'appliance',
    label: 'Machine',
    desc: 'Lave-linge, four, cycle…',
    icon: WashingMachine,
    color: 'text-cyan-500 bg-cyan-500/15',
  },
  {
    value: 'garage',
    label: 'Garage / Porte',
    desc: 'Portail, contact sec',
    icon: DoorClosed,
    color: 'text-emerald-500 bg-emerald-500/15',
  },
  {
    value: 'climate',
    label: 'Chauffage',
    desc: 'Radiateur, pompe, clim',
    icon: Flame,
    color: 'text-orange-500 bg-orange-500/15',
  },
  {
    value: 'fan',
    label: 'Ventilateur',
    desc: 'VMC, brassage d’air',
    icon: Fan,
    color: 'text-sky-500 bg-sky-500/15',
  },
  {
    value: 'media',
    label: 'TV / Média',
    desc: 'Écran, ampli, box',
    icon: Tv,
    color: 'text-violet-500 bg-violet-500/15',
  },
  {
    value: 'console',
    label: 'Console / Gaming',
    desc: 'Xbox, PSN, Switch, Steam',
    icon: Gamepad2,
    color: 'text-emerald-500 bg-emerald-500/15',
  },
  {
    value: 'router',
    label: 'Box / Routeur',
    desc: 'Freebox, Orange, Sosh, SFR',
    icon: Router,
    color: 'text-rose-500 bg-rose-500/15',
  },
  {
    value: 'coffee',
    label: 'Café / Cuisine',
    desc: 'Cafetière, bouilloire',
    icon: Coffee,
    color: 'text-amber-700 dark:text-amber-300 bg-amber-600/15',
  },
  {
    value: 'charger',
    label: 'Recharge',
    desc: 'Station, vélo, batterie',
    icon: Zap,
    color: 'text-lime-600 dark:text-lime-300 bg-lime-500/15',
  },
  {
    value: 'outlet',
    label: 'Prise',
    desc: 'Prise murale simple',
    icon: Plug,
    color: 'text-slate-600 dark:text-slate-300 bg-slate-500/15',
  },
];

export function EntityTypeModal({
  entity,
  currentType,
  linked,
  onSelect,
  onClose,
}: EntityTypeModalProps) {
  const linkedSummary: Array<{ label: string; entityId: string }> = [];
  if (linked?.openingSensor) {
    linkedSummary.push({ label: 'Ouverture', entityId: linked.openingSensor.entity_id });
  }
  if (linked?.powerSensor) {
    linkedSummary.push({ label: 'Puissance', entityId: linked.powerSensor.entity_id });
  }
  if (linked?.tempSensor) {
    linkedSummary.push({ label: 'Température', entityId: linked.tempSensor.entity_id });
  }
  if (linked?.humiditySensor) {
    linkedSummary.push({ label: 'Humidité', entityId: linked.humiditySensor.entity_id });
  }
  if (linked?.batterySensor) {
    linkedSummary.push({ label: 'Batterie', entityId: linked.batterySensor.entity_id });
  }
  return (
    <AnimatePresence>
      {entity && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center p-4 sm:items-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="glass-modal relative z-10 max-h-[85vh] w-full max-w-md overflow-y-auto p-6"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-widest text-slate-500 dark:text-slate-400">
                  Nature de la carte
                </p>
                <h2 className="truncate text-lg font-semibold text-slate-900 dark:text-white">
                  {cleanDisplayName(entity.friendly_name)}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Diagnostic entity_id & auto-linked sensors preview */}
            <div className="mb-4 space-y-1 rounded-2xl border border-white/50 bg-slate-900/5 px-3 py-2 text-[11px] text-slate-600 dark:border-white/10 dark:bg-slate-950/50 dark:text-slate-300">
              <p className="truncate font-mono select-all">
                <span className="font-sans font-semibold text-slate-500 dark:text-slate-400">
                  ID :{' '}
                </span>
                {entity.entity_id}
              </p>
              {linkedSummary.map((item) => (
                <p key={item.entityId} className="truncate font-mono select-all">
                  <span className="font-sans font-semibold text-indigo-600 dark:text-indigo-300">
                    Lié ({item.label}) :{' '}
                  </span>
                  {item.entityId}
                </p>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              {TYPE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = currentType === opt.value;
                return (
                  <button
                    key={opt.value || 'auto'}
                    type="button"
                    onClick={() => {
                      void onSelect(entity.entity_id, opt.value);
                      onClose();
                    }}
                    className={`flex min-h-[64px] items-center gap-3 rounded-2xl border p-3 text-left transition active:scale-95 ${
                      active
                        ? 'border-amber-400 bg-amber-500/15 ring-2 ring-amber-400/30'
                        : 'border-white/60 bg-white/65 hover:bg-white/90 dark:border-white/10 dark:bg-slate-800/60 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${opt.color}`}
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                        {opt.label}
                      </p>
                      <p className="truncate text-[10px] text-slate-500 dark:text-slate-400">
                        {opt.desc}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

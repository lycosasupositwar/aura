import { AnimatePresence, motion } from 'framer-motion';
import {
  BatteryWarning,
  DoorOpen,
  LightbulbOff,
  Power,
  WashingMachine,
  X,
} from 'lucide-react';
import type { HAEntity } from '../schemas/ha';
import type { CapsuleType } from './DynamicCapsules';

interface CapsuleActionDrawerProps {
  activeCapsule: CapsuleType | null;
  activeLights: HAEntity[];
  openOpenings: HAEntity[];
  lowBatteries: HAEntity[];
  activeAppliances: HAEntity[];
  onClose: () => void;
  onCallService: (
    domain: string,
    service: string,
    entityId: string,
    data?: Record<string, unknown>,
  ) => Promise<void>;
}

const CAPSULE_META: Record<CapsuleType, { title: string; subtitle: string }> = {
  lights: {
    title: 'Lumières allumées',
    subtitle: 'Éteignez individuellement ou toute la maison en un geste.',
  },
  openings: {
    title: 'Ouvertures détectées',
    subtitle: 'Portes et fenêtres actuellement ouvertes.',
  },
  batteries: {
    title: 'Batteries faibles (< 15 %)',
    subtitle: 'Pensez à remplacer ou recharger ces capteurs.',
  },
  appliances: {
    title: 'Appareils actifs',
    subtitle: 'Équipements en cours de cycle ou de charge.',
  },
};

export function CapsuleActionDrawer({
  activeCapsule,
  activeLights,
  openOpenings,
  lowBatteries,
  activeAppliances,
  onClose,
  onCallService,
}: CapsuleActionDrawerProps) {
  const handleTurnOffAllLights = async () => {
    await Promise.all(
      activeLights.map((light) => onCallService(light.domain, 'turn_off', light.entity_id)),
    );
    onClose();
  };

  const items: HAEntity[] =
    activeCapsule === 'lights'
      ? activeLights
      : activeCapsule === 'openings'
        ? openOpenings
        : activeCapsule === 'batteries'
          ? lowBatteries
          : activeCapsule === 'appliances'
            ? activeAppliances
            : [];

  return (
    <AnimatePresence>
      {activeCapsule && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="glass-modal relative z-10 w-full max-w-md p-6"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  {CAPSULE_META[activeCapsule].title}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {CAPSULE_META[activeCapsule].subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-1.5 text-slate-500 transition hover:bg-slate-200/60 dark:hover:bg-slate-800"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {activeCapsule === 'lights' && activeLights.length > 0 && (
              <button
                type="button"
                onClick={() => void handleTurnOffAllLights()}
                className="mb-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-amber-500 px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-amber-600 active:scale-[0.98]"
              >
                <LightbulbOff className="h-4 w-4" />
                Tout éteindre ({activeLights.length})
              </button>
            )}

            <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
              {items.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">Aucun élément actif.</p>
              ) : (
                items.map((item) => (
                  <div
                    key={item.entity_id}
                    className="flex items-center justify-between gap-3 rounded-2xl border border-white/50 bg-white/60 px-4 py-3 dark:border-white/10 dark:bg-slate-800/50"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200/70 dark:bg-slate-700/70">
                        {activeCapsule === 'openings' ? (
                          <DoorOpen className="h-4 w-4 text-sky-500" />
                        ) : activeCapsule === 'batteries' ? (
                          <BatteryWarning className="h-4 w-4 text-rose-500" />
                        ) : (
                          <WashingMachine className="h-4 w-4 text-amber-500" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                          {item.friendly_name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {activeCapsule === 'batteries'
                            ? `${item.state}${item.unit ?? '%'}`
                            : item.state === 'on'
                              ? 'Actif'
                              : item.state}
                        </p>
                      </div>
                    </div>

                    {(activeCapsule === 'lights' || activeCapsule === 'appliances') && (
                      <button
                        type="button"
                        onClick={() => void onCallService(item.domain, 'turn_off', item.entity_id)}
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900/10 text-slate-700 transition hover:bg-rose-500 hover:text-white dark:bg-white/10 dark:text-slate-200"
                        aria-label={`Éteindre ${item.friendly_name}`}
                      >
                        <Power className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

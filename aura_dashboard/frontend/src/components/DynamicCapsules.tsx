import { AnimatePresence, motion } from 'framer-motion';
import {
  BatteryWarning,
  DoorOpen,
  Lightbulb,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  WashingMachine,
} from 'lucide-react';
import type { HAEntity, InboxItem } from '../schemas/ha';

export type CapsuleType = 'lights' | 'openings' | 'batteries' | 'appliances';

interface DynamicCapsulesProps {
  alarmEntity?: HAEntity;
  activeLights: HAEntity[];
  openOpenings: HAEntity[];
  lowBatteries: HAEntity[];
  activeAppliances: HAEntity[];
  pendingInbox: InboxItem[];
  onOpenAlarm: (entity: HAEntity) => void;
  onSelectCapsule: (type: CapsuleType) => void;
  onOpenInbox: () => void;
}

export function DynamicCapsules({
  alarmEntity,
  activeLights,
  openOpenings,
  lowBatteries,
  activeAppliances,
  pendingInbox,
  onOpenAlarm,
  onSelectCapsule,
  onOpenInbox,
}: DynamicCapsulesProps) {
  const hasAny =
    Boolean(alarmEntity) ||
    activeLights.length > 0 ||
    openOpenings.length > 0 ||
    lowBatteries.length > 0 ||
    activeAppliances.length > 0 ||
    pendingInbox.length > 0;

  if (!hasAny) return null;

  const alarmTriggered = alarmEntity?.state === 'triggered';
  const alarmArmed =
    alarmEntity !== undefined &&
    alarmEntity.state !== 'disarmed' &&
    alarmEntity.state !== 'unknown';

  return (
    <div className="flex flex-wrap items-center gap-2.5" role="region" aria-label="Capsules contextuelles">
      <AnimatePresence mode="popLayout">
        {alarmEntity && (
          <motion.button
            key="capsule-alarm"
            layout
            initial={{ opacity: 0, scale: 0.9, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -6 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => onOpenAlarm(alarmEntity)}
            className={`glass-pill flex items-center gap-2 px-3.5 py-2 text-xs font-medium transition ${
              alarmTriggered
                ? 'aura-cycle-pulse border-rose-400/70 bg-rose-500/20 text-rose-800 dark:text-rose-200'
                : alarmArmed
                  ? 'text-amber-900 hover:bg-amber-50/90 dark:text-amber-200 dark:hover:bg-amber-500/20'
                  : 'text-emerald-900 hover:bg-emerald-50/90 dark:text-emerald-200 dark:hover:bg-emerald-500/20'
            }`}
          >
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full ${
                alarmTriggered
                  ? 'bg-rose-500/30 text-rose-600 dark:text-rose-200'
                  : alarmArmed
                    ? 'bg-amber-400/25 text-amber-600 dark:text-amber-300'
                    : 'bg-emerald-400/25 text-emerald-600 dark:text-emerald-300'
              }`}
            >
              {alarmTriggered ? (
                <ShieldAlert className="h-3.5 w-3.5" />
              ) : alarmArmed ? (
                <ShieldCheck className="h-3.5 w-3.5" />
              ) : (
                <Shield className="h-3.5 w-3.5" />
              )}
            </span>
            <span>
              {alarmTriggered
                ? `${alarmEntity.friendly_name} : DÉCLENCHÉE`
                : alarmArmed
                  ? `${alarmEntity.friendly_name} armée`
                  : `${alarmEntity.friendly_name} désarmée`}
            </span>
          </motion.button>
        )}
        {activeLights.length > 0 && (
          <motion.button
            key="capsule-lights"
            layout
            initial={{ opacity: 0, scale: 0.9, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -6 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => onSelectCapsule('lights')}
            className="glass-pill flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-amber-900 transition hover:bg-amber-50/90 dark:text-amber-200 dark:hover:bg-amber-500/20"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-400/25 text-amber-600 dark:text-amber-300">
              <Lightbulb className="h-3.5 w-3.5" />
            </span>
            <span>
              {activeLights.length} {activeLights.length > 1 ? 'lumières allumées' : 'lumière allumée'}
            </span>
          </motion.button>
        )}

        {openOpenings.length > 0 && (
          <motion.button
            key="capsule-openings"
            layout
            initial={{ opacity: 0, scale: 0.9, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -6 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => onSelectCapsule('openings')}
            className="glass-pill flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-sky-900 transition hover:bg-sky-50/90 dark:text-sky-200 dark:hover:bg-sky-500/20"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-400/25 text-sky-600 dark:text-sky-300">
              <DoorOpen className="h-3.5 w-3.5" />
            </span>
            <span>
              {openOpenings.length} {openOpenings.length > 1 ? 'ouvertures actives' : 'ouverture active'}
            </span>
          </motion.button>
        )}

        {lowBatteries.length > 0 && (
          <motion.button
            key="capsule-batteries"
            layout
            initial={{ opacity: 0, scale: 0.9, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -6 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => onSelectCapsule('batteries')}
            className="glass-pill flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-rose-900 transition hover:bg-rose-50/90 dark:text-rose-200 dark:hover:bg-rose-500/20"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-400/25 text-rose-600 dark:text-rose-300">
              <BatteryWarning className="h-3.5 w-3.5" />
            </span>
            <span>
              {lowBatteries.length} {lowBatteries.length > 1 ? 'batteries faibles' : 'batterie faible'}
            </span>
          </motion.button>
        )}

        {activeAppliances.length > 0 && (
          <motion.button
            key="capsule-appliances"
            layout
            initial={{ opacity: 0, scale: 0.9, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -6 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={() => onSelectCapsule('appliances')}
            className="glass-pill aura-cycle-pulse flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-cyan-900 transition hover:bg-cyan-50/90 dark:text-cyan-200 dark:hover:bg-cyan-500/20"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-cyan-400/25 text-cyan-600 dark:text-cyan-300">
              <WashingMachine className="h-3.5 w-3.5" />
            </span>
            <span>
              {activeAppliances.length} {activeAppliances.length > 1 ? 'appareils en cycle' : 'appareil en cycle'}
            </span>
          </motion.button>
        )}

        {pendingInbox.length > 0 && (
          <motion.button
            key="capsule-inbox"
            layout
            initial={{ opacity: 0, scale: 0.9, y: -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: -6 }}
            whileTap={{ scale: 0.96 }}
            type="button"
            onClick={onOpenInbox}
            className="glass-pill flex items-center gap-2 border-indigo-300/60 bg-indigo-500/10 px-3.5 py-2 text-xs font-medium text-indigo-800 transition hover:bg-indigo-500/20 dark:border-indigo-400/30 dark:text-indigo-200"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {pendingInbox.length > 1
                ? `${pendingInbox.length} nouveaux équipements détectés — Afficher ?`
                : 'Nouvel équipement détecté — Afficher ?'}
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

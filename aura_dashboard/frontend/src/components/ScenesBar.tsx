import { useState } from 'react';
import { motion } from 'framer-motion';
import { Check, Play, Pointer, Sparkles } from 'lucide-react';
import type { HAEntity } from '../schemas/ha';
import { cleanDisplayName, isNoiseEntity } from '../utils/security';

interface ScenesBarProps {
  entities: HAEntity[];
  onCallService: (
    domain: string,
    service: string,
    entityId: string,
    data?: Record<string, unknown>,
  ) => Promise<void>;
}

export function ScenesBar({ entities, onCallService }: ScenesBarProps) {
  const [recentIds, setRecentIds] = useState<Record<string, boolean>>({});

  const cleanEntities = entities.filter((e) => !isNoiseEntity(e));
  if (cleanEntities.length === 0) return null;

  const trigger = async (entity: HAEntity) => {
    const service = entity.domain === 'button' ? 'press' : 'turn_on';
    await onCallService(entity.domain, service, entity.entity_id);
    setRecentIds((prev) => ({ ...prev, [entity.entity_id]: true }));
    window.setTimeout(() => {
      setRecentIds((prev) => ({ ...prev, [entity.entity_id]: false }));
    }, 1500);
  };

  return (
    <section className="space-y-2.5" aria-label="Scènes et boutons rapides">
      <div className="flex items-center gap-2">
        <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          Actions & Scènes en 1 clic
        </h2>
      </div>

      <div className="no-scrollbar flex items-center gap-2.5 overflow-x-auto pb-0.5">
        {cleanEntities.map((ent) => {
          const done = Boolean(recentIds[ent.entity_id]);
          const Icon =
            ent.domain === 'button'
              ? Pointer
              : ent.domain === 'script'
                ? Play
                : Sparkles;
          return (
            <motion.button
              key={ent.entity_id}
              type="button"
              whileTap={{ scale: 0.94 }}
              onClick={() => void trigger(ent)}
              className={`glass-card flex min-h-[48px] shrink-0 items-center gap-3 rounded-2xl px-4 py-2.5 text-xs font-semibold transition ${
                done
                  ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-800 dark:text-emerald-200'
                  : 'hover:bg-white/90 dark:hover:bg-slate-800/85'
              }`}
            >
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-xl ${
                  done
                    ? 'bg-emerald-500 text-white'
                    : 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                }`}
              >
                {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
              </span>
              <span className="text-slate-800 dark:text-slate-100">
                {cleanDisplayName(ent.friendly_name)}
              </span>
            </motion.button>
          );
        })}
      </div>
    </section>
  );
}

import { motion } from 'framer-motion';
import {
  EyeOff,
  Fan,
  Lightbulb,
  Lock,
  Pin,
  PinOff,
  Play,
  Power,
  Sparkles,
  Thermometer,
  Tv,
  Unlock,
} from 'lucide-react';
import type { EntityPreference, HAEntity } from '../schemas/ha';
import { clampNumber, extractRgbTuple } from '../utils/security';

export interface QuickAccessItem {
  entity: HAEntity;
  pinned: boolean;
  reason: 'pinned' | 'habit';
}

interface QuickAccessSectionProps {
  items: QuickAccessItem[];
  preferences: Record<string, EntityPreference>;
  editMode: boolean;
  onCallService: (
    domain: string,
    service: string,
    entityId: string,
    data?: Record<string, unknown>,
  ) => Promise<void>;
  onOpenLight: (entity: HAEntity) => void;
  onTogglePin: (entityId: string) => Promise<void>;
  onToggleHide: (entityId: string) => Promise<void>;
}

function getEntityIcon(entity: HAEntity) {
  switch (entity.domain) {
    case 'light':
      return Lightbulb;
    case 'lock':
      return entity.state === 'locked' ? Lock : Unlock;
    case 'media_player':
      return Tv;
    case 'climate':
      return Thermometer;
    case 'fan':
      return Fan;
    case 'scene':
    case 'script':
      return Play;
    default:
      return Power;
  }
}

export function QuickAccessSection({
  items,
  preferences,
  editMode,
  onCallService,
  onOpenLight,
  onTogglePin,
  onToggleHide,
}: QuickAccessSectionProps) {
  if (items.length === 0) return null;

  const handlePrimaryTap = (entity: HAEntity) => {
    if (editMode) return;
    if (entity.domain === 'light') {
      void onCallService('light', 'toggle', entity.entity_id);
      return;
    }
    if (entity.domain === 'switch' || entity.domain === 'input_boolean' || entity.domain === 'fan') {
      void onCallService(entity.domain, 'toggle', entity.entity_id);
      return;
    }
    if (entity.domain === 'lock') {
      void onCallService('lock', entity.state === 'locked' ? 'unlock' : 'lock', entity.entity_id);
      return;
    }
    if (entity.domain === 'media_player') {
      void onCallService('media_player', 'media_play_pause', entity.entity_id);
      return;
    }
    if (entity.domain === 'scene' || entity.domain === 'script') {
      void onCallService(entity.domain, 'turn_on', entity.entity_id);
      return;
    }
    if (entity.domain === 'button') {
      void onCallService('button', 'press', entity.entity_id);
    }
  };

  return (
    <section className="space-y-3" aria-label="Accès rapide">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-amber-500" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Accès rapide · Pour vous en ce moment
          </h2>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {editMode ? 'Épinglez ou masquez vos tuiles' : 'Favoris & habitudes'}
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {items.map(({ entity, reason }) => {
          const Icon = getEntityIcon(entity);
          const isActive =
            entity.state === 'on' ||
            entity.state === 'playing' ||
            entity.state === 'locked' ||
            entity.state === 'heat';
          const isPinned = preferences[entity.entity_id]?.pinned ?? false;

          const rgb = extractRgbTuple(entity.attributes.rgb_color);
          const brightnessPct = Math.round(
            (clampNumber(entity.attributes.brightness, 0, 255, 200) / 255) * 100,
          );

          const isCycleActive =
            entity.domain === 'switch' &&
            entity.state === 'on' &&
            /lave|charge|recharge|alarme|seche/i.test(entity.entity_id);

          return (
            <motion.div
              key={entity.entity_id}
              layout
              whileTap={editMode ? undefined : { scale: 0.96 }}
              onClick={() => handlePrimaryTap(entity)}
              onContextMenu={(e) => {
                if (entity.domain === 'light') {
                  e.preventDefault();
                  onOpenLight(entity);
                }
              }}
              className={`glass-card group cursor-pointer p-4 transition-colors ${
                isCycleActive ? 'aura-cycle-pulse' : ''
              } ${
                isActive && entity.domain === 'light'
                  ? 'border-amber-300/60 dark:border-amber-400/30'
                  : ''
              }`}
            >
              {/* Subtle real-color halo for active lights */}
              {entity.domain === 'light' && entity.state === 'on' && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -right-6 -top-6 h-24 w-24 rounded-full opacity-35 blur-2xl transition-opacity"
                  style={{
                    backgroundColor: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`,
                  }}
                />
              )}

              <div className="relative flex items-start justify-between gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (entity.domain === 'light') onOpenLight(entity);
                    else handlePrimaryTap(entity);
                  }}
                  className={`flex h-9 w-9 items-center justify-center rounded-2xl transition ${
                    isActive
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-slate-200/70 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                  style={
                    entity.domain === 'light' && entity.state === 'on'
                      ? {
                          backgroundColor: `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, 0.9)`,
                          color: '#0f172a',
                        }
                      : undefined
                  }
                  aria-label={`Contrôler ${entity.friendly_name}`}
                >
                  <Icon className="h-4 w-4" />
                </button>

                {editMode ? (
                  <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() => void onTogglePin(entity.entity_id)}
                      className="rounded-lg bg-white/80 p-1 text-slate-700 hover:bg-amber-100 dark:bg-slate-800 dark:text-slate-200"
                      title={isPinned ? 'Désépingler' : 'Épingler'}
                    >
                      {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onToggleHide(entity.entity_id)}
                      className="rounded-lg bg-white/80 p-1 text-rose-600 hover:bg-rose-100 dark:bg-slate-800"
                      title="Masquer"
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      reason === 'pinned'
                        ? 'bg-slate-900/10 text-slate-700 dark:bg-white/10 dark:text-slate-200'
                        : 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {reason === 'pinned' ? 'Épinglé' : 'Suggéré'}
                  </span>
                )}
              </div>

              <div className="relative mt-4">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {entity.friendly_name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {entity.domain === 'light' && entity.state === 'on'
                    ? `Allumée · ${brightnessPct}%`
                    : entity.domain === 'light'
                      ? 'Éteinte'
                      : entity.domain === 'lock'
                        ? entity.state === 'locked'
                          ? 'Verrouillée'
                          : 'Déverrouillée'
                        : entity.domain === 'media_player'
                          ? entity.state === 'playing'
                            ? 'En lecture'
                            : 'En pause'
                          : entity.state === 'on'
                            ? 'Actif'
                            : 'Arrêt'}
                </p>
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}

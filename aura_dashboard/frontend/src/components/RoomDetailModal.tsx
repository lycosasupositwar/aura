import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  ChevronUp,
  Lightbulb,
  Lock,
  Minus,
  Pause,
  Play,
  Plus,
  Power,
  Sliders,
  Thermometer,
  Unlock,
  Volume2,
  X,
} from 'lucide-react';
import type { HAArea, HAEntity } from '../schemas/ha';
import { clampNumber, extractRgbTuple } from '../utils/security';

interface RoomDetailModalProps {
  area: HAArea | null;
  entities: HAEntity[];
  onClose: () => void;
  onOpenLight: (entity: HAEntity) => void;
  onCallService: (
    domain: string,
    service: string,
    entityId: string,
    data?: Record<string, unknown>,
  ) => Promise<void>;
}

export function RoomDetailModal({
  area,
  entities,
  onClose,
  onOpenLight,
  onCallService,
}: RoomDetailModalProps) {
  const lights = entities.filter((e) => e.domain === 'light');
  const climates = entities.filter((e) => e.domain === 'climate');
  const covers = entities.filter((e) => e.domain === 'cover');
  const mediaPlayers = entities.filter((e) => e.domain === 'media_player');
  const others = entities.filter((e) =>
    ['switch', 'fan', 'lock', 'vacuum'].includes(e.domain),
  );

  return (
    <AnimatePresence>
      {area && (
        <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-950/45 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="glass-modal relative z-10 max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-b-none p-6 sm:rounded-3xl"
          >
            <div className="mb-6 flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium uppercase tracking-widest text-slate-500 dark:text-slate-400">
                  Détail de la pièce
                </p>
                <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">
                  {area.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/10 text-slate-700 transition hover:bg-slate-900/20 dark:bg-white/10 dark:text-slate-200"
                aria-label="Fermer la vue pièce"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-6">
              {/* Lights */}
              {lights.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Éclairage
                  </h3>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {lights.map((light) => {
                      const isOn = light.state === 'on';
                      const pct = Math.round(
                        (clampNumber(light.attributes.brightness, 0, 255, 200) / 255) * 100,
                      );
                      const rgb = extractRgbTuple(light.attributes.rgb_color);
                      return (
                        <div
                          key={light.entity_id}
                          className="rounded-2xl border border-white/60 bg-white/60 p-4 dark:border-white/10 dark:bg-slate-800/55"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <button
                                type="button"
                                onClick={() =>
                                  void onCallService('light', 'toggle', light.entity_id)
                                }
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                                  isOn
                                    ? 'text-slate-950 shadow-sm'
                                    : 'bg-slate-200/80 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                                }`}
                                style={
                                  isOn
                                    ? { backgroundColor: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})` }
                                    : undefined
                                }
                                aria-label={`Basculer ${light.friendly_name}`}
                              >
                                <Lightbulb className="h-4 w-4" />
                              </button>
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                                  {light.friendly_name}
                                </p>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                  {isOn ? `${pct}%` : 'Éteinte'}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenLight(light)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-700"
                              title="Couleur & intensité"
                            >
                              <Sliders className="h-4 w-4" />
                            </button>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={100}
                            value={Math.max(1, pct)}
                            onChange={(e) =>
                              void onCallService('light', 'turn_on', light.entity_id, {
                                brightness_pct: Number(e.target.value),
                              })
                            }
                            className="aura-slider mt-3 w-full"
                            aria-label={`Luminosité ${light.friendly_name}`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Climate */}
              {climates.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Climatisation & Chauffage
                  </h3>
                  {climates.map((clim) => {
                    const target = clampNumber(clim.attributes.temperature, 10, 30, 20);
                    const current = clampNumber(clim.attributes.current_temperature, 0, 45, target);
                    const minTemp = clampNumber(clim.attributes.min_temp, 5, 18, 12);
                    const maxTemp = clampNumber(clim.attributes.max_temp, 20, 35, 28);
                    return (
                      <div
                        key={clim.entity_id}
                        className="flex items-center justify-between gap-4 rounded-2xl border border-white/60 bg-white/60 p-4 dark:border-white/10 dark:bg-slate-800/55"
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
                            <Thermometer className="h-5 w-5" />
                          </span>
                          <div>
                            <p className="text-sm font-medium text-slate-900 dark:text-white">
                              {clim.friendly_name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Actuelle : {current.toFixed(1)}°C
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              void onCallService('climate', 'set_temperature', clim.entity_id, {
                                temperature: Math.max(minTemp, Number((target - 0.5).toFixed(1))),
                              })
                            }
                            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/10 hover:bg-slate-900/20 dark:bg-white/10"
                            aria-label="Diminuer la température"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="w-16 text-center text-lg font-semibold tabular-nums">
                            {target.toFixed(1)}°
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              void onCallService('climate', 'set_temperature', clim.entity_id, {
                                temperature: Math.min(maxTemp, Number((target + 0.5).toFixed(1))),
                              })
                            }
                            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900/10 hover:bg-slate-900/20 dark:bg-white/10"
                            aria-label="Augmenter la température"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Covers */}
              {covers.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Volets & Stores
                  </h3>
                  {covers.map((cover) => {
                    const pos = Math.round(clampNumber(cover.attributes.current_position, 0, 100, 50));
                    return (
                      <div
                        key={cover.entity_id}
                        className="rounded-2xl border border-white/60 bg-white/60 p-4 dark:border-white/10 dark:bg-slate-800/55"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="text-sm font-medium text-slate-900 dark:text-white">
                              {cover.friendly_name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              Ouverture : {pos}%
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void onCallService('cover', 'open_cover', cover.entity_id)
                              }
                              className="rounded-xl bg-slate-900/10 p-2 hover:bg-slate-900/20 dark:bg-white/10"
                              aria-label="Ouvrir"
                            >
                              <ChevronUp className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void onCallService('cover', 'close_cover', cover.entity_id)
                              }
                              className="rounded-xl bg-slate-900/10 p-2 hover:bg-slate-900/20 dark:bg-white/10"
                              aria-label="Fermer"
                            >
                              <ChevronDown className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={pos}
                          onChange={(e) =>
                            void onCallService('cover', 'set_cover_position', cover.entity_id, {
                              position: Number(e.target.value),
                            })
                          }
                          className="aura-slider mt-3 w-full"
                          aria-label={`Position ${cover.friendly_name}`}
                        />
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Media Players */}
              {mediaPlayers.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Multimédia
                  </h3>
                  {mediaPlayers.map((mp) => {
                    const isPlaying = mp.state === 'playing';
                    const title =
                      typeof mp.attributes.media_title === 'string'
                        ? mp.attributes.media_title
                        : mp.friendly_name;
                    const artist =
                      typeof mp.attributes.media_artist === 'string'
                        ? mp.attributes.media_artist
                        : '';
                    const vol = Math.round(clampNumber(mp.attributes.volume_level, 0, 1, 0.4) * 100);
                    return (
                      <div
                        key={mp.entity_id}
                        className="rounded-2xl border border-white/60 bg-white/60 p-4 dark:border-white/10 dark:bg-slate-800/55"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                              {title}
                            </p>
                            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                              {artist || mp.friendly_name}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void onCallService('media_player', 'media_play_pause', mp.entity_id)
                            }
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                            aria-label={isPlaying ? 'Mettre en pause' : 'Lire'}
                          >
                            {isPlaying ? (
                              <Pause className="h-4 w-4" />
                            ) : (
                              <Play className="h-4 w-4 pl-0.5" />
                            )}
                          </button>
                        </div>
                        <div className="mt-3 flex items-center gap-2">
                          <Volume2 className="h-4 w-4 text-slate-500" />
                          <input
                            type="range"
                            min={0}
                            max={100}
                            value={vol}
                            onChange={(e) =>
                              void onCallService('media_player', 'volume_set', mp.entity_id, {
                                volume_level: Number(e.target.value) / 100,
                              })
                            }
                            className="aura-slider w-full"
                            aria-label={`Volume ${mp.friendly_name}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Switches / Locks / Fans / Vacuums */}
              {others.length > 0 && (
                <div className="space-y-2.5">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Autres équipements
                  </h3>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {others.map((ent) => {
                      const active = ent.state === 'on' || ent.state === 'locked';
                      const isLock = ent.domain === 'lock';
                      return (
                        <button
                          key={ent.entity_id}
                          type="button"
                          onClick={() => {
                            if (isLock) {
                              void onCallService(
                                'lock',
                                ent.state === 'locked' ? 'unlock' : 'lock',
                                ent.entity_id,
                              );
                            } else if (ent.domain === 'vacuum') {
                              void onCallService(
                                'vacuum',
                                ent.state === 'cleaning' ? 'return_to_base' : 'start',
                                ent.entity_id,
                              );
                            } else {
                              void onCallService(ent.domain, 'toggle', ent.entity_id);
                            }
                          }}
                          className="flex items-center justify-between gap-3 rounded-2xl border border-white/60 bg-white/60 px-4 py-3 text-left transition hover:bg-white/80 dark:border-white/10 dark:bg-slate-800/55"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                              {ent.friendly_name}
                            </p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {isLock
                                ? ent.state === 'locked'
                                  ? 'Verrouillée'
                                  : 'Déverrouillée'
                                : active
                                  ? 'Actif'
                                  : 'Arrêt'}
                            </p>
                          </div>
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                              active
                                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                                : 'bg-slate-200/80 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {isLock ? (
                              ent.state === 'locked' ? (
                                <Lock className="h-4 w-4" />
                              ) : (
                                <Unlock className="h-4 w-4" />
                              )
                            ) : (
                              <Power className="h-4 w-4" />
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {lights.length === 0 &&
                climates.length === 0 &&
                covers.length === 0 &&
                mediaPlayers.length === 0 &&
                others.length === 0 && (
                  <p className="py-8 text-center text-sm text-slate-500">
                    Aucun contrôleur dans cette pièce pour le moment.
                  </p>
                )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

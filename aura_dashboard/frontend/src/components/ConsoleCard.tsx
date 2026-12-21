import { motion } from 'framer-motion';
import { Gamepad2, Pause, Play, Power, Zap } from 'lucide-react';
import type { HAEntity } from '../schemas/ha';
import {
  cleanDisplayName,
  detectConsolePlatform,
  type ConsolePlatform,
} from '../utils/security';
import type { LinkedSensorInfo } from '../utils/entityLinks';

interface ConsoleCardProps {
  entity: HAEntity;
  linked?: LinkedSensorInfo;
  onCallService: (
    domain: string,
    service: string,
    entityId: string,
    data?: Record<string, unknown>,
  ) => Promise<void>;
}

const PLATFORM_THEME: Record<
  ConsolePlatform | 'generic',
  { label: string; glow: string; badge: string; iconBg: string }
> = {
  xbox: {
    label: 'Xbox',
    glow: 'bg-emerald-500',
    badge: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    iconBg: 'bg-emerald-500 text-white shadow-emerald-500/30',
  },
  playstation: {
    label: 'PSN',
    glow: 'bg-blue-500',
    badge: 'bg-blue-500/15 text-blue-700 dark:text-blue-300',
    iconBg: 'bg-blue-600 text-white shadow-blue-500/30',
  },
  nintendo: {
    label: 'Nintendo',
    glow: 'bg-rose-500',
    badge: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
    iconBg: 'bg-rose-500 text-white shadow-rose-500/30',
  },
  steam: {
    label: 'Steam',
    glow: 'bg-sky-500',
    badge: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    iconBg: 'bg-sky-500 text-white shadow-sky-500/30',
  },
  generic: {
    label: 'Gaming',
    glow: 'bg-violet-500',
    badge: 'bg-violet-500/15 text-violet-700 dark:text-violet-300',
    iconBg: 'bg-violet-600 text-white shadow-violet-500/30',
  },
};

export function ConsoleCard({ entity, linked, onCallService }: ConsoleCardProps) {
  const platform = detectConsolePlatform(entity) ?? 'generic';
  const theme = PLATFORM_THEME[platform];

  const isPlaying =
    entity.state === 'playing' || entity.state === 'on' || entity.state === 'in_game';
  const isStandby =
    entity.state === 'standby' || entity.state === 'idle' || entity.state === 'paused';
  const isActive = isPlaying || isStandby;

  const currentGame =
    (typeof entity.attributes.app_name === 'string' && entity.attributes.app_name) ||
    (typeof entity.attributes.game === 'string' && entity.attributes.game) ||
    (typeof entity.attributes.media_title === 'string' && entity.attributes.media_title) ||
    (typeof entity.attributes.title === 'string' && entity.attributes.title) ||
    (typeof entity.attributes.source === 'string' && entity.attributes.source) ||
    '';

  const statusText = isPlaying
    ? currentGame || 'En jeu'
    : entity.state === 'paused'
      ? 'En pause'
      : entity.state === 'standby'
        ? 'Veille'
        : entity.state === 'off' || entity.state === 'unavailable'
          ? 'Hors ligne'
          : entity.state === 'idle'
            ? 'En ligne'
            : entity.state;

  const canPower =
    entity.domain === 'media_player' ||
    entity.domain === 'switch' ||
    entity.domain === 'remote';
  const canPlayPause = entity.domain === 'media_player' && isActive;

  const handlePower = () => {
    if (!canPower) return;
    const service =
      entity.domain === 'switch' || entity.domain === 'remote'
        ? 'toggle'
        : isActive
          ? 'turn_off'
          : 'turn_on';
    void onCallService(entity.domain, service, entity.entity_id);
  };

  return (
    <motion.article
      layout
      whileHover={{ y: -2 }}
      className={`glass-card flex min-h-[132px] flex-col justify-between gap-3 p-4 ${
        isPlaying ? 'aura-cycle-pulse' : ''
      }`}
    >
      {/* Platform ambient glow */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full blur-3xl transition-opacity ${
          theme.glow
        } ${isPlaying ? 'opacity-30' : isStandby ? 'opacity-15' : 'opacity-10'}`}
      />

      <div className="relative flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl shadow-sm transition ${
              isActive
                ? theme.iconBg
                : 'bg-slate-200/80 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
            }`}
          >
            <Gamepad2 className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
              {cleanDisplayName(entity.friendly_name)}
            </p>
            <p
              className={`truncate text-xs font-medium ${
                isPlaying
                  ? 'text-slate-800 dark:text-slate-100'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {statusText}
            </p>
          </div>
        </div>

        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${theme.badge}`}
        >
          {theme.label}
        </span>
      </div>

      {/* Bottom row: linked power + tactile actions */}
      <div className="relative flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {linked?.powerSensor ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-amber-800 dark:text-amber-200">
              <Zap className="h-3 w-3" />
              {linked.powerSensor.state} {linked.powerSensor.unit ?? 'W'}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <span
                className={`h-2 w-2 rounded-full ${
                  isPlaying
                    ? `${theme.glow}`
                    : isStandby
                      ? 'bg-amber-400'
                      : 'bg-slate-400/60'
                }`}
              />
              {isPlaying ? 'En jeu' : isStandby ? 'Prête' : 'Éteinte'}
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {canPlayPause && (
            <button
              type="button"
              onClick={() =>
                void onCallService('media_player', 'media_play_pause', entity.entity_id)
              }
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900/10 text-slate-800 transition hover:bg-slate-900/20 active:scale-90 dark:bg-white/10 dark:text-white"
              aria-label={isPlaying ? 'Pause' : 'Lecture'}
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5 pl-0.5" />
              )}
            </button>
          )}
          {canPower && (
            <button
              type="button"
              onClick={handlePower}
              className={`flex h-8 w-8 items-center justify-center rounded-xl transition active:scale-90 ${
                isActive
                  ? 'bg-slate-900 text-white hover:bg-rose-600 dark:bg-white dark:text-slate-900'
                  : 'bg-slate-900/10 text-slate-700 hover:bg-emerald-500 hover:text-white dark:bg-white/10 dark:text-slate-200'
              }`}
              aria-label={isActive ? `Éteindre ${entity.friendly_name}` : `Allumer ${entity.friendly_name}`}
            >
              <Power className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </motion.article>
  );
}

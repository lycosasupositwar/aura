import { motion } from 'framer-motion';
import {
  Bed,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  DoorClosed,
  DoorOpen,
  Droplets,
  Laptop,
  Lightbulb,
  Lock,
  Minus,
  Pause,
  Play,
  Plus,
  Power,
  Sofa,
  Thermometer,
  Unlock,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import type { HAArea, HAEntity } from '../schemas/ha';
import { clampNumber, extractRgbTuple, formatTemperature } from '../utils/security';

interface BentoRoomCardProps {
  area: HAArea;
  entities: HAEntity[];
  spanClass: string;
  onOpenRoom: (area: HAArea) => void;
  onToggleRoomLights: (lights: HAEntity[], turnOn: boolean) => Promise<void>;
  onCallService: (
    domain: string,
    service: string,
    entityId: string,
    data?: Record<string, unknown>,
  ) => Promise<void>;
}

const AREA_ICONS: Record<string, LucideIcon> = {
  sofa: Sofa,
  utensils: Utensils,
  bed: Bed,
  laptop: Laptop,
  droplets: Droplets,
  door: DoorClosed,
};

function shortenName(name: string, areaName: string): string {
  const cleaned = name
    .replace(new RegExp(`\\s*${areaName}\\s*`, 'ig'), ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || name;
}

export function BentoRoomCard({
  area,
  entities,
  spanClass,
  onOpenRoom,
  onToggleRoomLights,
  onCallService,
}: BentoRoomCardProps) {
  const Icon = AREA_ICONS[area.icon ?? ''] ?? Sofa;

  const lights = entities.filter((e) => e.domain === 'light');
  const activeLights = lights.filter((e) => e.state === 'on');
  const switches = entities.filter(
    (e) => e.domain === 'switch' || e.domain === 'input_boolean' || e.domain === 'fan',
  );
  const climate = entities.find((e) => e.domain === 'climate');
  const cover = entities.find((e) => e.domain === 'cover');
  const media = entities.find((e) => e.domain === 'media_player');
  const lock = entities.find((e) => e.domain === 'lock');

  const tempSensor = entities.find(
    (e) => e.domain === 'sensor' && e.device_class === 'temperature',
  );
  const humiditySensor = entities.find(
    (e) => e.domain === 'sensor' && e.device_class === 'humidity',
  );
  const openWindows = entities.filter(
    (e) =>
      e.domain === 'binary_sensor' &&
      (e.device_class === 'window' || e.device_class === 'door') &&
      e.state === 'on',
  );
  const activeCycle = entities.some(
    (e) =>
      e.domain === 'switch' &&
      e.state === 'on' &&
      /lave|charge|recharge|seche/i.test(e.entity_id),
  );

  const primaryLight = activeLights[0];
  const rgb: [number, number, number] | null = primaryLight
    ? extractRgbTuple(primaryLight.attributes.rgb_color)
    : null;

  const avgBrightnessPct =
    activeLights.length > 0
      ? Math.round(
          (activeLights.reduce(
            (sum, l) => sum + clampNumber(l.attributes.brightness, 0, 255, 200),
            0,
          ) /
            activeLights.length /
            255) *
            100,
        )
      : 0;

  const sparkData =
    tempSensor?.sparkline?.map((v, i) => ({ i, v })) ??
    humiditySensor?.sparkline?.map((v, i) => ({ i, v })) ??
    [];

  const chartColor = rgb ? `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})` : '#38bdf8';
  const gradientId = `spark-${area.area_id.replace(/[^a-z0-9_-]/gi, '')}`;

  const inlineChips: HAEntity[] = [...lights, ...switches].slice(0, 4);

  return (
    <motion.article
      layout
      whileHover={{ y: -2 }}
      className={`glass-card group flex min-h-[208px] flex-col justify-between p-5 transition ${spanClass} ${
        activeCycle ? 'aura-cycle-pulse' : ''
      }`}
    >
      {/* Dynamic light color glow behind active room card */}
      {rgb && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full opacity-30 blur-3xl transition-opacity group-hover:opacity-45"
          style={{ backgroundColor: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})` }}
        />
      )}

      {/* Room header (click to open full room modal) */}
      <div className="relative flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpenRoom(area)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-slate-800 shadow-sm dark:bg-slate-800/80 dark:text-slate-100">
            <Icon className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <h3 className="truncate text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
                {area.name}
              </h3>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5" />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                {lights.length > 0
                  ? activeLights.length > 0
                    ? `${activeLights.length}/${lights.length} allumée${activeLights.length > 1 ? 's' : ''}`
                    : 'Lumières éteintes'
                  : `${entities.length} appareil${entities.length > 1 ? 's' : ''}`}
              </span>
              {openWindows.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 font-medium text-sky-700 dark:text-sky-300">
                  <DoorOpen className="h-3 w-3" />
                  Ouvert
                </span>
              )}
            </div>
          </div>
        </button>

        {lights.length > 0 && (
          <button
            type="button"
            onClick={() => void onToggleRoomLights(lights, activeLights.length === 0)}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition active:scale-90 ${
              activeLights.length > 0
                ? 'bg-amber-400/90 text-slate-950 shadow-md'
                : 'bg-slate-900/10 text-slate-600 hover:bg-slate-900/20 dark:bg-white/10 dark:text-slate-300'
            }`}
            aria-label={`Basculer les lumières de ${area.name}`}
          >
            <Lightbulb className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Inline Room Brightness Slider (when at least one light is on) */}
      {activeLights.length > 0 && (
        <div className="relative mt-3 flex items-center gap-2.5">
          <input
            type="range"
            min={1}
            max={100}
            value={Math.max(1, avgBrightnessPct)}
            onChange={(e) => {
              const pct = Number(e.target.value);
              void Promise.all(
                activeLights.map((l) =>
                  onCallService('light', 'turn_on', l.entity_id, { brightness_pct: pct }),
                ),
              );
            }}
            className="aura-slider flex-1"
            aria-label={`Luminosité ${area.name}`}
          />
          <span className="w-9 text-right text-[11px] font-semibold tabular-nums text-slate-600 dark:text-slate-300">
            {avgBrightnessPct}%
          </span>
        </div>
      )}

      {/* Inline Direct Controls (zero modal needed!) */}
      {(inlineChips.length > 0 || climate || cover || media || lock) && (
        <div className="relative mt-3.5 flex flex-wrap items-center gap-1.5">
          {inlineChips.map((chip) => {
            const on = chip.state === 'on';
            const chipRgb =
              chip.domain === 'light' && on ? extractRgbTuple(chip.attributes.rgb_color) : null;
            return (
              <button
                key={chip.entity_id}
                type="button"
                onClick={() => void onCallService(chip.domain, 'toggle', chip.entity_id)}
                className={`inline-flex max-w-[145px] items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition active:scale-95 ${
                  on
                    ? 'border-amber-300/70 bg-white/90 text-slate-900 shadow-sm dark:border-amber-400/30 dark:bg-slate-800/90 dark:text-white'
                    : 'border-white/50 bg-slate-900/5 text-slate-600 hover:bg-white/70 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                }`}
              >
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    on ? 'bg-amber-400' : 'bg-slate-400/60'
                  }`}
                  style={
                    chipRgb
                      ? { backgroundColor: `rgb(${chipRgb[0]}, ${chipRgb[1]}, ${chipRgb[2]})` }
                      : undefined
                  }
                />
                <span className="truncate">{shortenName(chip.friendly_name, area.name)}</span>
                {chip.domain !== 'light' && !on && (
                  <Power className="h-2.5 w-2.5 shrink-0 opacity-60" />
                )}
              </button>
            );
          })}

          {climate && (() => {
            const target = clampNumber(climate.attributes.temperature, 10, 30, 20);
            const minT = clampNumber(climate.attributes.min_temp, 5, 18, 12);
            const maxT = clampNumber(climate.attributes.max_temp, 20, 35, 28);
            return (
              <div className="inline-flex items-center gap-1 rounded-full border border-white/60 bg-white/75 px-1.5 py-0.5 text-[11px] font-semibold dark:border-white/10 dark:bg-slate-800/75">
                <button
                  type="button"
                  onClick={() =>
                    void onCallService('climate', 'set_temperature', climate.entity_id, {
                      temperature: Math.max(minT, Number((target - 0.5).toFixed(1))),
                    })
                  }
                  className="rounded-full p-0.5 hover:bg-slate-200/70 dark:hover:bg-slate-700"
                  aria-label={`Baisser ${climate.friendly_name}`}
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="px-0.5 tabular-nums">{target.toFixed(1)}°</span>
                <button
                  type="button"
                  onClick={() =>
                    void onCallService('climate', 'set_temperature', climate.entity_id, {
                      temperature: Math.min(maxT, Number((target + 0.5).toFixed(1))),
                    })
                  }
                  className="rounded-full p-0.5 hover:bg-slate-200/70 dark:hover:bg-slate-700"
                  aria-label={`Augmenter ${climate.friendly_name}`}
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
            );
          })()}

          {cover && (
            <div className="inline-flex items-center gap-1 rounded-full border border-white/60 bg-white/75 px-1.5 py-0.5 text-[11px] font-semibold dark:border-white/10 dark:bg-slate-800/75">
              <button
                type="button"
                onClick={() => void onCallService('cover', 'open_cover', cover.entity_id)}
                className="rounded-full p-0.5 hover:bg-slate-200/70 dark:hover:bg-slate-700"
                aria-label={`Ouvrir ${cover.friendly_name}`}
              >
                <ChevronUp className="h-3 w-3" />
              </button>
              <span className="tabular-nums">
                {Math.round(clampNumber(cover.attributes.current_position, 0, 100, 50))}%
              </span>
              <button
                type="button"
                onClick={() => void onCallService('cover', 'close_cover', cover.entity_id)}
                className="rounded-full p-0.5 hover:bg-slate-200/70 dark:hover:bg-slate-700"
                aria-label={`Fermer ${cover.friendly_name}`}
              >
                <ChevronDown className="h-3 w-3" />
              </button>
            </div>
          )}

          {media && (
            <button
              type="button"
              onClick={() =>
                void onCallService('media_player', 'media_play_pause', media.entity_id)
              }
              className="inline-flex items-center gap-1 rounded-full border border-white/60 bg-white/75 px-2.5 py-1 text-[11px] font-medium dark:border-white/10 dark:bg-slate-800/75"
              aria-label={`Lecture/Pause ${media.friendly_name}`}
            >
              {media.state === 'playing' ? (
                <Pause className="h-3 w-3 text-amber-500" />
              ) : (
                <Play className="h-3 w-3" />
              )}
              <span className="max-w-[90px] truncate">
                {typeof media.attributes.media_title === 'string'
                  ? media.attributes.media_title
                  : shortenName(media.friendly_name, area.name)}
              </span>
            </button>
          )}

          {lock && (
            <button
              type="button"
              onClick={() =>
                void onCallService(
                  'lock',
                  lock.state === 'locked' ? 'unlock' : 'lock',
                  lock.entity_id,
                )
              }
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition active:scale-95 ${
                lock.state === 'locked'
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-rose-400/40 bg-rose-500/15 text-rose-700 dark:text-rose-300'
              }`}
            >
              {lock.state === 'locked' ? (
                <Lock className="h-3 w-3" />
              ) : (
                <Unlock className="h-3 w-3" />
              )}
              <span>{lock.state === 'locked' ? 'Verrouillée' : 'Ouverte'}</span>
            </button>
          )}
        </div>
      )}

      {/* Bottom metrics + Recharts minimalist sparkline */}
      <div className="relative mt-5 flex items-end justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          {tempSensor && (
            <div className="flex items-center gap-1.5">
              <Thermometer className="h-4 w-4 text-amber-500" />
              <span className="text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {formatTemperature(tempSensor.state)}
                <span className="ml-0.5 text-sm font-normal text-slate-500 dark:text-slate-400">
                  {tempSensor.unit ?? '°C'}
                </span>
              </span>
            </div>
          )}
          {humiditySensor && (
            <div className="flex items-center gap-1 text-sm text-slate-600 dark:text-slate-300">
              <Droplets className="h-3.5 w-3.5 text-sky-500" />
              <span className="tabular-nums">
                {humiditySensor.state}
                {humiditySensor.unit ?? '%'}
              </span>
            </div>
          )}
        </div>

        {sparkData.length > 1 && (
          <div className="h-11 w-28 shrink-0 sm:w-32" aria-hidden="true">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sparkData} margin={{ top: 4, right: 2, bottom: 0, left: 2 }}>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartColor} stopOpacity={0.4} />
                    <stop offset="95%" stopColor={chartColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="v"
                  stroke={chartColor}
                  strokeWidth={2}
                  fill={`url(#${gradientId})`}
                  dot={false}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </motion.article>
  );
}

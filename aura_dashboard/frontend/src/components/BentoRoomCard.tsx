import { motion } from 'framer-motion';
import {
  Bed,
  DoorClosed,
  DoorOpen,
  Droplets,
  Laptop,
  Lightbulb,
  Sofa,
  Thermometer,
  Utensils,
  type LucideIcon,
} from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import type { HAArea, HAEntity } from '../schemas/ha';
import { extractRgbTuple } from '../utils/security';

interface BentoRoomCardProps {
  area: HAArea;
  entities: HAEntity[];
  spanClass: string;
  onOpenRoom: (area: HAArea) => void;
  onToggleRoomLights: (lights: HAEntity[], turnOn: boolean) => Promise<void>;
}

const AREA_ICONS: Record<string, LucideIcon> = {
  sofa: Sofa,
  utensils: Utensils,
  bed: Bed,
  laptop: Laptop,
  droplets: Droplets,
  door: DoorClosed,
};

export function BentoRoomCard({
  area,
  entities,
  spanClass,
  onOpenRoom,
  onToggleRoomLights,
}: BentoRoomCardProps) {
  const Icon = AREA_ICONS[area.icon ?? ''] ?? Sofa;

  const lights = entities.filter((e) => e.domain === 'light');
  const activeLights = lights.filter((e) => e.state === 'on');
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
  const rgb = primaryLight ? extractRgbTuple(primaryLight.attributes.rgb_color) : null;

  const sparkData =
    tempSensor?.sparkline?.map((v, i) => ({ i, v })) ??
    humiditySensor?.sparkline?.map((v, i) => ({ i, v })) ??
    [];

  const chartColor = rgb ? `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})` : '#38bdf8';
  const gradientId = `spark-${area.area_id.replace(/[^a-z0-9_-]/gi, '')}`;

  return (
    <motion.article
      layout
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.985 }}
      onClick={() => onOpenRoom(area)}
      className={`glass-card group flex min-h-[188px] cursor-pointer flex-col justify-between p-5 transition ${spanClass} ${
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

      <div className="relative flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/80 text-slate-800 shadow-sm dark:bg-slate-800/80 dark:text-slate-100">
            <Icon className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
              {area.name}
            </h3>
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
        </div>

        {lights.length > 0 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              void onToggleRoomLights(lights, activeLights.length === 0);
            }}
            className={`flex h-10 w-10 items-center justify-center rounded-full transition active:scale-90 ${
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

      {/* Bottom metrics + Recharts minimalist sparkline */}
      <div className="relative mt-6 flex items-end justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          {tempSensor && (
            <div className="flex items-center gap-1.5">
              <Thermometer className="h-4 w-4 text-amber-500" />
              <span className="text-xl font-semibold tabular-nums text-slate-900 dark:text-white">
                {tempSensor.state}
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
          <div className="h-12 w-28 shrink-0 sm:w-36" aria-hidden="true">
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

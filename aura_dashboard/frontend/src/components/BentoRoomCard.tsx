import { motion } from 'framer-motion';
import {
  Bed,
  Car,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Coffee,
  DoorClosed,
  DoorOpen,
  Droplets,
  Fan,
  Flame,
  Gamepad2,
  Laptop,
  Lightbulb,
  Lock,
  Minus,
  Pause,
  Play,
  Plug,
  Plus,
  Power,
  Router,
  Sofa,
  Thermometer,
  Trees,
  Tv,
  Unlock,
  Utensils,
  UtensilsCrossed,
  WashingMachine,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import type { EntityPreference, HAArea, HAEntity } from '../schemas/ha';
import {
  clampNumber,
  cleanDisplayName,
  extractRgbTuple,
  formatTemperature,
  isGarageEntity,
  isNoiseEntity,
} from '../utils/security';
import type { LinkedSensorInfo } from '../utils/entityLinks';
import { GarageDoorIcon } from './GarageDoorIcon';

interface BentoRoomCardProps {
  area: HAArea;
  entities: HAEntity[];
  preferences: Record<string, EntityPreference>;
  linkedMap: Map<string, LinkedSensorInfo>;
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

function resolveRoomIcon(area: HAArea): LucideIcon {
  const byHint = AREA_ICONS[area.icon ?? ''];
  if (byHint) return byHint;
  const n = area.name.toLowerCase();
  if (/garage|parking|atelier|box/.test(n)) return Car;
  if (/buanderie|lingerie|laundry|lave/.test(n)) return WashingMachine;
  if (/manger|dining/.test(n)) return UtensilsCrossed;
  if (/cuisine|kitchen/.test(n)) return Utensils;
  if (/chambre|bedroom|suite|parent/.test(n)) return Bed;
  if (/bain|sdb|douche|bath|wc|toilet/.test(n)) return Droplets;
  if (/bureau|office|travail/.test(n)) return Laptop;
  if (/jardin|terrasse|balcon|ext|cour|piscine/.test(n)) return Trees;
  if (/entr[eé]e|couloir|hall|palier|escalier/.test(n)) return DoorClosed;
  return Sofa;
}

function shortenName(name: string, areaName: string): string {
  const cleaned = cleanDisplayName(name)
    .replace(new RegExp(`\\s*${areaName}\\s*`, 'ig'), ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || cleanDisplayName(name);
}

export function BentoRoomCard({
  area,
  entities,
  preferences,
  linkedMap,
  spanClass,
  onOpenRoom,
  onToggleRoomLights,
  onCallService,
}: BentoRoomCardProps) {
  const Icon = resolveRoomIcon(area);

  const isEffectiveLight = (e: HAEntity) =>
    e.domain === 'light' || preferences[e.entity_id]?.custom_type === 'light';

  const cleanEntities = entities.filter((e) => !isNoiseEntity(e));
  const lights = cleanEntities.filter(isEffectiveLight);
  const activeLights = lights.filter((e) => e.state === 'on');
  const activeDimmableLights = activeLights.filter((e) => e.domain === 'light');
  const switches = cleanEntities.filter(
    (e) =>
      !isEffectiveLight(e) &&
      (e.domain === 'switch' || e.domain === 'input_boolean' || e.domain === 'fan'),
  );
  const climate = cleanEntities.find((e) => e.domain === 'climate');
  const cover = cleanEntities.find((e) => e.domain === 'cover');
  const media = cleanEntities.find((e) => e.domain === 'media_player');
  const lock = cleanEntities.find((e) => e.domain === 'lock');

  const tempSensor = cleanEntities.find(
    (e) => e.domain === 'sensor' && e.device_class === 'temperature',
  );
  const humiditySensor = cleanEntities.find(
    (e) => e.domain === 'sensor' && e.device_class === 'humidity',
  );
  const openWindows = cleanEntities.filter(
    (e) =>
      e.domain === 'binary_sensor' &&
      (e.device_class === 'window' || e.device_class === 'door') &&
      e.state === 'on',
  );
  const activeCycle = switches.some(
    (e) => e.state === 'on' && /lave|charge|recharge|seche/i.test(e.entity_id),
  );

  const primaryLight = activeLights[0];
  const rgb: [number, number, number] | null = primaryLight
    ? extractRgbTuple(primaryLight.attributes.rgb_color)
    : null;

  const avgBrightnessPct =
    activeDimmableLights.length > 0
      ? Math.round(
          (activeDimmableLights.reduce(
            (sum, l) => sum + clampNumber(l.attributes.brightness, 0, 255, 200),
            0,
          ) /
            activeDimmableLights.length /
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

  const inlineButtons: HAEntity[] = [...lights, ...switches].slice(0, 4);

  return (
    <motion.article
      layout
      whileHover={{ y: -2 }}
      className={`glass-card group flex min-h-[184px] flex-col justify-between p-5 transition ${spanClass} ${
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

      {/* Room header */}
      <div className="relative flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onOpenRoom(area)}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/85 text-slate-800 shadow-sm dark:bg-slate-800/85 dark:text-slate-100">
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
                  : `${cleanEntities.length} équipement${cleanEntities.length > 1 ? 's' : ''}`}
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
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition active:scale-90 ${
              activeLights.length > 0
                ? 'bg-amber-400/95 text-slate-950 shadow-md'
                : 'bg-slate-900/10 text-slate-600 hover:bg-slate-900/20 dark:bg-white/10 dark:text-slate-300'
            }`}
            aria-label={`Basculer les lumières de ${area.name}`}
          >
            <Lightbulb className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Inline Room Brightness Slider */}
      {activeDimmableLights.length > 0 && (
        <div className="relative mt-4 flex items-center gap-2.5">
          <input
            type="range"
            min={1}
            max={100}
            value={Math.max(1, avgBrightnessPct)}
            onChange={(e) => {
              const pct = Number(e.target.value);
              void Promise.all(
                activeDimmableLights.map((l) =>
                  onCallService('light', 'turn_on', l.entity_id, { brightness_pct: pct }),
                ),
              );
            }}
            className="aura-slider flex-1"
            aria-label={`Luminosité ${area.name}`}
          />
          <span className="w-9 text-right text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
            {avgBrightnessPct}%
          </span>
        </div>
      )}

      {/* Large tactile 2-column control grid (min-h 44px touch targets) */}
      {(inlineButtons.length > 0 || climate || cover || media || lock) && (
        <div className="relative mt-4 grid grid-cols-2 gap-2">
          {inlineButtons.map((btn) => {
            const linked = linkedMap.get(btn.entity_id);
            const customType = preferences[btn.entity_id]?.custom_type ?? '';
            const opening = linked?.openingSensor;
            const isDoorBtn =
              Boolean(opening) && (customType === '' || customType === 'garage');
            const doorOpen = opening?.state === 'on';
            const powerNum = linked?.powerSensor ? Number(linked.powerSensor.state) : NaN;
            const showPower = Number.isFinite(powerNum) && powerNum > 1;
            const batteryNum = linked?.batterySensor ? Number(linked.batterySensor.state) : NaN;
            const lowBatt = Number.isFinite(batteryNum) && batteryNum < 20;

            const on = isDoorBtn ? doorOpen : btn.state === 'on';
            const btnActsAsLight = isEffectiveLight(btn);
            const btnRgb =
              btn.domain === 'light' && on ? extractRgbTuple(btn.attributes.rgb_color) : null;
            const renderBtnIcon = () => {
              const isBtnGarage =
                (isDoorBtn && isGarageEntity(btn, area.name, opening)) ||
                customType === 'garage';
              if (isBtnGarage) {
                return <GarageDoorIcon isOpen={on} size="sm" />;
              }
              if (isDoorBtn) {
                return doorOpen ? (
                  <DoorOpen className="h-4 w-4" />
                ) : (
                  <DoorClosed className="h-4 w-4" />
                );
              }
              switch (customType) {
                case 'light':
                  return <Lightbulb className="h-3.5 w-3.5" />;
                case 'appliance':
                  return <WashingMachine className="h-3.5 w-3.5" />;
                case 'climate':
                  return <Flame className="h-3.5 w-3.5" />;
                case 'fan':
                  return <Fan className="h-3.5 w-3.5" />;
                case 'media':
                  return <Tv className="h-3.5 w-3.5" />;
                case 'console':
                  return <Gamepad2 className="h-3.5 w-3.5" />;
                case 'router':
                  return <Router className="h-3.5 w-3.5" />;
                case 'coffee':
                  return <Coffee className="h-3.5 w-3.5" />;
                case 'charger':
                  return <Zap className="h-3.5 w-3.5" />;
                case 'outlet':
                  return <Plug className="h-3.5 w-3.5" />;
                default:
                  return btnActsAsLight ? (
                    <Lightbulb className="h-3.5 w-3.5" />
                  ) : (
                    <Power className="h-3.5 w-3.5" />
                  );
              }
            };
            return (
              <button
                key={btn.entity_id}
                type="button"
                onClick={() =>
                  void onCallService(
                    btn.domain,
                    btn.domain === 'button' ? 'press' : 'toggle',
                    btn.entity_id,
                  )
                }
                className={`relative flex min-h-[50px] items-center gap-2.5 rounded-2xl border px-3 py-2 text-left text-xs font-semibold transition active:scale-[0.97] ${
                  isDoorBtn
                    ? doorOpen
                      ? 'border-amber-400/70 bg-amber-400/15 text-slate-900 shadow-sm dark:text-white'
                      : 'border-emerald-400/40 bg-emerald-500/10 text-slate-900 dark:text-white'
                    : on
                      ? 'border-amber-300/70 bg-white/95 text-slate-900 shadow-sm dark:border-amber-400/35 dark:bg-slate-800/95 dark:text-white'
                      : 'border-white/60 bg-slate-900/5 text-slate-600 hover:bg-white/75 dark:border-white/10 dark:bg-white/5 dark:text-slate-300'
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                    isDoorBtn
                      ? doorOpen
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                      : on
                        ? 'bg-amber-400/90 text-slate-950'
                        : 'bg-slate-200/80 text-slate-500 dark:bg-slate-700/80 dark:text-slate-300'
                  }`}
                  style={
                    btnRgb
                      ? { backgroundColor: `rgb(${btnRgb[0]}, ${btnRgb[1]}, ${btnRgb[2]})` }
                      : undefined
                  }
                >
                  {renderBtnIcon()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate leading-tight">
                    {shortenName(btn.friendly_name, area.name)}
                  </p>
                  {isDoorBtn ? (
                    <p
                      className={`text-[10px] font-semibold ${
                        doorOpen
                          ? 'text-amber-700 dark:text-amber-300'
                          : 'text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {doorOpen ? 'Ouverte' : 'Fermée'}
                    </p>
                  ) : showPower ? (
                    <p className="text-[10px] font-semibold tabular-nums text-amber-700 dark:text-amber-300">
                      {linked?.powerSensor?.state} {linked?.powerSensor?.unit ?? 'W'}
                    </p>
                  ) : null}
                </div>
                {lowBatt && (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full bg-rose-500"
                    title="Batterie faible"
                  />
                )}
              </button>
            );
          })}

          {climate && (() => {
            const target = clampNumber(climate.attributes.temperature, 10, 30, 20);
            const minT = clampNumber(climate.attributes.min_temp, 5, 18, 12);
            const maxT = clampNumber(climate.attributes.max_temp, 20, 35, 28);
            return (
              <div className="flex min-h-[46px] items-center justify-between gap-1 rounded-2xl border border-white/60 bg-white/80 px-2 dark:border-white/10 dark:bg-slate-800/80">
                <button
                  type="button"
                  onClick={() =>
                    void onCallService('climate', 'set_temperature', climate.entity_id, {
                      temperature: Math.max(minT, Number((target - 0.5).toFixed(1))),
                    })
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900/5 hover:bg-slate-900/15 active:scale-90 dark:bg-white/10"
                  aria-label={`Baisser ${climate.friendly_name}`}
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="text-sm font-semibold tabular-nums">
                  {target.toFixed(1)}°
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void onCallService('climate', 'set_temperature', climate.entity_id, {
                      temperature: Math.min(maxT, Number((target + 0.5).toFixed(1))),
                    })
                  }
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900/5 hover:bg-slate-900/15 active:scale-90 dark:bg-white/10"
                  aria-label={`Augmenter ${climate.friendly_name}`}
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })()}

          {cover && (
            <div className="flex min-h-[46px] items-center justify-between gap-1 rounded-2xl border border-white/60 bg-white/80 px-2 dark:border-white/10 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => void onCallService('cover', 'open_cover', cover.entity_id)}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900/5 hover:bg-slate-900/15 active:scale-90 dark:bg-white/10"
                aria-label={`Ouvrir ${cover.friendly_name}`}
              >
                <ChevronUp className="h-4 w-4" />
              </button>
              <span className="text-xs font-semibold tabular-nums">
                {Math.round(clampNumber(cover.attributes.current_position, 0, 100, 50))}%
              </span>
              <button
                type="button"
                onClick={() => void onCallService('cover', 'close_cover', cover.entity_id)}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900/5 hover:bg-slate-900/15 active:scale-90 dark:bg-white/10"
                aria-label={`Fermer ${cover.friendly_name}`}
              >
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
          )}

          {media && (
            <button
              type="button"
              onClick={() =>
                void onCallService('media_player', 'media_play_pause', media.entity_id)
              }
              className="flex min-h-[46px] items-center gap-2.5 rounded-2xl border border-white/60 bg-white/80 px-3 text-xs font-semibold transition active:scale-[0.97] dark:border-white/10 dark:bg-slate-800/80"
              aria-label={`Lecture/Pause ${media.friendly_name}`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-xl ${
                  media.state === 'playing'
                    ? 'bg-amber-400/90 text-slate-950'
                    : 'bg-slate-200/80 text-slate-600 dark:bg-slate-700 dark:text-slate-200'
                }`}
              >
                {media.state === 'playing' ? (
                  <Pause className="h-3.5 w-3.5" />
                ) : (
                  <Play className="h-3.5 w-3.5 pl-0.5" />
                )}
              </span>
              <span className="truncate">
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
              className={`flex min-h-[46px] items-center gap-2 rounded-2xl border px-3 text-xs font-semibold transition active:scale-[0.97] ${
                lock.state === 'locked'
                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'border-rose-400/40 bg-rose-500/15 text-rose-700 dark:text-rose-300'
              }`}
            >
              {lock.state === 'locked' ? (
                <Lock className="h-4 w-4 shrink-0" />
              ) : (
                <Unlock className="h-4 w-4 shrink-0" />
              )}
              <span className="truncate">
                {lock.state === 'locked' ? 'Verrouillée' : 'Ouverte'}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Bottom metrics + Recharts minimalist sparkline */}
      {(tempSensor || humiditySensor || sparkData.length > 1) && (
        <div className="relative mt-4 flex items-end justify-between gap-4 border-t border-slate-200/50 pt-3 dark:border-white/5">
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
            <div className="h-10 w-24 shrink-0 sm:w-32" aria-hidden="true">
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
      )}
    </motion.article>
  );
}

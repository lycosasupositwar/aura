import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  Activity,
  BatteryLow,
  Check,
  ChevronDown,
  ChevronUp,
  Coffee,
  DoorClosed,
  DoorOpen,
  Droplets,
  EyeOff,
  Fan,
  Flame,
  Gamepad2,
  Home,
  Lightbulb,
  Lock,
  Minus,
  Pause,
  Pin,
  PinOff,
  Play,
  Plug,
  Plus,
  Power,
  Router,
  Shapes,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Sparkles,
  Thermometer,
  Tv,
  Unlock,
  Volume2,
  WashingMachine,
  Wind,
  Zap,
} from 'lucide-react';
import type { EntityPreference, HAEntity } from '../schemas/ha';
import {
  clampNumber,
  cleanDisplayName,
  extractRgbTuple,
  formatTemperature,
  isGarageEntity,
} from '../utils/security';
import type { LinkedSensorInfo } from '../utils/entityLinks';
import { GarageDoorIcon } from './GarageDoorIcon';

interface EntityControlCardProps {
  entity: HAEntity;
  areaName?: string;
  preference?: EntityPreference;
  linked?: LinkedSensorInfo;
  editMode?: boolean;
  onCallService: (
    domain: string,
    service: string,
    entityId: string,
    data?: Record<string, unknown>,
  ) => Promise<void>;
  onOpenLight: (entity: HAEntity) => void;
  onOpenAlarm: (entity: HAEntity) => void;
  onOpenTypePicker: (entity: HAEntity) => void;
  onTogglePin: (entityId: string) => Promise<void>;
  onToggleHide: (entityId: string) => Promise<void>;
}

const ALARM_LABELS: Record<string, string> = {
  disarmed: 'Désarmée',
  armed_home: 'Armée · Maison',
  armed_night: 'Armée · Nuit',
  armed_away: 'Armée · Absent',
  arming: 'Armement…',
  pending: 'Délai…',
  triggered: 'DÉCLENCHÉE',
};

export function EntityControlCard({
  entity,
  areaName,
  preference,
  linked,
  editMode = false,
  onCallService,
  onOpenLight,
  onOpenAlarm,
  onOpenTypePicker,
  onTogglePin,
  onToggleHide,
}: EntityControlCardProps) {
  const [justTriggered, setJustTriggered] = useState(false);

  const isPinned = preference?.pinned ?? false;
  const customType = preference?.custom_type ?? '';
  const actsAsLight = entity.domain === 'light' || customType === 'light';
  const isLightOn = actsAsLight && entity.state === 'on';
  const rgb: [number, number, number] = isLightOn
    ? extractRgbTuple(entity.attributes.rgb_color)
    : [255, 208, 138];
  const brightnessPct = Math.round(
    (clampNumber(entity.attributes.brightness, 0, 255, 200) / 255) * 100,
  );

  const openingSensor = linked?.openingSensor;
  const isLinkedDoor =
    Boolean(openingSensor) &&
    (customType === '' || customType === 'garage') &&
    (entity.domain === 'switch' ||
      entity.domain === 'button' ||
      entity.domain === 'lock' ||
      entity.domain === 'cover');
  const isDoorOpen = openingSensor?.state === 'on';
  const isGarageDoor =
    (isLinkedDoor && isGarageEntity(entity, areaName, openingSensor)) ||
    customType === 'garage';

  const powerValue = linked?.powerSensor ? Number(linked.powerSensor.state) : NaN;
  const hasActivePower = Number.isFinite(powerValue) && powerValue > 5;
  const batteryValue = linked?.batterySensor ? Number(linked.batterySensor.state) : NaN;
  const hasLowBattery = Number.isFinite(batteryValue) && batteryValue < 20;
  const isRunning = linked?.runningSensor?.state === 'on';
  const hasMotion = linked?.motionSensor?.state === 'on';

  const isActive =
    isDoorOpen ||
    entity.state === 'on' ||
    entity.state === 'playing' ||
    entity.state === 'locked' ||
    entity.state === 'heat' ||
    entity.state === 'cooling' ||
    entity.state === 'cleaning' ||
    entity.state === 'mowing';

  const isCycleActive =
    isRunning ||
    ((customType === 'appliance' || customType === 'charger') && entity.state === 'on') ||
    (entity.domain === 'switch' &&
      (hasActivePower ||
        (entity.state === 'on' &&
          /lave|charge|recharge|seche|four|lave_vaisselle|alarme/i.test(entity.entity_id))));

  const triggerAction = async (service: string) => {
    await onCallService(entity.domain, service, entity.entity_id);
    setJustTriggered(true);
    window.setTimeout(() => setJustTriggered(false), 1600);
  };

  const renderPrimaryIcon = () => {
    if (isGarageDoor && isLinkedDoor) {
      return <GarageDoorIcon isOpen={isDoorOpen} isMoving={justTriggered} size="md" />;
    }
    if (isLinkedDoor) {
      return isDoorOpen ? (
        <DoorOpen className="h-5 w-5" />
      ) : (
        <DoorClosed className="h-5 w-5" />
      );
    }
    if (customType) {
      switch (customType) {
        case 'light':
          return <Lightbulb className="h-4 w-4" />;
        case 'appliance':
          return <WashingMachine className="h-4 w-4" />;
        case 'garage':
          return <GarageDoorIcon isOpen={isActive} size="md" />;
        case 'climate':
          return <Flame className="h-4 w-4" />;
        case 'fan':
          return <Fan className="h-4 w-4" />;
        case 'media':
          return <Tv className="h-4 w-4" />;
        case 'console':
          return <Gamepad2 className="h-4 w-4" />;
        case 'router':
          return <Router className="h-4 w-4" />;
        case 'coffee':
          return <Coffee className="h-4 w-4" />;
        case 'charger':
          return <Zap className="h-4 w-4" />;
        case 'outlet':
          return <Plug className="h-4 w-4" />;
      }
    }
    switch (entity.domain) {
      case 'light':
        return <Lightbulb className="h-4 w-4" />;
      case 'climate':
        return <Thermometer className="h-4 w-4" />;
      case 'media_player':
        return <Tv className="h-4 w-4" />;
      case 'fan':
        return <Fan className="h-4 w-4" />;
      case 'lock':
        return entity.state === 'locked' ? (
          <Lock className="h-4 w-4" />
        ) : (
          <Unlock className="h-4 w-4" />
        );
      case 'alarm_control_panel':
        return entity.state === 'triggered' ? (
          <ShieldAlert className="h-4 w-4" />
        ) : entity.state !== 'disarmed' ? (
          <ShieldCheck className="h-4 w-4" />
        ) : (
          <Shield className="h-4 w-4" />
        );
      case 'scene':
      case 'script':
      case 'button':
        return justTriggered ? (
          <Check className="h-4 w-4" />
        ) : (
          <Sparkles className="h-4 w-4" />
        );
      case 'vacuum':
      case 'lawn_mower':
        return <Home className="h-4 w-4" />;
      default:
        return <Power className="h-4 w-4" />;
    }
  };

  const getStatusLabel = (): string => {
    if (isLinkedDoor && openingSensor) {
      if (justTriggered) return 'Actionnement…';
      return isDoorOpen ? 'Ouverte' : 'Fermée';
    }
    if (customType === 'light') {
      if (entity.domain === 'light') {
        return entity.state === 'on' ? `Allumée · ${brightnessPct}%` : 'Éteinte';
      }
      return entity.state === 'on' ? 'Allumée' : 'Éteinte';
    }
    if (customType === 'appliance') {
      return entity.state === 'on' ? 'En marche' : 'Arrêt';
    }
    if (customType === 'charger') {
      return entity.state === 'on' ? 'En charge' : 'Arrêt';
    }
    switch (entity.domain) {
      case 'light':
        return entity.state === 'on' ? `Allumée · ${brightnessPct}%` : 'Éteinte';
      case 'switch':
      case 'input_boolean':
        return entity.state === 'on' ? 'Actif' : 'Arrêt';
      case 'fan':
        return entity.state === 'on'
          ? `${Math.round(clampNumber(entity.attributes.percentage, 0, 100, 100))}%`
          : 'Arrêt';
      case 'climate': {
        const cur = clampNumber(entity.attributes.current_temperature, 0, 45, 20);
        return `Actuelle · ${cur.toFixed(1)}°C`;
      }
      case 'cover': {
        const pos = Math.round(clampNumber(entity.attributes.current_position, 0, 100, 50));
        return pos === 0 ? 'Fermé' : pos === 100 ? 'Ouvert' : `Ouvert · ${pos}%`;
      }
      case 'media_player': {
        const artist =
          typeof entity.attributes.media_artist === 'string'
            ? entity.attributes.media_artist
            : '';
        return entity.state === 'playing'
          ? artist || 'En lecture'
          : entity.state === 'paused'
            ? 'En pause'
            : 'Veille';
      }
      case 'lock':
        return entity.state === 'locked' ? 'Verrouillée' : 'Déverrouillée';
      case 'alarm_control_panel':
        return ALARM_LABELS[entity.state] ?? entity.state;
      case 'scene':
        return justTriggered ? 'Scène activée' : 'Activer la scène';
      case 'script':
        return justTriggered ? 'Script lancé' : 'Lancer le script';
      case 'button':
        return justTriggered ? 'Appuyé !' : 'Appuyer';
      case 'vacuum':
        return entity.state === 'cleaning'
          ? 'Nettoyage…'
          : entity.state === 'docked'
            ? 'Sur base'
            : entity.state;
      case 'lawn_mower':
        return entity.state === 'mowing'
          ? 'Tonte…'
          : entity.state === 'docked'
            ? 'Sur base'
            : entity.state;
      default:
        if (entity.domain === 'sensor' && entity.device_class === 'temperature') {
          return `${formatTemperature(entity.state)}${entity.unit ?? '°C'}`;
        }
        return entity.state;
    }
  };

  const handleHeaderTap = () => {
    if (isLinkedDoor) {
      if (entity.domain === 'button') void triggerAction('press');
      else if (entity.domain === 'switch') void triggerAction('toggle');
      else if (entity.domain === 'cover') {
        void triggerAction(isDoorOpen ? 'close_cover' : 'open_cover');
      } else if (entity.domain === 'lock') {
        void triggerAction(entity.state === 'locked' ? 'unlock' : 'lock');
      }
      return;
    }
    switch (entity.domain) {
      case 'light':
      case 'switch':
      case 'input_boolean':
      case 'remote':
      case 'fan':
        void onCallService(entity.domain, 'toggle', entity.entity_id);
        break;
      case 'lock':
        void onCallService(
          'lock',
          entity.state === 'locked' ? 'unlock' : 'lock',
          entity.entity_id,
        );
        break;
      case 'media_player':
        void onCallService('media_player', 'media_play_pause', entity.entity_id);
        break;
      case 'alarm_control_panel':
        onOpenAlarm(entity);
        break;
      case 'scene':
      case 'script':
      case 'button':
        void triggerAction(entity.domain === 'button' ? 'press' : 'turn_on');
        break;
      default:
        break;
    }
  };

  const hasSensorPills = Boolean(
    linked?.powerSensor ||
      (linked?.tempSensor && entity.domain !== 'climate') ||
      linked?.humiditySensor ||
      linked?.batterySensor ||
      isRunning ||
      hasMotion ||
      linked?.airSensor,
  );

  return (
    <motion.article
      layout
      whileHover={{ y: -2 }}
      className={`glass-card flex flex-col justify-between gap-3.5 p-4 transition-colors ${
        isCycleActive ? 'aura-cycle-pulse' : ''
      } ${
        isLinkedDoor && isDoorOpen
          ? 'border-amber-400/70 dark:border-amber-400/40'
          : isLinkedDoor && !isDoorOpen
            ? 'border-emerald-400/40 dark:border-emerald-400/25'
            : isLightOn
              ? 'border-amber-300/60 dark:border-amber-400/30'
              : ''
      }`}
    >
      {/* Dynamic halo for active lights or open linked doors */}
      {isLinkedDoor && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-30 blur-2xl ${
            isDoorOpen ? 'bg-amber-400' : 'bg-emerald-400'
          }`}
        />
      )}
      {!isLinkedDoor && isLightOn && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full opacity-30 blur-2xl"
          style={{ backgroundColor: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})` }}
        />
      )}

      {/* Top Row */}
      <div className="relative flex items-start justify-between gap-2.5">
        <button
          type="button"
          onClick={handleHeaderTap}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <span
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition active:scale-90 ${
              justTriggered
                ? 'bg-emerald-500 text-white'
                : isLinkedDoor
                  ? isDoorOpen
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                  : isActive
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-200/75 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
            style={
              !isLinkedDoor && isLightOn
                ? {
                    backgroundColor: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`,
                    color: '#0f172a',
                  }
                : undefined
            }
          >
            {renderPrimaryIcon()}
          </span>

          <div className="min-w-0">
            <p className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900 dark:text-white">
              {cleanDisplayName(entity.friendly_name)}
            </p>
            <p
              className={`mt-0.5 truncate text-xs font-medium ${
                isLinkedDoor
                  ? isDoorOpen
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-emerald-700 dark:text-emerald-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {areaName ? `${areaName} · ` : ''}
              {getStatusLabel()}
            </p>
          </div>
        </button>

        {/* Actions (Type picker / Light color picker / Pin / Hide) */}
        <div className="flex shrink-0 items-center gap-0.5">
          {entity.domain === 'light' && (
            <button
              type="button"
              onClick={() => onOpenLight(entity)}
              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-200/70 dark:hover:bg-slate-800"
              title="Couleur & température"
              aria-label={`Réglages avancés ${entity.friendly_name}`}
            >
              <Sliders className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onOpenTypePicker(entity)}
            className={`rounded-lg p-1.5 transition ${
              customType
                ? 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-300'
                : 'text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800'
            }`}
            title="Changer la nature de la carte"
            aria-label={`Changer la nature de ${entity.friendly_name}`}
          >
            <Shapes className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void onTogglePin(entity.entity_id)}
            className={`rounded-lg p-1.5 transition ${
              isPinned
                ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300'
                : 'text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800'
            }`}
            title={isPinned ? 'Retirer de l’accès rapide' : 'Épingler en accès rapide'}
            aria-label={isPinned ? 'Désépingler' : 'Épingler'}
          >
            {isPinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
          </button>
          {editMode && (
            <button
              type="button"
              onClick={() => void onToggleHide(entity.entity_id)}
              className="rounded-lg p-1.5 text-rose-500 transition hover:bg-rose-500/15"
              title="Masquer"
              aria-label={`Masquer ${entity.friendly_name}`}
            >
              <EyeOff className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Animated sectional garage door banner */}
      {isLinkedDoor && isGarageDoor && (
        <div className="relative">
          <GarageDoorIcon isOpen={isDoorOpen} isMoving={justTriggered} size="banner" />
        </div>
      )}

      {/* Explicit big action button for linked dry-contact doors / garage doors */}
      {isLinkedDoor && (
        <button
          type="button"
          onClick={handleHeaderTap}
          className={`relative flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl text-xs font-semibold transition active:scale-[0.97] ${
            justTriggered
              ? 'bg-emerald-500 text-white'
              : isDoorOpen
                ? 'bg-amber-400 text-slate-950 shadow-sm hover:bg-amber-500'
                : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900'
          }`}
        >
          {justTriggered ? (
            <>
              <Check className="h-4 w-4" />
              Commande envoyée
            </>
          ) : isDoorOpen ? (
            <>
              {isGarageDoor ? (
                <GarageDoorIcon isOpen={false} size="sm" />
              ) : (
                <DoorClosed className="h-4 w-4" />
              )}
              Fermer
            </>
          ) : (
            <>
              <DoorOpen className="h-4 w-4" />
              Ouvrir
            </>
          )}
        </button>
      )}

      {/* Universal linked sensor badges (Power, Temp, Humidity, Battery, Cycle, Motion, Air) */}
      {hasSensorPills && (
        <div className="relative flex flex-wrap items-center gap-1.5">
          {linked?.powerSensor && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-amber-800 dark:text-amber-200">
              <Zap className="h-3 w-3" />
              {linked.powerSensor.state} {linked.powerSensor.unit ?? 'W'}
            </span>
          )}
          {linked?.tempSensor && entity.domain !== 'climate' && (
            <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/10 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-orange-800 dark:text-orange-200">
              <Thermometer className="h-3 w-3" />
              {formatTemperature(linked.tempSensor.state)}
              {linked.tempSensor.unit ?? '°C'}
            </span>
          )}
          {linked?.humiditySensor && (
            <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-sky-800 dark:text-sky-200">
              <Droplets className="h-3 w-3" />
              {linked.humiditySensor.state}
              {linked.humiditySensor.unit ?? '%'}
            </span>
          )}
          {isRunning && (
            <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-cyan-800 dark:text-cyan-200">
              <Activity className="h-3 w-3" />
              En cycle
            </span>
          )}
          {hasMotion && (
            <span className="inline-flex items-center gap-1 rounded-full bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800 dark:text-indigo-200">
              <Activity className="h-3 w-3" />
              Mouvement
            </span>
          )}
          {linked?.airSensor && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold tabular-nums text-emerald-800 dark:text-emerald-200">
              <Wind className="h-3 w-3" />
              {linked.airSensor.state} {linked.airSensor.unit ?? ''}
            </span>
          )}
          {linked?.batterySensor && (
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${
                hasLowBattery
                  ? 'bg-rose-500/20 text-rose-700 dark:text-rose-200'
                  : 'bg-slate-900/5 text-slate-600 dark:bg-white/10 dark:text-slate-300'
              }`}
            >
              <BatteryLow className="h-3 w-3" />
              {linked.batterySensor.state}
              {linked.batterySensor.unit ?? '%'}
            </span>
          )}
        </div>
      )}

      {/* Inline domain-specific controls (zero modal needed) */}
      {entity.domain === 'light' && isLightOn && (
        <input
          type="range"
          min={1}
          max={100}
          value={Math.max(1, brightnessPct)}
          onChange={(e) =>
            void onCallService('light', 'turn_on', entity.entity_id, {
              brightness_pct: Number(e.target.value),
            })
          }
          className="aura-slider relative w-full"
          aria-label={`Luminosité ${entity.friendly_name}`}
        />
      )}

      {entity.domain === 'fan' && entity.state === 'on' && (
        <input
          type="range"
          min={10}
          max={100}
          step={5}
          value={Math.round(clampNumber(entity.attributes.percentage, 10, 100, 70))}
          onChange={(e) =>
            void onCallService('fan', 'set_percentage', entity.entity_id, {
              percentage: Number(e.target.value),
            })
          }
          className="aura-slider relative w-full"
          aria-label={`Vitesse ${entity.friendly_name}`}
        />
      )}

      {entity.domain === 'climate' && (() => {
        const target = clampNumber(entity.attributes.temperature, 10, 30, 20);
        const minT = clampNumber(entity.attributes.min_temp, 5, 18, 12);
        const maxT = clampNumber(entity.attributes.max_temp, 20, 35, 28);
        return (
          <div className="relative flex items-center justify-between gap-2 rounded-2xl bg-slate-900/5 px-3 py-2 dark:bg-white/5">
            <button
              type="button"
              onClick={() =>
                void onCallService('climate', 'set_temperature', entity.entity_id, {
                  temperature: Math.max(minT, Number((target - 0.5).toFixed(1))),
                })
              }
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-slate-800 shadow-sm transition active:scale-90 dark:bg-slate-800 dark:text-white"
              aria-label="Baisser la température"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
              {target.toFixed(1)}°C
            </span>
            <button
              type="button"
              onClick={() =>
                void onCallService('climate', 'set_temperature', entity.entity_id, {
                  temperature: Math.min(maxT, Number((target + 0.5).toFixed(1))),
                })
              }
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/80 text-slate-800 shadow-sm transition active:scale-90 dark:bg-slate-800 dark:text-white"
              aria-label="Augmenter la température"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })()}

      {entity.domain === 'cover' && (() => {
        const pos = Math.round(clampNumber(entity.attributes.current_position, 0, 100, 50));
        return (
          <div className="relative flex items-center gap-2">
            <button
              type="button"
              onClick={() => void onCallService('cover', 'open_cover', entity.entity_id)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900/10 transition hover:bg-slate-900/20 active:scale-90 dark:bg-white/10"
              aria-label="Ouvrir"
            >
              <ChevronUp className="h-4 w-4" />
            </button>
            <input
              type="range"
              min={0}
              max={100}
              value={pos}
              onChange={(e) =>
                void onCallService('cover', 'set_cover_position', entity.entity_id, {
                  position: Number(e.target.value),
                })
              }
              className="aura-slider flex-1"
              aria-label={`Position ${entity.friendly_name}`}
            />
            <button
              type="button"
              onClick={() => void onCallService('cover', 'close_cover', entity.entity_id)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-900/10 transition hover:bg-slate-900/20 active:scale-90 dark:bg-white/10"
              aria-label="Fermer"
            >
              <ChevronDown className="h-4 w-4" />
            </button>
          </div>
        );
      })()}

      {entity.domain === 'media_player' && (() => {
        const playing = entity.state === 'playing';
        const vol = Math.round(clampNumber(entity.attributes.volume_level, 0, 1, 0.4) * 100);
        return (
          <div className="relative flex items-center gap-2.5">
            <button
              type="button"
              onClick={() =>
                void onCallService('media_player', 'media_play_pause', entity.entity_id)
              }
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-900 text-white transition active:scale-90 dark:bg-white dark:text-slate-900"
              aria-label={playing ? 'Pause' : 'Lecture'}
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5 pl-0.5" />}
            </button>
            <Volume2 className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            <input
              type="range"
              min={0}
              max={100}
              value={vol}
              onChange={(e) =>
                void onCallService('media_player', 'volume_set', entity.entity_id, {
                  volume_level: Number(e.target.value) / 100,
                })
              }
              className="aura-slider flex-1"
              aria-label={`Volume ${entity.friendly_name}`}
            />
          </div>
        );
      })()}

      {(entity.domain === 'vacuum' || entity.domain === 'lawn_mower') && (
        <div className="relative grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() =>
              void onCallService(
                entity.domain,
                entity.domain === 'vacuum' ? 'start' : 'start_mowing',
                entity.entity_id,
              )
            }
            className="rounded-xl bg-slate-900 py-2 text-xs font-semibold text-white transition active:scale-95 dark:bg-white dark:text-slate-900"
          >
            Démarrer
          </button>
          <button
            type="button"
            onClick={() =>
              void onCallService(
                entity.domain,
                entity.domain === 'vacuum' ? 'return_to_base' : 'dock',
                entity.entity_id,
              )
            }
            className="rounded-xl bg-slate-900/10 py-2 text-xs font-semibold text-slate-700 transition active:scale-95 dark:bg-white/10 dark:text-slate-200"
          >
            Base
          </button>
        </div>
      )}
    </motion.article>
  );
}

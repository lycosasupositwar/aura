import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Bed,
  Car,
  DoorClosed,
  DoorOpen,
  Droplets,
  Laptop,
  LayoutGrid,
  Lightbulb,
  SlidersHorizontal,
  Sofa,
  Thermometer,
  Trees,
  Utensils,
  UtensilsCrossed,
  WashingMachine,
  type LucideIcon,
} from 'lucide-react';
import type { ContextualScore, EntityPreference, HAArea, HAEntity } from '../schemas/ha';
import type { SmartApplianceSummary } from '../utils/appliances';
import type { LinkedSensorInfo } from '../utils/entityLinks';
import { formatTemperature } from '../utils/security';
import { ApplianceCard } from './ApplianceCard';
import { EntityControlCard } from './EntityControlCard';

const UNASSIGNED_ID = '__unassigned__';

interface RoomExplorerProps {
  areas: HAArea[];
  allVisibleEntities: HAEntity[];
  controllableEntities: HAEntity[];
  appliances: SmartApplianceSummary[];
  preferences: Record<string, EntityPreference>;
  scores: ContextualScore[];
  linkedMap: Map<string, LinkedSensorInfo>;
  editMode: boolean;
  onOpenRoomDetail: (area: HAArea) => void;
  onToggleRoomLights: (lights: HAEntity[], turnOn: boolean) => Promise<void>;
  onCallService: (
    domain: string,
    service: string,
    entityId: string,
    data?: Record<string, unknown>,
  ) => Promise<void>;
  onOpenLight: (entity: HAEntity) => void;
  onOpenAlarm: (entity: HAEntity) => void;
  onOpenTypePicker: (entity: HAEntity) => void;
  onOpenApplianceOptions: (appliance: SmartApplianceSummary) => void;
  onTogglePin: (entityId: string) => Promise<void>;
  onToggleHide: (entityId: string) => Promise<void>;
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

export function RoomExplorer({
  areas,
  allVisibleEntities,
  controllableEntities,
  appliances,
  preferences,
  scores,
  linkedMap,
  editMode,
  onOpenRoomDetail,
  onToggleRoomLights,
  onCallService,
  onOpenLight,
  onOpenAlarm,
  onOpenTypePicker,
  onOpenApplianceOptions,
  onTogglePin,
  onToggleHide,
}: RoomExplorerProps) {
  const areaIds = useMemo(() => new Set(areas.map((a) => a.area_id)), [areas]);

  const unassignedEntities = useMemo(
    () =>
      controllableEntities.filter(
        (e) =>
          (!e.area_id || !areaIds.has(e.area_id)) &&
          e.domain !== 'scene' &&
          e.domain !== 'script' &&
          e.domain !== 'button' &&
          e.domain !== 'alarm_control_panel',
      ),
    [controllableEntities, areaIds],
  );

  const unassignedAppliances = useMemo(
    () => appliances.filter((app) => !app.areaId || !areaIds.has(app.areaId)),
    [appliances, areaIds],
  );

  const hasUnassigned = unassignedEntities.length > 0 || unassignedAppliances.length > 0;

  const defaultAreaId = useMemo(() => {
    const byId = new Map(allVisibleEntities.map((e) => [e.entity_id, e]));
    for (const sc of scores) {
      const ent = byId.get(sc.entity_id);
      if (ent && ent.area_id && areaIds.has(ent.area_id)) {
        return ent.area_id;
      }
    }
    const firstActive = areas.find(
      (a) =>
        controllableEntities.some((e) => e.area_id === a.area_id) ||
        appliances.some((app) => app.areaId === a.area_id),
    );
    if (firstActive) return firstActive.area_id;
    if (areas[0]) return areas[0].area_id;
    return UNASSIGNED_ID;
  }, [scores, allVisibleEntities, areaIds, areas, controllableEntities, appliances]);

  const [selectedAreaId, setSelectedAreaId] = useState<string>(defaultAreaId);

  useEffect(() => {
    const validReal = selectedAreaId !== UNASSIGNED_ID && areaIds.has(selectedAreaId);
    const validUnassigned = selectedAreaId === UNASSIGNED_ID && hasUnassigned;
    if (!validReal && !validUnassigned) {
      setSelectedAreaId(defaultAreaId);
    }
  }, [selectedAreaId, areaIds, hasUnassigned, defaultAreaId]);

  const activeArea = useMemo(
    () => (selectedAreaId === UNASSIGNED_ID ? null : areas.find((a) => a.area_id === selectedAreaId) ?? null),
    [areas, selectedAreaId],
  );

  const activeEntities = useMemo(() => {
    if (selectedAreaId === UNASSIGNED_ID) return unassignedEntities;
    return controllableEntities.filter((e) => e.area_id === selectedAreaId);
  }, [selectedAreaId, unassignedEntities, controllableEntities]);

  const activeAppliances = useMemo(() => {
    if (selectedAreaId === UNASSIGNED_ID) return unassignedAppliances;
    return appliances.filter((app) => app.areaId === selectedAreaId);
  }, [selectedAreaId, unassignedAppliances, appliances]);

  // Metrics & lights for the selected real area.
  const activeRoomAllEntities = useMemo(
    () => (activeArea ? allVisibleEntities.filter((e) => e.area_id === activeArea.area_id) : []),
    [activeArea, allVisibleEntities],
  );

  const activeRoomLights = useMemo(
    () =>
      activeRoomAllEntities.filter(
        (e) => e.domain === 'light' || preferences[e.entity_id]?.custom_type === 'light',
      ),
    [activeRoomAllEntities, preferences],
  );

  const activeRoomLightsOn = useMemo(
    () => activeRoomLights.filter((e) => e.state === 'on'),
    [activeRoomLights],
  );

  const activeTemp = useMemo(
    () =>
      activeRoomAllEntities.find(
        (e) => e.domain === 'sensor' && e.device_class === 'temperature',
      ),
    [activeRoomAllEntities],
  );

  const activeHumidity = useMemo(
    () =>
      activeRoomAllEntities.find(
        (e) => e.domain === 'sensor' && e.device_class === 'humidity',
      ),
    [activeRoomAllEntities],
  );

  const activeOpenings = useMemo(
    () =>
      activeRoomAllEntities.filter(
        (e) =>
          e.domain === 'binary_sensor' &&
          (e.device_class === 'window' || e.device_class === 'door') &&
          e.state === 'on',
      ),
    [activeRoomAllEntities],
  );

  if (areas.length === 0 && !hasUnassigned) {
    return null;
  }

  return (
    <section className="space-y-4" aria-label="Pièces de la maison">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
          Pièces
        </h2>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          Accès direct par pièce
        </span>
      </div>

      {/* Horizontal Apple Home-style Room Pills */}
      <div
        role="tablist"
        aria-label="Sélectionner une pièce"
        className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1"
      >
        {areas.map((area) => {
          const Icon = resolveRoomIcon(area);
          const isSelected = selectedAreaId === area.area_id;
          const roomAll = allVisibleEntities.filter((e) => e.area_id === area.area_id);
          const temp = roomAll.find(
            (e) => e.domain === 'sensor' && e.device_class === 'temperature',
          );
          const lightsOnCount = roomAll.filter(
            (e) =>
              (e.domain === 'light' || preferences[e.entity_id]?.custom_type === 'light') &&
              e.state === 'on',
          ).length;

          return (
            <button
              key={area.area_id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => setSelectedAreaId(area.area_id)}
              className={`relative inline-flex shrink-0 items-center gap-2 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition active:scale-95 ${
                isSelected
                  ? 'text-white dark:text-slate-900'
                  : 'glass-pill text-slate-700 hover:bg-white/90 dark:text-slate-200 dark:hover:bg-slate-800/80'
              }`}
            >
              {isSelected && (
                <motion.span
                  layoutId="active-room-pill"
                  transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-2xl bg-slate-900 shadow-md dark:bg-white"
                  aria-hidden="true"
                />
              )}
              <span className="relative flex items-center gap-2">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="whitespace-nowrap">{area.name}</span>
                {temp && (
                  <span
                    className={`text-xs font-medium tabular-nums ${
                      isSelected
                        ? 'text-white/80 dark:text-slate-600'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {formatTemperature(temp.state)}°
                  </span>
                )}
                {lightsOnCount > 0 && (
                  <span
                    className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-400 px-1 text-[10px] font-bold text-slate-950"
                    title={`${lightsOnCount} lumière${lightsOnCount > 1 ? 's' : ''} allumée${lightsOnCount > 1 ? 's' : ''}`}
                  >
                    {lightsOnCount}
                  </span>
                )}
              </span>
            </button>
          );
        })}

        {hasUnassigned && (
          <button
            type="button"
            role="tab"
            aria-selected={selectedAreaId === UNASSIGNED_ID}
            onClick={() => setSelectedAreaId(UNASSIGNED_ID)}
            className={`relative inline-flex shrink-0 items-center gap-2 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition active:scale-95 ${
              selectedAreaId === UNASSIGNED_ID
                ? 'text-white dark:text-slate-900'
                : 'glass-pill text-slate-700 hover:bg-white/90 dark:text-slate-200 dark:hover:bg-slate-800/80'
            }`}
          >
            {selectedAreaId === UNASSIGNED_ID && (
              <motion.span
                layoutId="active-room-pill"
                transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                className="absolute inset-0 rounded-2xl bg-slate-900 shadow-md dark:bg-white"
                aria-hidden="true"
              />
            )}
            <span className="relative flex items-center gap-2">
              <LayoutGrid className="h-4 w-4 shrink-0" />
              <span className="whitespace-nowrap">Autres</span>
              <span
                className={`text-xs font-medium tabular-nums ${
                  selectedAreaId === UNASSIGNED_ID
                    ? 'text-white/80 dark:text-slate-600'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {unassignedEntities.length + unassignedAppliances.length}
              </span>
            </span>
          </button>
        )}
      </div>

      {/* Active room summary strip */}
      {activeArea && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/50 bg-white/45 px-4 py-2.5 backdrop-blur-md dark:border-white/10 dark:bg-slate-900/35">
          <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-700 dark:text-slate-200">
            {activeTemp && (
              <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
                <Thermometer className="h-3.5 w-3.5 text-amber-500" />
                {formatTemperature(activeTemp.state)}
                {activeTemp.unit ?? '°C'}
              </span>
            )}
            {activeHumidity && (
              <span className="inline-flex items-center gap-1 tabular-nums text-slate-600 dark:text-slate-300">
                <Droplets className="h-3.5 w-3.5 text-sky-500" />
                {activeHumidity.state}
                {activeHumidity.unit ?? '%'}
              </span>
            )}
            {activeOpenings.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
                <DoorOpen className="h-3 w-3" />
                {activeOpenings.length} ouvert{activeOpenings.length > 1 ? 's' : ''}
              </span>
            )}
            {!activeTemp && !activeHumidity && activeOpenings.length === 0 && (
              <span className="text-slate-500 dark:text-slate-400">
                {activeEntities.length + activeAppliances.length} équipement
                {activeEntities.length + activeAppliances.length > 1 ? 's' : ''}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {activeRoomLights.length > 0 && (
              <button
                type="button"
                onClick={() =>
                  void onToggleRoomLights(activeRoomLights, activeRoomLightsOn.length === 0)
                }
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition active:scale-95 ${
                  activeRoomLightsOn.length > 0
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'bg-slate-900/5 text-slate-700 hover:bg-slate-900/10 dark:bg-white/10 dark:text-slate-200'
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5" />
                <span>
                  Lumières ({activeRoomLightsOn.length}/{activeRoomLights.length})
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenRoomDetail(activeArea)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900/5 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-900/10 active:scale-95 dark:bg-white/10 dark:text-slate-200"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Détails</span>
            </button>
          </div>
        </div>
      )}

      {/* Direct responsive device grid for the selected room */}
      {activeEntities.length === 0 && activeAppliances.length === 0 ? (
        <div className="glass-card p-6 text-center text-sm text-slate-500 dark:text-slate-400">
          Aucun appareil contrôlable dans cette pièce.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {activeAppliances.map((app) => (
            <ApplianceCard
              key={app.key}
              appliance={app}
              onCallService={onCallService}
              onOpenOptions={onOpenApplianceOptions}
            />
          ))}
          {activeEntities.map((ent) => (
            <EntityControlCard
              key={ent.entity_id}
              entity={ent}
              areaName={activeArea?.name}
              preference={preferences[ent.entity_id]}
              linked={linkedMap.get(ent.entity_id)}
              editMode={editMode}
              onCallService={onCallService}
              onOpenLight={onOpenLight}
              onOpenAlarm={onOpenAlarm}
              onOpenTypePicker={onOpenTypePicker}
              onTogglePin={onTogglePin}
              onToggleHide={onToggleHide}
            />
          ))}
        </div>
      )}
    </section>
  );
}

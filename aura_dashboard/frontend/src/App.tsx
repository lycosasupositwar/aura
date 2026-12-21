import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Lightbulb, LightbulbOff } from 'lucide-react';
import { useHomeAssistant } from './hooks/useHomeAssistant';
import { Header } from './components/Header';
import { NavigationBar, type NavTab, type NavTabOption } from './components/NavigationBar';
import { DynamicCapsules, type CapsuleType } from './components/DynamicCapsules';
import { ScenesBar } from './components/ScenesBar';
import { CapsuleActionDrawer } from './components/CapsuleActionDrawer';
import { EcosystemHub } from './components/EcosystemHub';
import { RoomExplorer } from './components/RoomExplorer';
import { EntityControlCard } from './components/EntityControlCard';
import { RoomDetailModal } from './components/RoomDetailModal';
import { LightControlModal } from './components/LightControlModal';
import { AlarmControlModal } from './components/AlarmControlModal';
import { ApplianceOptionsModal } from './components/ApplianceOptionsModal';
import { AutomationModal } from './components/AutomationModal';
import { AutomationsPanel } from './components/AutomationsPanel';
import { HouseModesBar } from './components/HouseModesBar';
import { AnomalyBanner } from './components/AnomalyBanner';
import { AmbientScreensaver } from './components/AmbientScreensaver';
import { GuestUnlockModal } from './components/GuestUnlockModal';
import { EntityTypeModal } from './components/EntityTypeModal';
import { InboxDrawer } from './components/InboxDrawer';
import { AuroraIntro } from './components/AuroraIntro';
import type { AutomationDraft, HAArea, HAEntity, HouseMode } from './schemas/ha';
import { isGarageEntity, isNoiseEntity, detectConsolePlatform } from './utils/security';
import { buildEntitySensorLinks } from './utils/entityLinks';
import { extractEnergySummary } from './utils/energy';
import { detectAnomalies, type AnomalyAlert } from './utils/anomalies';
import {
  extractSmartAppliances,
  getGroupedApplianceEntityIds,
} from './utils/appliances';

const CONTROLLABLE_DOMAINS = new Set([
  'light',
  'switch',
  'input_boolean',
  'climate',
  'cover',
  'media_player',
  'fan',
  'lock',
  'vacuum',
  'lawn_mower',
  'scene',
  'script',
  'button',
  'remote',
  'alarm_control_panel',
]);

function getAmbientClass(hour: number): string {
  if (hour >= 6 && hour < 11) return 'ambient-morning';
  if (hour >= 11 && hour < 18) return 'ambient-day';
  if (hour >= 18 && hour < 22) return 'ambient-evening';
  return 'ambient-night';
}

export default function App() {
  const ha = useHomeAssistant();

  const [activeTab, setActiveTab] = useState<NavTab>('today');
  const [searchQuery, setSearchQuery] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeCapsule, setActiveCapsule] = useState<CapsuleType | null>(null);
  const [selectedArea, setSelectedArea] = useState<HAArea | null>(null);
  const [selectedLightId, setSelectedLightId] = useState<string | null>(null);
  const [selectedAlarmId, setSelectedAlarmId] = useState<string | null>(null);
  const [selectedApplianceKey, setSelectedApplianceKey] = useState<string | null>(null);
  const [automationDraft, setAutomationDraft] = useState<AutomationDraft | null>(null);
  const [typePickerEntityId, setTypePickerEntityId] = useState<string | null>(null);
  const [replayIntro, setReplayIntro] = useState(false);
  const [screensaverOpen, setScreensaverOpen] = useState(false);
  const [guestUnlockOpen, setGuestUnlockOpen] = useState(false);
  const [dismissedAnomalyIds, setDismissedAnomalyIds] = useState<string[]>([]);
  const [hour, setHour] = useState(() => new Date().getHours());

  useEffect(() => {
    const id = window.setInterval(() => setHour(new Date().getHours()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const isNight = hour >= 20 || hour < 7;
    const shouldDark = ha.theme === 'dark' || (ha.theme === 'auto' && isNight);
    root.classList.toggle('dark', shouldDark);
  }, [ha.theme, hour]);

  // Ambient Kiosk auto-screensaver after configured idle timeout.
  useEffect(() => {
    if (ha.loading || ha.kioskIdleMinutes <= 0 || screensaverOpen) return;
    let timer: number | undefined;
    const resetTimer = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        setScreensaverOpen(true);
      }, ha.kioskIdleMinutes * 60_000);
    };
    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'touchstart',
      'wheel',
    ];
    for (const ev of events) {
      window.addEventListener(ev, resetTimer, { passive: true });
    }
    resetTimer();
    return () => {
      if (timer !== undefined) window.clearTimeout(timer);
      for (const ev of events) {
        window.removeEventListener(ev, resetTimer);
      }
    };
  }, [ha.loading, ha.kioskIdleMinutes, screensaverOpen]);

  const visibleEntities = useMemo(
    () =>
      ha.entities.filter(
        (e) => !ha.preferences[e.entity_id]?.hidden && !isNoiseEntity(e),
      ),
    [ha.entities, ha.preferences],
  );

  const areaNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of ha.areas) map.set(a.area_id, a.name);
    return map;
  }, [ha.areas]);

  // Smart appliances (ConnectLife, Home Connect, LG ThinQ, Miele, etc.)
  // grouped once so their sub-entities never clutter main grids or rooms.
  const appliances = useMemo(
    () => extractSmartAppliances(visibleEntities, ha.preferences),
    [visibleEntities, ha.preferences],
  );

  const applianceMemberIds = useMemo(
    () => getGroupedApplianceEntityIds(appliances),
    [appliances],
  );

  const controllableEntities = useMemo(
    () =>
      visibleEntities.filter((e) => {
        if (!CONTROLLABLE_DOMAINS.has(e.domain)) return false;
        if (applianceMemberIds.has(e.entity_id)) return false;
        if (ha.guestMode) {
          if (e.domain === 'alarm_control_panel' || e.domain === 'lock') return false;
          const areaName = areaNameById.get(e.area_id);
          const customType = ha.preferences[e.entity_id]?.custom_type ?? '';
          if (customType === 'garage' || (customType === '' && isGarageEntity(e, areaName))) {
            return false;
          }
        }
        return true;
      }),
    [visibleEntities, applianceMemberIds, ha.guestMode, ha.preferences, areaNameById],
  );

  // Universal auto-linking engine: pairs actuators with their related sensors
  // (dry-contact door triggers <-> door sensors, plugs <-> power, TRVs <-> temp, etc.)
  const linkedMap = useMemo(
    () => buildEntitySensorLinks(visibleEntities, ha.areas, ha.preferences),
    [visibleEntities, ha.areas, ha.preferences],
  );

  const energySummary = useMemo(
    () => extractEnergySummary(visibleEntities),
    [visibleEntities],
  );

  const activeAnomalies = useMemo(
    () =>
      ha.guestMode
        ? []
        : detectAnomalies(
            visibleEntities,
            ha.areas,
            ha.preferences,
            linkedMap,
            energySummary,
            hour,
          ).filter((a) => !dismissedAnomalyIds.includes(a.id)),
    [
      ha.guestMode,
      visibleEntities,
      ha.areas,
      ha.preferences,
      linkedMap,
      energySummary,
      hour,
      dismissedAnomalyIds,
    ],
  );

  const weatherEntity = useMemo(
    () => visibleEntities.find((e) => e.domain === 'weather'),
    [visibleEntities],
  );

  const persons = useMemo(
    () => visibleEntities.filter((e) => e.domain === 'person'),
    [visibleEntities],
  );

  const alarmEntity = useMemo(
    () => visibleEntities.find((e) => e.domain === 'alarm_control_panel'),
    [visibleEntities],
  );

  const allLights = useMemo(
    () =>
      visibleEntities.filter(
        (e) =>
          e.domain === 'light' || ha.preferences[e.entity_id]?.custom_type === 'light',
      ),
    [visibleEntities, ha.preferences],
  );

  const activeLights = useMemo(
    () => allLights.filter((e) => e.state === 'on'),
    [allLights],
  );

  const climateAndCovers = useMemo(
    () =>
      visibleEntities.filter(
        (e) =>
          e.domain === 'climate' ||
          e.domain === 'cover' ||
          ha.preferences[e.entity_id]?.custom_type === 'climate',
      ),
    [visibleEntities, ha.preferences],
  );

  const scenesAndButtons = useMemo(
    () =>
      visibleEntities.filter(
        (e) =>
          (e.domain === 'scene' || e.domain === 'script' || e.domain === 'button') &&
          !applianceMemberIds.has(e.entity_id),
      ),
    [visibleEntities, applianceMemberIds],
  );

  const actionEntities = useMemo(
    () =>
      visibleEntities.filter(
        (e) =>
          ['scene', 'script', 'button', 'input_boolean', 'switch'].includes(e.domain) &&
          !applianceMemberIds.has(e.entity_id),
      ),
    [visibleEntities, applianceMemberIds],
  );

  const mediaAndHome = useMemo(
    () =>
      visibleEntities.filter((e) => {
        const ct = ha.preferences[e.entity_id]?.custom_type ?? '';
        return (
          ['media_player', 'vacuum', 'lawn_mower', 'fan', 'lock', 'remote'].includes(e.domain) ||
          ct === 'media' ||
          ct === 'fan' ||
          ct === 'console' ||
          detectConsolePlatform(e) !== null
        );
      }),
    [visibleEntities, ha.preferences],
  );

  const openOpenings = useMemo(
    () =>
      visibleEntities.filter(
        (e) =>
          e.domain === 'binary_sensor' &&
          (e.device_class === 'window' || e.device_class === 'door') &&
          e.state === 'on',
      ),
    [visibleEntities],
  );

  const lowBatteries = useMemo(
    () =>
      visibleEntities.filter((e) => {
        if (e.domain !== 'sensor' || e.device_class !== 'battery') return false;
        const val = Number(e.state);
        return Number.isFinite(val) && val < 15;
      }),
    [visibleEntities],
  );

  const activeAppliances = useMemo(
    () =>
      visibleEntities.filter((e) => {
        if (e.state !== 'on') return false;
        const ct = ha.preferences[e.entity_id]?.custom_type ?? '';
        if (ct === 'appliance' || ct === 'charger') return true;
        return (
          e.domain === 'switch' &&
          ct !== 'light' &&
          /lave|charge|recharge|seche|four|lave_vaisselle|alarme/i.test(e.entity_id)
        );
      }),
    [visibleEntities, ha.preferences],
  );

  // Dynamic navigation tabs (only shown when matching devices exist).
  const navTabs = useMemo<NavTabOption[]>(() => {
    const tabs: NavTabOption[] = [{ id: 'today', label: 'Aujourd’hui' }];
    if (allLights.length > 0) {
      tabs.push({ id: 'lights', label: 'Lumières', badge: activeLights.length });
    }
    if (climateAndCovers.length > 0) {
      tabs.push({ id: 'climate_covers', label: 'Climat & Volets' });
    }
    if (actionEntities.length > 0) {
      tabs.push({ id: 'actions', label: 'Boutons & Scènes' });
    }
    if (mediaAndHome.length > 0) {
      tabs.push({ id: 'media', label: 'Média & Gaming' });
    }
    if (controllableEntities.length > 0) {
      tabs.push({ id: 'all', label: 'Tout' });
    }
    return tabs;
  }, [
    allLights.length,
    activeLights.length,
    climateAndCovers.length,
    actionEntities.length,
    mediaAndHome.length,
    controllableEntities.length,
  ]);

  // Instant search across all visible controllable entities.
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return controllableEntities.filter((e) => {
      const areaName = (areaNameById.get(e.area_id) ?? '').toLowerCase();
      return (
        e.friendly_name.toLowerCase().includes(q) ||
        e.entity_id.toLowerCase().includes(q) ||
        e.domain.toLowerCase().includes(q) ||
        areaName.includes(q)
      );
    });
  }, [searchQuery, controllableEntities, areaNameById]);

  // Smart Home Quick Controls: pinned favorites -> learned habits -> auto-selected primary devices
  // so the Home screen is immediately actionable even before habits are learned.
  const homeCommandEntities = useMemo<HAEntity[]>(() => {
    const byId = new Map(visibleEntities.map((e) => [e.entity_id, e]));
    const picked = new Set<string>();
    const list: HAEntity[] = [];

    const push = (ent: HAEntity | undefined) => {
      if (!ent || picked.has(ent.entity_id) || list.length >= 6) return;
      if (ent.domain === 'alarm_control_panel') return;
      picked.add(ent.entity_id);
      list.push(ent);
    };

    const pinnedPrefs = Object.values(ha.preferences)
      .filter((p) => p.pinned && !p.hidden)
      .sort((a, b) => a.sort_order - b.sort_order);
    for (const p of pinnedPrefs) push(byId.get(p.entity_id));

    for (const sc of ha.scores) push(byId.get(sc.entity_id));

    // Auto-fill with the most useful daily controls (linked doors/garages & active lights first).
    const priorities = [
      (e: HAEntity) => Boolean(linkedMap.get(e.entity_id)?.openingSensor),
      (e: HAEntity) => e.domain === 'light' && e.state === 'on',
      (e: HAEntity) => e.domain === 'climate',
      (e: HAEntity) => e.domain === 'cover',
      (e: HAEntity) => e.domain === 'media_player' && e.state === 'playing',
      (e: HAEntity) => e.domain === 'lock',
      (e: HAEntity) => e.domain === 'light',
      (e: HAEntity) => e.domain === 'switch' || e.domain === 'input_boolean',
    ];
    for (const match of priorities) {
      if (list.length >= 6) break;
      for (const e of controllableEntities) {
        if (match(e)) push(e);
        if (list.length >= 6) break;
      }
    }

    return list;
  }, [visibleEntities, controllableEntities, linkedMap, ha.preferences, ha.scores]);

  const selectedAppliance = useMemo(
    () =>
      selectedApplianceKey
        ? appliances.find((a) => a.key === selectedApplianceKey) ?? null
        : null,
    [appliances, selectedApplianceKey],
  );

  const selectedLight = useMemo<HAEntity | null>(
    () =>
      selectedLightId
        ? ha.entities.find((e) => e.entity_id === selectedLightId) ?? null
        : null,
    [ha.entities, selectedLightId],
  );

  const selectedAlarm = useMemo<HAEntity | null>(
    () =>
      selectedAlarmId
        ? ha.entities.find((e) => e.entity_id === selectedAlarmId) ?? null
        : null,
    [ha.entities, selectedAlarmId],
  );

  const typePickerEntity = useMemo<HAEntity | null>(
    () =>
      typePickerEntityId
        ? ha.entities.find((e) => e.entity_id === typePickerEntityId) ?? null
        : null,
    [ha.entities, typePickerEntityId],
  );

  const selectedAreaEntities = useMemo(
    () =>
      selectedArea
        ? visibleEntities.filter((e) => e.area_id === selectedArea.area_id)
        : [],
    [selectedArea, visibleEntities],
  );

  const handleToggleRoomLights = async (lights: HAEntity[], turnOn: boolean) => {
    const service = turnOn ? 'turn_on' : 'turn_off';
    await Promise.all(lights.map((l) => ha.callService(l.domain, service, l.entity_id)));
  };

  const handleSelectHouseMode = async (mode: HouseMode): Promise<string | null> => {
    await ha.setHouseMode(mode);
    const activeLightTargets = visibleEntities.filter(
      (e) =>
        (e.domain === 'light' || ha.preferences[e.entity_id]?.custom_type === 'light') &&
        e.state === 'on',
    );
    const climates = visibleEntities.filter((e) => e.domain === 'climate');

    if (mode === 'home') {
      return 'Mode Maison activé';
    }

    if (mode === 'away' || mode === 'vacation') {
      await Promise.all(
        activeLightTargets.map((l) => ha.callService(l.domain, 'turn_off', l.entity_id)),
      );
      if (climates.length > 0) {
        const ecoTemp = mode === 'vacation' ? 15 : 17;
        await Promise.all(
          climates.map((c) =>
            ha.callService('climate', 'set_temperature', c.entity_id, {
              temperature: ecoTemp,
            }),
          ),
        );
      }
      if (alarmEntity && alarmEntity.state === 'disarmed') {
        setSelectedAlarmId(alarmEntity.entity_id);
      }
      return mode === 'vacation'
        ? `${activeLightTargets.length} lumière(s) coupée(s) · Éco 15.0°`
        : `${activeLightTargets.length} lumière(s) coupée(s) · Éco 17.0°`;
    }

    // mode === 'night'
    await Promise.all(
      activeLightTargets.map((l) => ha.callService(l.domain, 'turn_off', l.entity_id)),
    );
    if (alarmEntity && alarmEntity.state === 'disarmed') {
      setSelectedAlarmId(alarmEntity.entity_id);
    }
    return `Mode Nuit · ${activeLightTargets.length} lumière(s) coupée(s)`;
  };

  const handleFixAnomaly = async (alert: AnomalyAlert) => {
    if (!alert.targetEntities || alert.targetEntities.length === 0) return;
    await Promise.all(
      alert.targetEntities.map((t) =>
        ha.callService(t.domain, t.service, t.entityId, t.data),
      ),
    );
    setDismissedAnomalyIds((prev) => [...prev, alert.id]);
  };

  const handleExitGuestMode = () => {
    if (ha.guestPinConfigured) {
      setGuestUnlockOpen(true);
    } else {
      void ha.setGuestMode(false);
    }
  };

  const renderControlGrid = (list: HAEntity[], emptyMessage: string) => {
    if (list.length === 0) {
      return (
        <div className="glass-card p-8 text-center text-sm text-slate-500 dark:text-slate-400">
          {emptyMessage}
        </div>
      );
    }
    return (
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {list.map((ent) => (
          <EntityControlCard
            key={ent.entity_id}
            entity={ent}
            areaName={areaNameById.get(ent.area_id)}
            preference={ha.preferences[ent.entity_id]}
            linked={linkedMap.get(ent.entity_id)}
            editMode={editMode}
            onCallService={ha.callService}
            onOpenLight={(e) => setSelectedLightId(e.entity_id)}
            onOpenAlarm={(e) => setSelectedAlarmId(e.entity_id)}
            onOpenTypePicker={(e) => setTypePickerEntityId(e.entity_id)}
            onTogglePin={ha.togglePin}
            onToggleHide={ha.toggleHide}
          />
        ))}
      </div>
    );
  };

  if (ha.loading) {
    return (
      <div className="ambient-day flex min-h-screen items-center justify-center">
        <div className="glass-pill flex items-center gap-3 px-5 py-3 text-sm font-medium text-slate-600 dark:text-slate-300">
          <span className="h-2.5 w-2.5 animate-ping rounded-full bg-amber-400" />
          Chargement d’Aura Dashboard…
        </div>
      </div>
    );
  }

  const isSearching = searchQuery.trim() !== '';

  return (
    <div className={`${getAmbientClass(hour)} min-h-screen transition-all duration-700`}>
      <motion.main
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 lg:px-10 lg:py-8"
      >
        <Header
          weatherEntity={weatherEntity}
          persons={persons}
          demoMode={ha.demoMode}
          connected={ha.connected}
          pendingInboxCount={ha.inbox.length}
          editMode={ha.guestMode ? false : editMode}
          guestMode={ha.guestMode}
          onToggleEditMode={() => setEditMode((v) => !v)}
          onOpenSettings={() => setSettingsOpen(true)}
          onEnterScreensaver={() => setScreensaverOpen(true)}
          onExitGuestMode={handleExitGuestMode}
        />

        <NavigationBar
          tabs={navTabs}
          activeTab={activeTab}
          searchQuery={searchQuery}
          onSelectTab={setActiveTab}
          onSearchChange={setSearchQuery}
        />

        {ha.error && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-300/60 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200"
          >
            {ha.error}
          </div>
        )}

        {isSearching ? (
          <section className="space-y-3" aria-label="Résultats de recherche">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Résultats pour « {searchQuery.trim()} »
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {searchResults.length} appareil{searchResults.length > 1 ? 's' : ''}
              </span>
            </div>
            {renderControlGrid(searchResults, 'Aucun appareil ne correspond à votre recherche.')}
          </section>
        ) : activeTab === 'today' ? (
          <>
            {!ha.guestMode && (
              <HouseModesBar
                activeMode={ha.houseMode}
                onSelectMode={handleSelectHouseMode}
              />
            )}

            <AnomalyBanner
              alerts={activeAnomalies}
              onFix={handleFixAnomaly}
              onDismiss={(id) => setDismissedAnomalyIds((prev) => [...prev, id])}
            />

            <DynamicCapsules
              alarmEntity={ha.guestMode ? undefined : alarmEntity}
              activeLights={activeLights}
              openOpenings={openOpenings}
              lowBatteries={ha.guestMode ? [] : lowBatteries}
              activeAppliances={activeAppliances}
              pendingInbox={ha.guestMode ? [] : ha.inbox}
              onOpenAlarm={(entity) => setSelectedAlarmId(entity.entity_id)}
              onSelectCapsule={setActiveCapsule}
              onOpenInbox={() => setSettingsOpen(true)}
            />

            <ScenesBar entities={scenesAndButtons} onCallService={ha.callService} />

            {!ha.guestMode && (
              <EcosystemHub
                ecosystem={ha.ecosystem}
                entities={visibleEntities}
                preferences={ha.preferences}
                appliances={appliances}
                linkedMap={linkedMap}
                demoMode={ha.demoMode}
                onOpenAlarm={(entity) => setSelectedAlarmId(entity.entity_id)}
                onOpenApplianceOptions={(app) => setSelectedApplianceKey(app.key)}
                onCallService={ha.callService}
              />
            )}

            {homeCommandEntities.length > 0 && (
              <section className="space-y-3" aria-label="Commandes rapides">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                      Commandes rapides
                    </h2>
                    <button
                      type="button"
                      onClick={() => setSettingsOpen(true)}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold transition hover:opacity-90 ${
                        ha.learning.equilibrium_reached
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300'
                      }`}
                    >
                      {ha.learning.equilibrium_reached
                        ? 'Équilibré'
                        : `Apprentissage · J${Math.max(1, Math.min(ha.learning.days_elapsed, ha.learning.target_days))}/${ha.learning.target_days}`}
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('all')}
                    className="shrink-0 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-300"
                  >
                    Tout voir →
                  </button>
                </div>
                {renderControlGrid(homeCommandEntities, '')}
              </section>
            )}

            <RoomExplorer
              areas={ha.areas}
              allVisibleEntities={visibleEntities}
              controllableEntities={controllableEntities}
              appliances={appliances}
              preferences={ha.preferences}
              scores={ha.scores}
              linkedMap={linkedMap}
              editMode={editMode}
              onOpenRoomDetail={setSelectedArea}
              onToggleRoomLights={handleToggleRoomLights}
              onCallService={ha.callService}
              onOpenLight={(e) => setSelectedLightId(e.entity_id)}
              onOpenAlarm={(e) => setSelectedAlarmId(e.entity_id)}
              onOpenTypePicker={(e) => setTypePickerEntityId(e.entity_id)}
              onOpenApplianceOptions={(app) => setSelectedApplianceKey(app.key)}
              onTogglePin={ha.togglePin}
              onToggleHide={ha.toggleHide}
            />

            {!ha.guestMode && (
              <AutomationsPanel
                suggestions={ha.automationSuggestions}
                automations={ha.automations}
                entities={controllableEntities}
                onOpenDraft={setAutomationDraft}
                onToggleEnabled={(auto) =>
                  ha.saveAutomation({
                    id: auto.id,
                    alias: auto.alias,
                    entity_id: auto.entity_id,
                    action_type: auto.action_type,
                    trigger_time: auto.trigger_time,
                    weekdays: auto.weekdays,
                    only_if_home: auto.only_if_home,
                    enabled: !auto.enabled,
                    source_key: auto.source_key,
                  }).then(() => undefined)
                }
                onDismissSuggestion={ha.dismissSuggestion}
              />
            )}
          </>
        ) : activeTab === 'lights' ? (
          <section className="space-y-4" aria-label="Toutes les lumières">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                Lumières ({activeLights.length}/{allLights.length} allumées)
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleRoomLights(allLights, true)}
                  className="glass-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-amber-700 transition hover:bg-amber-50 dark:text-amber-300"
                >
                  <Lightbulb className="h-3.5 w-3.5" />
                  Tout allumer
                </button>
                <button
                  type="button"
                  onClick={() => void handleToggleRoomLights(allLights, false)}
                  className="glass-pill inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-white dark:text-slate-200"
                >
                  <LightbulbOff className="h-3.5 w-3.5" />
                  Tout éteindre
                </button>
              </div>
            </div>
            {renderControlGrid(allLights, 'Aucune lumière détectée.')}
          </section>
        ) : activeTab === 'climate_covers' ? (
          <section className="space-y-4" aria-label="Climat et volets">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Climat & Volets
            </h2>
            {renderControlGrid(climateAndCovers, 'Aucun thermostat ni volet détecté.')}
          </section>
        ) : activeTab === 'actions' ? (
          <section className="space-y-4" aria-label="Boutons, scènes et interrupteurs">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Boutons, scènes & interrupteurs
            </h2>
            {renderControlGrid(actionEntities, 'Aucun bouton, scène ou interrupteur détecté.')}
          </section>
        ) : activeTab === 'media' ? (
          <section className="space-y-4" aria-label="Média, gaming et robots">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Média, gaming, robots, ventilateurs & serrures
            </h2>
            {renderControlGrid(mediaAndHome, 'Aucun équipement média ou gaming détecté.')}
          </section>
        ) : (
          <section className="space-y-4" aria-label="Tous les appareils">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Tous les contrôles ({controllableEntities.length})
            </h2>
            {renderControlGrid(controllableEntities, 'Aucun équipement contrôlable détecté.')}
          </section>
        )}
      </motion.main>

      <CapsuleActionDrawer
        activeCapsule={activeCapsule}
        activeLights={activeLights}
        openOpenings={openOpenings}
        lowBatteries={lowBatteries}
        activeAppliances={activeAppliances}
        onClose={() => setActiveCapsule(null)}
        onCallService={ha.callService}
      />

      <RoomDetailModal
        area={selectedArea}
        entities={selectedAreaEntities}
        onClose={() => setSelectedArea(null)}
        onOpenLight={(entity) => setSelectedLightId(entity.entity_id)}
        onCallService={ha.callService}
      />

      <LightControlModal
        entity={selectedLight}
        onClose={() => setSelectedLightId(null)}
        onCallService={ha.callService}
      />

      <AlarmControlModal
        entity={selectedAlarm}
        onClose={() => setSelectedAlarmId(null)}
        onCallService={ha.callService}
      />

      <ApplianceOptionsModal
        appliance={selectedAppliance}
        onClose={() => setSelectedApplianceKey(null)}
        onCallService={ha.callService}
      />

      <AutomationModal
        draft={automationDraft}
        entities={controllableEntities}
        onSave={ha.saveAutomation}
        onDelete={ha.deleteAutomation}
        onClose={() => setAutomationDraft(null)}
      />

      <EntityTypeModal
        entity={typePickerEntity}
        currentType={
          typePickerEntity
            ? ha.preferences[typePickerEntity.entity_id]?.custom_type ?? ''
            : ''
        }
        linked={
          typePickerEntity ? linkedMap.get(typePickerEntity.entity_id) : undefined
        }
        onSelect={ha.setCustomType}
        onClose={() => setTypePickerEntityId(null)}
      />

      <InboxDrawer
        open={settingsOpen && !ha.guestMode}
        inbox={ha.inbox}
        quarantinedCount={ha.quarantinedCount}
        learning={ha.learning}
        panelPath={ha.panelPath}
        theme={ha.theme}
        editMode={editMode}
        kioskIdleMinutes={ha.kioskIdleMinutes}
        guestMode={ha.guestMode}
        guestPinConfigured={ha.guestPinConfigured}
        onClose={() => setSettingsOpen(false)}
        onThemeChange={ha.setTheme}
        onToggleEditMode={() => setEditMode((v) => !v)}
        onKioskIdleChange={ha.setKioskIdleMinutes}
        onEnterScreensaver={() => setScreensaverOpen(true)}
        onActivateGuestMode={async () => {
          setEditMode(false);
          await ha.setGuestMode(true);
        }}
        onSaveGuestPin={ha.setGuestPin}
        onInboxAction={ha.handleInboxAction}
        onResetLearning={ha.resetLearning}
        onReplayIntro={() => {
          setSettingsOpen(false);
          setReplayIntro(true);
        }}
      />

      <AmbientScreensaver
        open={screensaverOpen}
        weatherEntity={weatherEntity}
        energySummary={energySummary}
        topAlert={activeAnomalies[0]}
        onWake={() => setScreensaverOpen(false)}
      />

      <GuestUnlockModal
        open={guestUnlockOpen}
        onUnlock={ha.unlockGuestMode}
        onClose={() => setGuestUnlockOpen(false)}
      />

      {(!ha.introSeen || replayIntro) && (
        <AuroraIntro
          onComplete={() => {
            setReplayIntro(false);
            void ha.markIntroSeen();
          }}
        />
      )}
    </div>
  );
}

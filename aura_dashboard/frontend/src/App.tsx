import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { useHomeAssistant } from './hooks/useHomeAssistant';
import { Header } from './components/Header';
import { DynamicCapsules, type CapsuleType } from './components/DynamicCapsules';
import { CapsuleActionDrawer } from './components/CapsuleActionDrawer';
import { QuickAccessSection, type QuickAccessItem } from './components/QuickAccessSection';
import { BentoRoomCard } from './components/BentoRoomCard';
import { RoomDetailModal } from './components/RoomDetailModal';
import { LightControlModal } from './components/LightControlModal';
import { AlarmControlModal } from './components/AlarmControlModal';
import { EcosystemHub } from './components/EcosystemHub';
import { InboxDrawer } from './components/InboxDrawer';
import type { HAArea, HAEntity } from './schemas/ha';

function getAmbientClass(hour: number): string {
  if (hour >= 6 && hour < 11) return 'ambient-morning';
  if (hour >= 11 && hour < 18) return 'ambient-day';
  if (hour >= 18 && hour < 22) return 'ambient-evening';
  return 'ambient-night';
}

export default function App() {
  const ha = useHomeAssistant();

  const [editMode, setEditMode] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activeCapsule, setActiveCapsule] = useState<CapsuleType | null>(null);
  const [selectedArea, setSelectedArea] = useState<HAArea | null>(null);
  const [selectedLightId, setSelectedLightId] = useState<string | null>(null);
  const [selectedAlarmId, setSelectedAlarmId] = useState<string | null>(null);
  const [hour, setHour] = useState(() => new Date().getHours());

  useEffect(() => {
    const id = window.setInterval(() => setHour(new Date().getHours()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  // Apply light/dark/auto class on <html>
  useEffect(() => {
    const root = document.documentElement;
    const isNight = hour >= 20 || hour < 7;
    const shouldDark =
      ha.theme === 'dark' || (ha.theme === 'auto' && isNight);
    root.classList.toggle('dark', shouldDark);
  }, [ha.theme, hour]);

  const visibleEntities = useMemo(
    () => ha.entities.filter((e) => !ha.preferences[e.entity_id]?.hidden),
    [ha.entities, ha.preferences],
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

  const selectedAlarm = useMemo<HAEntity | null>(
    () =>
      selectedAlarmId
        ? ha.entities.find((e) => e.entity_id === selectedAlarmId) ?? null
        : null,
    [ha.entities, selectedAlarmId],
  );

  const activeLights = useMemo(
    () => visibleEntities.filter((e) => e.domain === 'light' && e.state === 'on'),
    [visibleEntities],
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
      visibleEntities.filter(
        (e) =>
          e.domain === 'switch' &&
          e.state === 'on' &&
          /lave|charge|recharge|seche|four|lave_vaisselle|alarme/i.test(e.entity_id),
      ),
    [visibleEntities],
  );

  // Quick Access: pinned favorites first (stable muscle memory), then contextual SQLite scores.
  const quickAccessItems = useMemo<QuickAccessItem[]>(() => {
    const controllable = new Set([
      'light',
      'switch',
      'climate',
      'lock',
      'media_player',
      'fan',
      'scene',
      'script',
    ]);
    const byId = new Map(visibleEntities.map((e) => [e.entity_id, e]));
    const picked = new Set<string>();
    const list: QuickAccessItem[] = [];

    const pinnedPrefs = Object.values(ha.preferences)
      .filter((p) => p.pinned && !p.hidden)
      .sort((a, b) => a.sort_order - b.sort_order);

    for (const p of pinnedPrefs) {
      const ent = byId.get(p.entity_id);
      if (ent && controllable.has(ent.domain) && !picked.has(ent.entity_id)) {
        picked.add(ent.entity_id);
        list.push({ entity: ent, pinned: true, reason: 'pinned' });
      }
    }

    for (const sc of ha.scores) {
      if (list.length >= 6) break;
      const ent = byId.get(sc.entity_id);
      if (ent && controllable.has(ent.domain) && !picked.has(ent.entity_id)) {
        picked.add(ent.entity_id);
        list.push({ entity: ent, pinned: false, reason: 'habit' });
      }
    }

    return list;
  }, [visibleEntities, ha.preferences, ha.scores]);

  // Adaptive Bento Grid spans (stable order preserving muscle memory).
  const bentoRooms = useMemo(() => {
    return ha.areas.map((area, index) => {
      const roomEntities = visibleEntities.filter((e) => e.area_id === area.area_id);
      const isRich = roomEntities.length >= 5 || index === 0;
      const spanClass = isRich
        ? 'md:col-span-2 lg:col-span-2'
        : 'md:col-span-1 lg:col-span-1';
      return { area, roomEntities, spanClass };
    });
  }, [ha.areas, visibleEntities]);

  const selectedLight = useMemo<HAEntity | null>(
    () =>
      selectedLightId
        ? ha.entities.find((e) => e.entity_id === selectedLightId) ?? null
        : null,
    [ha.entities, selectedLightId],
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
    await Promise.all(lights.map((l) => ha.callService('light', service, l.entity_id)));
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

  return (
    <div className={`${getAmbientClass(hour)} min-h-screen transition-all duration-700`}>
      <motion.main
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: 'easeOut' }}
        className="mx-auto max-w-7xl space-y-7 px-4 py-6 sm:px-6 lg:px-10 lg:py-8"
      >
        <Header
          weatherEntity={weatherEntity}
          persons={persons}
          demoMode={ha.demoMode}
          connected={ha.connected}
          pendingInboxCount={ha.inbox.length}
          editMode={editMode}
          onToggleEditMode={() => setEditMode((v) => !v)}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        {ha.error && (
          <div
            role="alert"
            className="rounded-2xl border border-rose-300/60 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-200"
          >
            {ha.error}
          </div>
        )}

        <DynamicCapsules
          alarmEntity={alarmEntity}
          activeLights={activeLights}
          openOpenings={openOpenings}
          lowBatteries={lowBatteries}
          activeAppliances={activeAppliances}
          pendingInbox={ha.inbox}
          onOpenAlarm={(entity) => setSelectedAlarmId(entity.entity_id)}
          onSelectCapsule={setActiveCapsule}
          onOpenInbox={() => setSettingsOpen(true)}
        />

        <EcosystemHub
          ecosystem={ha.ecosystem}
          entities={visibleEntities}
          demoMode={ha.demoMode}
          onOpenAlarm={(entity) => setSelectedAlarmId(entity.entity_id)}
          onCallService={ha.callService}
        />

        <QuickAccessSection
          items={quickAccessItems}
          preferences={ha.preferences}
          editMode={editMode}
          onCallService={ha.callService}
          onOpenLight={(entity) => setSelectedLightId(entity.entity_id)}
          onTogglePin={ha.togglePin}
          onToggleHide={ha.toggleHide}
        />

        <section className="space-y-3" aria-label="Pièces de la maison">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Pièces
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {bentoRooms.length} espaces
            </span>
          </div>

          <div className="grid grid-flow-dense grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {bentoRooms.map(({ area, roomEntities, spanClass }) => (
              <BentoRoomCard
                key={area.area_id}
                area={area}
                entities={roomEntities}
                spanClass={spanClass}
                onOpenRoom={setSelectedArea}
                onToggleRoomLights={handleToggleRoomLights}
              />
            ))}
          </div>
        </section>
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

      <InboxDrawer
        open={settingsOpen}
        inbox={ha.inbox}
        quarantinedCount={ha.quarantinedCount}
        theme={ha.theme}
        editMode={editMode}
        onClose={() => setSettingsOpen(false)}
        onThemeChange={ha.setTheme}
        onToggleEditMode={() => setEditMode((v) => !v)}
        onInboxAction={ha.handleInboxAction}
        onResetLearning={ha.resetLearning}
      />
    </div>
  );
}

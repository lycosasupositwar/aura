import { motion } from 'framer-motion';
import {
  Camera,
  ExternalLink,
  Network,
  Puzzle,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sun,
  Zap,
} from 'lucide-react';
import { Area, AreaChart, ResponsiveContainer } from 'recharts';
import type { EcosystemProfile, HAEntity } from '../schemas/ha';
import { sanitizeSafeUrl } from '../utils/security';

interface EcosystemHubProps {
  ecosystem: EcosystemProfile;
  entities: HAEntity[];
  demoMode: boolean;
  onOpenAlarm: (entity: HAEntity) => void;
  onCallService: (
    domain: string,
    service: string,
    entityId: string,
    data?: Record<string, unknown>,
  ) => Promise<void>;
}

const ALARM_SHORT_LABEL: Record<string, string> = {
  disarmed: 'Désarmée',
  armed_home: 'Armée · Maison',
  armed_night: 'Armée · Nuit',
  armed_away: 'Armée · Absent',
  arming: 'Armement…',
  pending: 'Délai…',
  triggered: 'DÉCLENCHÉE',
};

export function EcosystemHub({
  ecosystem,
  entities,
  demoMode,
  onOpenAlarm,
  onCallService,
}: EcosystemHubProps) {
  const { capabilities, detected_modules } = ecosystem;

  const alarmEntity = entities.find((e) => e.domain === 'alarm_control_panel');
  const powerSensor = entities.find(
    (e) =>
      e.domain === 'sensor' &&
      e.device_class === 'power' &&
      !/solaire|solar|pv_/i.test(e.entity_id),
  );
  const solarSensor = entities.find(
    (e) =>
      e.domain === 'sensor' &&
      (e.device_class === 'power' || e.device_class === 'energy') &&
      /solaire|solar|pv_|photovolt/i.test(e.entity_id),
  );
  const netSwitch = entities.find(
    (e) =>
      e.domain === 'switch' &&
      /(adguard|pi_hole|pihole).*protect|adguard|pihole/i.test(e.entity_id),
  );
  const netBlockSensor = entities.find(
    (e) =>
      e.domain === 'sensor' &&
      /(adguard|pi_hole|pihole)/i.test(e.entity_id) &&
      (e.unit === '%' || /blocage|blocked|percent/i.test(e.entity_id)),
  );
  const cameras = entities.filter((e) => e.domain === 'camera').slice(0, 2);

  const hasCards =
    (capabilities.has_alarm && Boolean(alarmEntity)) ||
    (capabilities.has_energy && (Boolean(powerSensor) || Boolean(solarSensor))) ||
    (capabilities.has_network_protection && Boolean(netSwitch)) ||
    (capabilities.has_cameras && cameras.length > 0);

  if (!hasCards && detected_modules.length === 0) {
    return null;
  }

  const powerSpark =
    powerSensor?.sparkline?.map((v, i) => ({ i, v })) ??
    solarSensor?.sparkline?.map((v, i) => ({ i, v })) ??
    [];

  const netActive = netSwitch?.state === 'on';
  const alarmTriggered = alarmEntity?.state === 'triggered';
  const alarmArmed =
    alarmEntity !== undefined &&
    alarmEntity.state !== 'disarmed' &&
    alarmEntity.state !== 'unknown';

  return (
    <section className="space-y-4" aria-label="Écosystème adaptatif">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Puzzle className="h-4 w-4 text-indigo-500" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Écosystème détecté
          </h2>
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {detected_modules.length} module{detected_modules.length > 1 ? 's' : ''} actif
          {detected_modules.length > 1 ? 's' : ''}
        </span>
      </div>

      {hasCards && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {/* Alarmo / Alarm Control Panel */}
          {capabilities.has_alarm && alarmEntity && (
            <motion.button
              type="button"
              layout
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onOpenAlarm(alarmEntity)}
              className={`glass-card flex min-h-[126px] flex-col justify-between p-4 text-left transition ${
                alarmTriggered
                  ? 'border-rose-400/70 aura-cycle-pulse'
                  : alarmArmed
                    ? 'border-amber-300/60 dark:border-amber-400/30'
                    : ''
              }`}
            >
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-25 blur-3xl ${
                  alarmTriggered
                    ? 'bg-rose-500'
                    : alarmArmed
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                }`}
              />
              <div className="relative flex items-center justify-between">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-2xl ${
                    alarmTriggered
                      ? 'bg-rose-500/20 text-rose-600 dark:text-rose-300'
                      : alarmArmed
                        ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                        : 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                  }`}
                >
                  {alarmTriggered ? (
                    <ShieldAlert className="h-5 w-5" />
                  ) : alarmArmed ? (
                    <ShieldCheck className="h-5 w-5" />
                  ) : (
                    <Shield className="h-5 w-5" />
                  )}
                </span>
                <span className="rounded-full bg-slate-900/5 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:bg-white/10 dark:text-slate-300">
                  Sécurité
                </span>
              </div>
              <div className="relative mt-4">
                <p className="text-base font-semibold text-slate-900 dark:text-white">
                  {alarmEntity.friendly_name}
                </p>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  {ALARM_SHORT_LABEL[alarmEntity.state] ?? alarmEntity.state}
                </p>
              </div>
            </motion.button>
          )}

          {/* Energy & Solar */}
          {capabilities.has_energy && (powerSensor || solarSensor) && (
            <motion.article
              layout
              whileHover={{ y: -2 }}
              className="glass-card flex min-h-[126px] flex-col justify-between p-4"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-amber-400 opacity-20 blur-3xl"
              />
              <div className="relative flex items-center justify-between">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-300">
                  <Zap className="h-5 w-5" />
                </span>
                {solarSensor && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    <Sun className="h-3 w-3" />
                    {solarSensor.state} {solarSensor.unit ?? 'W'}
                  </span>
                )}
              </div>

              <div className="relative mt-4 flex items-end justify-between gap-2">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {powerSensor ? 'Consommation' : 'Production solaire'}
                  </p>
                  <p className="text-2xl font-semibold tabular-nums text-slate-900 dark:text-white">
                    {powerSensor?.state ?? solarSensor?.state}
                    <span className="ml-1 text-xs font-normal text-slate-500">
                      {powerSensor?.unit ?? solarSensor?.unit ?? 'W'}
                    </span>
                  </p>
                </div>

                {powerSpark.length > 1 && (
                  <div className="h-11 w-24 shrink-0" aria-hidden="true">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={powerSpark} margin={{ top: 2, right: 2, bottom: 0, left: 2 }}>
                        <Area
                          type="monotone"
                          dataKey="v"
                          stroke="#f59e0b"
                          strokeWidth={2}
                          fill="#f59e0b"
                          fillOpacity={0.2}
                          dot={false}
                          isAnimationActive={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </motion.article>
          )}

          {/* Network Protection (AdGuard / Pi-hole) */}
          {capabilities.has_network_protection && netSwitch && (
            <motion.button
              type="button"
              layout
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => void onCallService('switch', 'toggle', netSwitch.entity_id)}
              className="glass-card flex min-h-[126px] flex-col justify-between p-4 text-left"
            >
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full opacity-20 blur-3xl ${
                  netActive ? 'bg-emerald-400' : 'bg-rose-400'
                }`}
              />
              <div className="relative flex items-center justify-between">
                <span
                  className={`flex h-10 w-10 items-center justify-center rounded-2xl ${
                    netActive
                      ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                      : 'bg-rose-500/20 text-rose-600 dark:text-rose-300'
                  }`}
                >
                  <Network className="h-5 w-5" />
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                    netActive
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  {netActive ? 'Actif' : 'Pause'}
                </span>
              </div>
              <div className="relative mt-4">
                <p className="text-base font-semibold text-slate-900 dark:text-white">
                  {netSwitch.friendly_name.replace(/\s*Protection$/i, '')}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {netBlockSensor
                    ? `${netBlockSensor.state}${netBlockSensor.unit ?? '%'} bloqués`
                    : netActive
                      ? 'Filtrage DNS actif'
                      : 'Filtrage suspendu'}
                </p>
              </div>
            </motion.button>
          )}

          {/* Cameras / Frigate */}
          {capabilities.has_cameras &&
            cameras.map((cam) => {
              const safeSrc = demoMode
                ? null
                : sanitizeSafeUrl(`/api/camera/${encodeURIComponent(cam.entity_id)}`);
              const relativeSrc = safeSrc ? `.${safeSrc}` : null;
              return (
                <motion.article
                  key={cam.entity_id}
                  layout
                  whileHover={{ y: -2 }}
                  className="glass-card flex min-h-[156px] flex-col justify-between p-4"
                >
                  <div className="relative flex h-24 items-center justify-center overflow-hidden rounded-2xl bg-slate-900/90 text-slate-300">
                    {relativeSrc ? (
                      <img
                        src={relativeSrc}
                        alt={cam.friendly_name}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1.5 text-center">
                        <Camera className="h-5 w-5 text-sky-400" />
                        <span className="text-[10px] font-medium uppercase tracking-widest text-slate-400">
                          Aperçu Frigate (Démo)
                        </span>
                      </div>
                    )}
                    <span className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full bg-slate-950/70 px-2 py-0.5 text-[10px] font-medium text-emerald-300 backdrop-blur">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      {cam.state === 'recording' ? 'REC' : 'En ligne'}
                    </span>
                  </div>
                  <p className="mt-2.5 truncate text-sm font-semibold text-slate-900 dark:text-white">
                    {cam.friendly_name}
                  </p>
                </motion.article>
              );
            })}
        </div>
      )}

      {/* Detected community add-ons & integrations strip */}
      {detected_modules.length > 0 && (
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5 sm:flex-wrap">
          {detected_modules.map((mod) => {
            const safePath = sanitizeSafeUrl(mod.ingress_path);
            const isRunning = mod.status === 'started' || mod.status === 'active';
            const content = (
              <>
                <span
                  className={`h-2 w-2 rounded-full ${
                    isRunning ? 'bg-emerald-400' : 'bg-slate-400'
                  }`}
                />
                <span className="font-medium text-slate-800 dark:text-slate-100">
                  {mod.name}
                </span>
                {mod.update_available && (
                  <span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-700 dark:text-amber-300">
                    MàJ
                  </span>
                )}
                {safePath && !demoMode && (
                  <ExternalLink className="h-3 w-3 text-slate-400" />
                )}
              </>
            );

            if (safePath && !demoMode) {
              return (
                <a
                  key={mod.id}
                  href={safePath}
                  className="glass-pill inline-flex items-center gap-2 px-3 py-1.5 text-xs transition hover:bg-white/90 dark:hover:bg-slate-800/80"
                  title={mod.summary ?? mod.name}
                >
                  {content}
                </a>
              );
            }

            return (
              <span
                key={mod.id}
                className="glass-pill inline-flex items-center gap-2 px-3 py-1.5 text-xs"
                title={mod.summary ?? mod.name}
              >
                {content}
              </span>
            );
          })}
        </div>
      )}
    </section>
  );
}

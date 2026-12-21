import type { EntityPreference, HAArea, HAEntity } from '../schemas/ha';
import type { EnergySummary } from './energy';
import { formatWatts } from './energy';
import type { LinkedSensorInfo } from './entityLinks';
import { cleanDisplayName, isGarageEntity, isServicePerson } from './security';

export interface AnomalyAlert {
  id: string;
  severity: 'warning' | 'critical';
  title: string;
  detail: string;
  actionLabel?: string;
  targetEntities?: Array<{
    domain: string;
    service: string;
    entityId: string;
    data?: Record<string, unknown>;
  }>;
}

const GARAGE_OPEN_WARN_MINUTES = 15;

function minutesSince(iso: string | undefined): number {
  if (!iso) return 0;
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return 0;
  return Math.max(0, Math.floor((Date.now() - ts) / 60_000));
}

/**
 * Detects actionable real-world anomalies from Home Assistant states:
 * - Garage door left open (> 15 min or at night)
 * - Open window while heating is active in the same room
 * - Lights left on while everyone is away
 * - Heavy grid power draw / Tempo Red alert
 */
export function detectAnomalies(
  entities: HAEntity[],
  areas: HAArea[],
  preferences: Record<string, EntityPreference>,
  linkedMap: Map<string, LinkedSensorInfo>,
  energySummary: EnergySummary | null,
  hour: number,
): AnomalyAlert[] {
  const alerts: AnomalyAlert[] = [];
  const areaNameById = new Map(areas.map((a) => [a.area_id, a.name]));
  const isNight = hour >= 22 || hour < 6;

  // 1. Garage door open too long or at night
  const flaggedGarageIds = new Set<string>();
  for (const ent of entities) {
    const areaName = areaNameById.get(ent.area_id);
    const linked = linkedMap.get(ent.entity_id);
    const customType = preferences[ent.entity_id]?.custom_type ?? '';

    if (ent.domain === 'cover' && ent.state === 'open' && isGarageEntity(ent, areaName)) {
      const mins = minutesSince(ent.last_changed);
      if (isNight || mins >= GARAGE_OPEN_WARN_MINUTES) {
        flaggedGarageIds.add(ent.entity_id);
        alerts.push({
          id: `garage:${ent.entity_id}`,
          severity: isNight ? 'critical' : 'warning',
          title: `${cleanDisplayName(ent.friendly_name)} ouverte`,
          detail: isNight
            ? 'La porte de garage est ouverte pendant la nuit.'
            : `Ouverte depuis ${mins} min.`,
          actionLabel: 'Fermer',
          targetEntities: [
            { domain: 'cover', service: 'close_cover', entityId: ent.entity_id },
          ],
        });
      }
      continue;
    }

    if (
      linked?.openingSensor &&
      linked.openingSensor.state === 'on' &&
      (customType === '' || customType === 'garage') &&
      isGarageEntity(ent, areaName, linked.openingSensor) &&
      !flaggedGarageIds.has(linked.openingSensor.entity_id)
    ) {
      const mins = minutesSince(linked.openingSensor.last_changed);
      if (isNight || mins >= GARAGE_OPEN_WARN_MINUTES) {
        flaggedGarageIds.add(linked.openingSensor.entity_id);
        alerts.push({
          id: `garage:${ent.entity_id}`,
          severity: isNight ? 'critical' : 'warning',
          title: `${cleanDisplayName(ent.friendly_name)} ouverte`,
          detail: isNight
            ? 'Détectée ouverte pendant la nuit.'
            : `Détectée ouverte depuis ${mins} min.`,
          actionLabel: 'Fermer',
          targetEntities: [
            {
              domain: ent.domain,
              service: ent.domain === 'button' ? 'press' : 'toggle',
              entityId: ent.entity_id,
            },
          ],
        });
      }
    }
  }

  // 2. Open window + active heating in the same room
  const heatedByArea = new Map<string, HAEntity[]>();
  for (const ent of entities) {
    if (ent.domain === 'climate' && ent.area_id && ent.state === 'heat') {
      const list = heatedByArea.get(ent.area_id);
      if (list) list.push(ent);
      else heatedByArea.set(ent.area_id, [ent]);
    }
  }

  const flaggedAreas = new Set<string>();
  for (const ent of entities) {
    if (
      ent.domain === 'binary_sensor' &&
      ent.device_class === 'window' &&
      ent.state === 'on' &&
      ent.area_id &&
      !flaggedAreas.has(ent.area_id)
    ) {
      const heaters = heatedByArea.get(ent.area_id);
      if (heaters && heaters.length > 0) {
        flaggedAreas.add(ent.area_id);
        const roomLabel = areaNameById.get(ent.area_id) ?? 'Pièce';
        alerts.push({
          id: `heat-window:${ent.area_id}`,
          severity: 'warning',
          title: `Chauffage + fenêtre ouverte · ${roomLabel}`,
          detail: `${cleanDisplayName(ent.friendly_name)} est ouverte alors que le chauffage est actif.`,
          actionLabel: 'Couper chauffage',
          targetEntities: heaters.map((h) => ({
            domain: 'climate',
            service: 'set_hvac_mode',
            entityId: h.entity_id,
            data: { hvac_mode: 'off' },
          })),
        });
      }
    }
  }

  // 3. Lights left on when nobody real is home
  const realPersons = entities.filter((e) => e.domain === 'person' && !isServicePerson(e));
  const nobodyHome = realPersons.length > 0 && realPersons.every((p) => p.state !== 'home');
  if (nobodyHome) {
    const activeLights = entities.filter(
      (e) =>
        (e.domain === 'light' || preferences[e.entity_id]?.custom_type === 'light') &&
        e.state === 'on',
    );
    if (activeLights.length > 0) {
      alerts.push({
        id: 'away-lights',
        severity: 'warning',
        title: `${activeLights.length} lumière${activeLights.length > 1 ? 's' : ''} allumée${activeLights.length > 1 ? 's' : ''} (absent)`,
        detail: 'Personne n’est détecté à la maison.',
        actionLabel: 'Tout éteindre',
        targetEntities: activeLights.map((l) => ({
          domain: l.domain,
          service: 'turn_off',
          entityId: l.entity_id,
        })),
      });
    }
  }

  // 4. High grid load / Tempo Red heavy usage
  if (energySummary && energySummary.gridImportW !== null) {
    if (energySummary.tariffTone === 'red' && energySummary.gridImportW >= 2500) {
      alerts.push({
        id: 'tempo-red-load',
        severity: 'critical',
        title: `Tempo Rouge · Charge élevée (${formatWatts(energySummary.gridImportW)})`,
        detail: 'Réduisez ou différez les gros consommateurs pour éviter le tarif de pointe.',
      });
    } else if (energySummary.gridImportW >= 6000) {
      alerts.push({
        id: 'high-grid-load',
        severity: 'warning',
        title: `Forte consommation (${formatWatts(energySummary.gridImportW)})`,
        detail: 'Vérifiez vos appareils énergivores (chauffage, lave-linge, recharge).',
      });
    }
  }

  return alerts;
}

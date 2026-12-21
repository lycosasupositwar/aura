import type { EntityPreference, HAArea, HAEntity } from '../schemas/ha';

export interface LinkedSensorInfo {
  openingSensor?: HAEntity;
  isGarageOrDoor: boolean;
  powerSensor?: HAEntity;
  energySensor?: HAEntity;
  tempSensor?: HAEntity;
  humiditySensor?: HAEntity;
  batterySensor?: HAEntity;
  motionSensor?: HAEntity;
  runningSensor?: HAEntity;
  airSensor?: HAEntity;
}

const CONTROLLABLE_DOMAINS = new Set([
  'light',
  'switch',
  'input_boolean',
  'button',
  'climate',
  'cover',
  'lock',
  'fan',
  'vacuum',
  'lawn_mower',
  'media_player',
  'alarm_control_panel',
]);

const DOOR_ACTUATOR_RE = /(porte|garage|portail|gate|barri[eè]re|door)/i;

const PLUG_NAME_RE = /\b(prise|plug|socket|multiprise|outlet)\b/i;
const TRIGGER_RE = /(trigger|impulsion)/i;
const GARAGE_RE = /(garage|portail|gate|barri[eè]re)/i;

// Generic & room words excluded from Tier-2 token matching so unrelated devices
// sharing a room name (e.g. "Prise porte garage" & "Porte garage Trigger")
// never leak power/opening sensors onto each other.
const STOP_WORDS = new Set([
  'switch',
  'button',
  'sensor',
  'binary',
  'light',
  'cover',
  'lock',
  'climate',
  'trigger',
  'contact',
  'sec',
  'relay',
  'relais',
  'prise',
  'plug',
  'socket',
  'outlet',
  'multiprise',
  'power',
  'puissance',
  'energy',
  'energie',
  'consumption',
  'consommation',
  'temperature',
  'temp',
  'humidity',
  'humidite',
  'battery',
  'batterie',
  'state',
  'etat',
  'status',
  'statut',
  'opening',
  'ouverture',
  'capteur',
  'detecteur',
  'motion',
  'mouvement',
  'occupancy',
  'presence',
  'running',
  'charging',
  'garage',
  'porte',
  'salon',
  'cuisine',
  'chambre',
  'bureau',
  'entree',
  'buanderie',
  'jardin',
  'terrasse',
  'maison',
  'de',
  'du',
  'la',
  'le',
  'les',
  'et',
]);

function normalizeTokens(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((tok) => tok.length >= 3 && !STOP_WORDS.has(tok));
}

function shareSignificantToken(a: string[], b: string[]): boolean {
  if (a.length === 0 || b.length === 0) return false;
  const setB = new Set(b);
  return a.some((tok) => setB.has(tok));
}

function isSmartPlug(ent: HAEntity): boolean {
  const hay = `${ent.entity_id} ${ent.friendly_name}`;
  return ent.domain === 'switch' && PLUG_NAME_RE.test(hay) && !TRIGGER_RE.test(hay);
}

function isDoorActuatorEntity(
  ent: HAEntity,
  areaName: string,
  customType: string,
): boolean {
  if (
    ent.domain !== 'switch' &&
    ent.domain !== 'button' &&
    ent.domain !== 'cover' &&
    ent.domain !== 'lock'
  ) {
    return false;
  }
  // Explicit user override wins (e.g. NSPanel relay set to "light" never becomes a door).
  if (customType === 'garage') return true;
  if (customType !== '') return false;
  // Never treat a smart plug (e.g. "Prise porte garage") as a door actuator.
  if (isSmartPlug(ent)) return false;
  const hay = `${ent.entity_id} ${ent.friendly_name}`;
  if (DOOR_ACTUATOR_RE.test(hay)) return true;
  return TRIGGER_RE.test(hay) && GARAGE_RE.test(`${hay} ${areaName}`);
}

function doorActuatorPriority(ent: HAEntity): number {
  const hay = `${ent.entity_id} ${ent.friendly_name}`;
  if (TRIGGER_RE.test(hay) || ent.domain === 'button') return 0;
  if (ent.domain === 'cover') return 1;
  if (ent.domain === 'lock') return 2;
  return 3;
}

function assignSensor(info: LinkedSensorInfo, sensor: HAEntity): void {
  const dc = (sensor.device_class ?? '').toLowerCase();

  if (sensor.domain === 'binary_sensor') {
    if (
      !info.openingSensor &&
      (dc === 'garage_door' || dc === 'door' || dc === 'opening' || dc === 'window')
    ) {
      info.openingSensor = sensor;
      if (dc === 'garage_door' || dc === 'door' || dc === 'opening') {
        info.isGarageOrDoor = true;
      }
      return;
    }
    if (!info.motionSensor && (dc === 'motion' || dc === 'occupancy' || dc === 'presence')) {
      info.motionSensor = sensor;
      return;
    }
    if (
      !info.runningSensor &&
      (dc === 'running' || dc === 'battery_charging' || dc === 'plug')
    ) {
      info.runningSensor = sensor;
    }
    return;
  }

  if (sensor.domain === 'sensor') {
    if (!info.powerSensor && dc === 'power') {
      info.powerSensor = sensor;
    } else if (!info.energySensor && dc === 'energy') {
      info.energySensor = sensor;
    } else if (!info.tempSensor && dc === 'temperature') {
      info.tempSensor = sensor;
    } else if (!info.humiditySensor && dc === 'humidity') {
      info.humiditySensor = sensor;
    } else if (!info.batterySensor && dc === 'battery') {
      info.batterySensor = sensor;
    } else if (
      !info.airSensor &&
      (dc === 'carbon_dioxide' ||
        dc === 'co2' ||
        dc === 'pm25' ||
        dc === 'aqi' ||
        dc === 'volatile_organic_compounds' ||
        dc === 'illuminance')
    ) {
      info.airSensor = sensor;
    }
  }
}

function hasAnySensor(info: LinkedSensorInfo): boolean {
  return Boolean(
    info.openingSensor ||
      info.powerSensor ||
      info.energySensor ||
      info.tempSensor ||
      info.humiditySensor ||
      info.batterySensor ||
      info.motionSensor ||
      info.runningSensor ||
      info.airSensor,
  );
}

/**
 * Automatically pairs actuators with their related sensors using a strict 3-tier strategy:
 * 1. Exact Home Assistant device_id (same physical device: plug + power, TRV + temp, etc.)
 * 2. Shared non-generic semantic name tokens (same room preferred)
 * 3. Same area_id semantic pairing for split dry-contact door/garage triggers (1 sensor -> max 1 actuator)
 */
export function buildEntitySensorLinks(
  entities: HAEntity[],
  areas: HAArea[],
  preferences?: Record<string, EntityPreference>,
): Map<string, LinkedSensorInfo> {
  const result = new Map<string, LinkedSensorInfo>();
  const sensors = entities.filter(
    (e) => e.domain === 'sensor' || e.domain === 'binary_sensor',
  );
  if (sensors.length === 0) return result;

  const areaNameById = new Map<string, string>();
  for (const a of areas) areaNameById.set(a.area_id, a.name.toLowerCase());

  // Pre-index sensors by device_id and area_id for fast O(n) lookup.
  const sensorsByDevice = new Map<string, HAEntity[]>();
  const sensorsByArea = new Map<string, HAEntity[]>();
  const sensorTokens = new Map<string, string[]>();

  for (const s of sensors) {
    sensorTokens.set(s.entity_id, normalizeTokens(`${s.entity_id} ${s.friendly_name}`));
    if (s.device_id) {
      const list = sensorsByDevice.get(s.device_id);
      if (list) list.push(s);
      else sensorsByDevice.set(s.device_id, [s]);
    }
    if (s.area_id) {
      const list = sensorsByArea.get(s.area_id);
      if (list) list.push(s);
      else sensorsByArea.set(s.area_id, [s]);
    }
  }

  // Track claimed opening sensors so a single door/garage sensor never binds to two cards.
  const claimedOpeningSensors = new Set<string>();

  // Prioritize explicit door triggers / buttons / covers / locks first.
  const controllables = entities
    .filter((e) => CONTROLLABLE_DOMAINS.has(e.domain))
    .sort((a, b) => doorActuatorPriority(a) - doorActuatorPriority(b));

  for (const ent of controllables) {
    const info: LinkedSensorInfo = { isGarageOrDoor: false };
    const entTokens = normalizeTokens(`${ent.entity_id} ${ent.friendly_name}`);
    const areaName = areaNameById.get(ent.area_id) ?? '';
    const customType = preferences?.[ent.entity_id]?.custom_type ?? '';
    const isDoorActuator = isDoorActuatorEntity(ent, areaName, customType);
    const isGarageContext =
      GARAGE_RE.test(ent.entity_id) ||
      GARAGE_RE.test(ent.friendly_name) ||
      GARAGE_RE.test(areaName);

    // Tier 1: Exact device_id match (highest confidence).
    if (ent.device_id) {
      const devSensors = sensorsByDevice.get(ent.device_id) ?? [];
      for (const s of devSensors) {
        const dc = (s.device_class ?? '').toLowerCase();
        const isOpening =
          s.domain === 'binary_sensor' &&
          (dc === 'garage_door' || dc === 'door' || dc === 'opening' || dc === 'window');
        if (isOpening && (!isDoorActuator || claimedOpeningSensors.has(s.entity_id))) {
          continue;
        }
        assignSensor(info, s);
        if (isOpening && info.openingSensor?.entity_id === s.entity_id) {
          claimedOpeningSensors.add(s.entity_id);
        }
      }
    }

    // Tier 2: Shared non-generic semantic name tokens (same room only if both have area_id).
    for (const s of sensors) {
      if (s.device_id && ent.device_id && s.device_id === ent.device_id) continue;
      if (s.area_id && ent.area_id && s.area_id !== ent.area_id) continue;
      const st = sensorTokens.get(s.entity_id) ?? [];
      if (!shareSignificantToken(entTokens, st)) continue;

      const dc = (s.device_class ?? '').toLowerCase();
      const isOpening =
        s.domain === 'binary_sensor' &&
        (dc === 'garage_door' || dc === 'door' || dc === 'opening' || dc === 'window');
      if (isOpening && (!isDoorActuator || claimedOpeningSensors.has(s.entity_id))) {
        continue;
      }
      assignSensor(info, s);
      if (isOpening && info.openingSensor?.entity_id === s.entity_id) {
        claimedOpeningSensors.add(s.entity_id);
      }
    }

    // Tier 3: Same-area semantic pairing for split dry-contact door/garage triggers.
    if (!info.openingSensor && isDoorActuator && ent.area_id) {
      const areaSensors = sensorsByArea.get(ent.area_id) ?? [];
      const candidates = areaSensors.filter((s) => {
        if (s.domain !== 'binary_sensor' || claimedOpeningSensors.has(s.entity_id)) return false;
        const dc = (s.device_class ?? '').toLowerCase();
        if (dc === 'window') return false;
        return (
          dc === 'garage_door' ||
          dc === 'door' ||
          dc === 'opening' ||
          /(porte|garage|portail|gate|ouverture|door)/i.test(`${s.entity_id} ${s.friendly_name}`)
        );
      });

      // Prefer garage_door over generic door/opening.
      candidates.sort((a, b) => {
        const aScore = (a.device_class ?? '').toLowerCase() === 'garage_door' ? 0 : 1;
        const bScore = (b.device_class ?? '').toLowerCase() === 'garage_door' ? 0 : 1;
        return aScore - bScore;
      });

      const openingCandidate = candidates[0];
      if (openingCandidate) {
        info.openingSensor = openingCandidate;
        info.isGarageOrDoor = true;
        claimedOpeningSensors.add(openingCandidate.entity_id);
      }
    }

    if ((ent.domain === 'lock' || isGarageContext) && isDoorActuator && info.openingSensor) {
      info.isGarageOrDoor = true;
    }

    if (hasAnySensor(info)) {
      result.set(ent.entity_id, info);
    }
  }

  return result;
}

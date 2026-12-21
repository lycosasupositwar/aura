import type { EntityPreference, HAEntity } from '../schemas/ha';
import { cleanDisplayName } from './security';

export type ApplianceKind =
  | 'washer'
  | 'dryer'
  | 'dishwasher'
  | 'oven'
  | 'fridge'
  | 'coffee'
  | 'generic';

export interface SmartApplianceSummary {
  key: string;
  name: string;
  brand: string;
  kind: ApplianceKind;
  areaId: string;
  running: boolean;
  stateLabel: string;
  remainingTime?: string;
  tempSensor?: { state: string; unit: string };
  powerSensor?: { state: string; unit: string };
  doorOpen?: boolean;
  programSelect?: {
    entityId: string;
    domain: 'select' | 'input_select';
    current: string;
    options: string[];
  };
  controlEntity?: {
    entityId: string;
    domain: 'switch' | 'button' | 'input_boolean';
    state: string;
  };
  memberEntityIds: string[];
  optionEntities: HAEntity[];
}

const BRAND_MATCHERS: Array<{ label: string; re: RegExp }> = [
  { label: 'ConnectLife', re: /(connectlife|hisense|gorenje|asko)/i },
  { label: 'Home Connect', re: /(home[_\s]?connect|bosch|siemens|neff)/i },
  { label: 'LG ThinQ', re: /(thinq|lg_)/i },
  { label: 'Miele', re: /\bmiele\b/i },
  { label: 'SmartThings', re: /smartthings/i },
  { label: 'Whirlpool', re: /whirlpool/i },
  { label: 'Haier hOn', re: /\bhon[_\s]/i },
];

const APPLIANCE_KIND_MATCHERS: Array<{ kind: ApplianceKind; fallback: string; re: RegExp }> = [
  { kind: 'washer', fallback: 'Lave-linge', re: /(lave[_\s]?linge|washing[_\s]?machine|washer)/i },
  { kind: 'dryer', fallback: 'Sèche-linge', re: /(s[eè]che[_\s]?linge|tumble[_\s]?dryer|dryer)/i },
  { kind: 'dishwasher', fallback: 'Lave-vaisselle', re: /(lave[_\s]?vaisselle|dishwasher)/i },
  { kind: 'oven', fallback: 'Four', re: /(\bfour\b|\boven\b|microwave|micro[_\s]?onde)/i },
  { kind: 'fridge', fallback: 'Réfrigérateur', re: /(frigo|r[eé]frig[eé]rateur|fridge|refrigerator|freezer|cong[eé]lateur)/i },
  { kind: 'coffee', fallback: 'Machine à café', re: /(cafeti[eè]re|coffee|espresso)/i },
];

const RUNNING_STATE_RE = /(running|active|washing|drying|cooking|brewing|heating|spin|rinse|en_cours|en cours|on|marche|cycle)/i;
const PAUSED_STATE_RE = /(pause|paused|en_pause)/i;
const DONE_STATE_RE = /(finish|finished|done|complete|termine|termin[eé]|end)/i;
const REMAINING_RE = /(remaining|restant|time_left|temps_restant|duration|fin_dans|finish_time|end_time)/i;
const STATUS_RE = /(status|state|etat|phase|cycle|operation|current_state|machine_state|mode)/i;
const PROGRAM_RE = /(program|programme|course|cycle_select|active_program)/i;
const POWER_CONTROL_RE = /(power|alimentation|marche|start|pause|play|on_off|interrupteur)/i;
const OPTION_SUB_RE =
  /(prewash|pr[eé]lavage|steam|vapeur|rinse|rin[cç]age|spin|essorage|delay|diff[eé]r[eé]|crease|froiss|beep|son|sound|mute|child|lock|temp|soak|trempage|extra|intensive|eco|turbo|quick|hygiene|drum|tambour|dosage|auto_dose|water|eau|dry|s[eé]chage)/i;

const OPTION_DOMAIN_PRIORITY: Record<string, number> = {
  select: 0,
  input_select: 0,
  number: 1,
  switch: 2,
  input_boolean: 2,
  button: 3,
};

function detectBrand(text: string): string | null {
  for (const b of BRAND_MATCHERS) {
    if (b.re.test(text)) return b.label;
  }
  return null;
}

function detectKind(text: string): { kind: ApplianceKind; fallback: string } | null {
  for (const k of APPLIANCE_KIND_MATCHERS) {
    if (k.re.test(text)) return { kind: k.kind, fallback: k.fallback };
  }
  return null;
}

function formatStateLabel(raw: string): { label: string; running: boolean } {
  const s = raw.trim();
  const low = s.toLowerCase();
  if (!s || low === 'unknown' || low === 'unavailable') return { label: 'Hors ligne', running: false };
  if (DONE_STATE_RE.test(low)) return { label: 'Terminé', running: false };
  if (PAUSED_STATE_RE.test(low)) return { label: 'En pause', running: false };
  if (RUNNING_STATE_RE.test(low)) return { label: 'En cours', running: true };
  if (low === 'idle' || low === 'ready' || low === 'standby' || low === 'off' || low === 'inactive') {
    return { label: 'Prêt', running: false };
  }
  return { label: cleanDisplayName(s), running: false };
}

function formatRemaining(ent: HAEntity): string | undefined {
  const raw = ent.state.trim();
  if (!raw || raw === 'unknown' || raw === 'unavailable' || raw === '0' || raw === '0:00') {
    return undefined;
  }
  const n = Number(raw.replace(',', '.'));
  const u = (ent.unit ?? '').toLowerCase();
  if (Number.isFinite(n) && n > 0) {
    if (u === 'min' || u === 'm' || u === 'minutes') {
      if (n >= 60) {
        const h = Math.floor(n / 60);
        const m = Math.round(n % 60);
        return m > 0 ? `${h}h${String(m).padStart(2, '0')}` : `${h}h`;
      }
      return `${Math.round(n)} min`;
    }
    if (u === 's' || u === 'sec') {
      return `${Math.max(1, Math.round(n / 60))} min`;
    }
    if (u === 'h' || u === 'hr') {
      return `${n.toFixed(1)} h`;
    }
    return `${Math.round(n)}${ent.unit ? ` ${ent.unit}` : ''}`;
  }
  return raw;
}

/**
 * Automatically groups ConnectLife, Home Connect, LG ThinQ, Miele, SmartThings,
 * Whirlpool, and Haier hOn sibling entities into unified smart appliance cards.
 */
export function extractSmartAppliances(
  entities: HAEntity[],
  preferences: Record<string, EntityPreference>,
): SmartApplianceSummary[] {
  const groups = new Map<string, HAEntity[]>();

  for (const e of entities) {
    const hay = `${e.entity_id} ${e.friendly_name}`;
    const brand = detectBrand(hay);
    const kindMatch = detectKind(hay);
    const customAppliance = preferences[e.entity_id]?.custom_type === 'appliance';

    if (!brand && !kindMatch && !customAppliance) continue;
    // Skip standalone room lights/climate/cameras that happen to be in a laundry room.
    if (e.domain === 'light' || e.domain === 'camera' || e.domain === 'cover') continue;
    // Keep standalone ConnectLife climate/AC handled by climate views unless explicitly appliance.
    if (e.domain === 'climate' && !customAppliance && (!kindMatch || kindMatch.kind === 'generic')) {
      continue;
    }

    const groupKey = e.device_id
      ? `dev:${e.device_id}`
      : `${brand ?? 'std'}:${kindMatch?.kind ?? e.entity_id.split('.')[1]?.split('_')[0] ?? e.entity_id}`;

    const list = groups.get(groupKey);
    if (list) list.push(e);
    else groups.set(groupKey, [e]);
  }

  const summaries: SmartApplianceSummary[] = [];

  for (const [key, list] of groups.entries()) {
    const combinedText = list.map((e) => `${e.entity_id} ${e.friendly_name}`).join(' ');
    const brand = detectBrand(combinedText) ?? 'Connecté';
    const kindMatch = detectKind(combinedText);
    const kind: ApplianceKind = kindMatch?.kind ?? 'generic';

    // Only build a rich card when we have a recognized brand (e.g. ConnectLife)
    // OR an explicit multi-entity appliance OR a user-marked appliance.
    const hasExplicitMark = list.some((e) => preferences[e.entity_id]?.custom_type === 'appliance');
    if (brand === 'Connecté' && list.length < 2 && !hasExplicitMark) continue;

    let running = false;
    let stateLabel = 'Prêt';
    let foundStatus = false;
    let remainingTime: string | undefined;
    let tempSensor: SmartApplianceSummary['tempSensor'];
    let powerSensor: SmartApplianceSummary['powerSensor'];
    let doorOpen: boolean | undefined;
    let programSelect: SmartApplianceSummary['programSelect'];
    let controlEntity: SmartApplianceSummary['controlEntity'];
    let fallbackControlEntity: SmartApplianceSummary['controlEntity'];
    let areaId = '';

    for (const e of list) {
      if (!areaId && e.area_id) {
        areaId = e.area_id;
      }
      const hay = `${e.entity_id} ${e.friendly_name}`.toLowerCase();
      const dc = (e.device_class ?? '').toLowerCase();

      if (e.domain === 'sensor') {
        if (!remainingTime && (REMAINING_RE.test(hay) || dc === 'duration')) {
          remainingTime = formatRemaining(e);
        } else if (!powerSensor && dc === 'power') {
          const p = Number(e.state);
          if (Number.isFinite(p)) {
            powerSensor = { state: e.state, unit: e.unit ?? 'W' };
            if (p > 15 && !foundStatus) {
              running = true;
              stateLabel = 'En cours';
            }
          }
        } else if (!tempSensor && dc === 'temperature') {
          tempSensor = { state: e.state, unit: e.unit ?? '°C' };
        } else if (!foundStatus && STATUS_RE.test(hay)) {
          const st = formatStateLabel(e.state);
          stateLabel = st.label;
          running = st.running;
          foundStatus = true;
        }
      } else if (e.domain === 'binary_sensor') {
        if (dc === 'door' || dc === 'opening') {
          doorOpen = e.state === 'on';
        } else if (dc === 'running' && e.state === 'on') {
          running = true;
          if (!foundStatus) stateLabel = 'En cours';
        }
      } else if (
        (e.domain === 'select' || e.domain === 'input_select') &&
        !programSelect &&
        PROGRAM_RE.test(hay)
      ) {
        const rawOpts = Array.isArray(e.attributes.options) ? e.attributes.options : [];
        const options = rawOpts.filter((o): o is string => typeof o === 'string');
        if (options.length > 0) {
          programSelect = {
            entityId: e.entity_id,
            domain: e.domain,
            current: e.state,
            options,
          };
        }
      } else if (e.domain === 'switch' || e.domain === 'button' || e.domain === 'input_boolean') {
        const isPowerCtrl = POWER_CONTROL_RE.test(hay) && !OPTION_SUB_RE.test(hay);
        const isSubOption = OPTION_SUB_RE.test(hay);
        if (isPowerCtrl && !controlEntity) {
          controlEntity = {
            entityId: e.entity_id,
            domain: e.domain,
            state: e.state,
          };
          if (!foundStatus && e.domain !== 'button') {
            if (e.state === 'on') {
              running = true;
              stateLabel = 'En marche';
            } else {
              stateLabel = 'Arrêt';
            }
          }
        } else if (!isSubOption && !fallbackControlEntity) {
          fallbackControlEntity = {
            entityId: e.entity_id,
            domain: e.domain,
            state: e.state,
          };
        }
      }
    }

    if (!controlEntity && fallbackControlEntity) {
      controlEntity = fallbackControlEntity;
      if (!foundStatus && controlEntity.domain !== 'button') {
        if (controlEntity.state === 'on') {
          running = true;
          stateLabel = 'En marche';
        } else {
          stateLabel = 'Arrêt';
        }
      }
    }

    if (!programSelect) {
      const firstSelect = list.find((e) => {
        if (e.domain !== 'select' && e.domain !== 'input_select') return false;
        const rawOpts = Array.isArray(e.attributes.options) ? e.attributes.options : [];
        return rawOpts.some((o) => typeof o === 'string');
      });
      if (firstSelect && (firstSelect.domain === 'select' || firstSelect.domain === 'input_select')) {
        const rawOpts = Array.isArray(firstSelect.attributes.options)
          ? firstSelect.attributes.options
          : [];
        const options = rawOpts.filter((o): o is string => typeof o === 'string');
        if (options.length > 0) {
          programSelect = {
            entityId: firstSelect.entity_id,
            domain: firstSelect.domain,
            current: firstSelect.state,
            options,
          };
        }
      }
    }

    const memberEntityIds = list.map((e) => e.entity_id);
    const optionEntities = list
      .filter((e) => {
        if (!(e.domain in OPTION_DOMAIN_PRIORITY)) return false;
        if (programSelect && e.entity_id === programSelect.entityId) return false;
        if (controlEntity && e.entity_id === controlEntity.entityId) return false;
        return true;
      })
      .sort((a, b) => {
        const pa = OPTION_DOMAIN_PRIORITY[a.domain] ?? 9;
        const pb = OPTION_DOMAIN_PRIORITY[b.domain] ?? 9;
        if (pa !== pb) return pa - pb;
        return a.friendly_name.localeCompare(b.friendly_name, 'fr');
      });

    const name = kindMatch?.fallback ?? cleanDisplayName(list[0]?.friendly_name ?? 'Appareil');

    summaries.push({
      key,
      name,
      brand,
      kind,
      areaId,
      running,
      stateLabel,
      remainingTime,
      tempSensor,
      powerSensor,
      doorOpen,
      programSelect,
      controlEntity,
      memberEntityIds,
      optionEntities,
    });
  }

  return summaries;
}

/**
 * Returns a Set of every entity_id belonging to a grouped smart appliance so
 * main grids and room views can hide duplicate sub-entities cleanly.
 */
export function getGroupedApplianceEntityIds(
  appliances: SmartApplianceSummary[],
): Set<string> {
  const ids = new Set<string>();
  for (const app of appliances) {
    for (const id of app.memberEntityIds) {
      ids.add(id);
    }
  }
  return ids;
}

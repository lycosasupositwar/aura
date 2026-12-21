/**
 * Security utilities enforcing strict URL validation and numeric clamping
 * before any untrusted Home Assistant value reaches a DOM attribute or style.
 */

const SAFE_RELATIVE_PATH_RE = /^\/(?!\/)[a-zA-Z0-9._\-/%?=&]*$/;

/**
 * Allows only https: URLs or safe Ingress-relative paths.
 * Blocks javascript:, data:, vbscript:, file:, and protocol-relative (//) URLs.
 */
export function sanitizeSafeUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (SAFE_RELATIVE_PATH_RE.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = typeof value === 'number' ? value : typeof value === 'string' ? Number(value) : NaN;
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function extractRgbTuple(raw: unknown): [number, number, number] {
  if (Array.isArray(raw) && raw.length === 3) {
    return [
      Math.round(clampNumber(raw[0], 0, 255, 255)),
      Math.round(clampNumber(raw[1], 0, 255, 200)),
      Math.round(clampNumber(raw[2], 0, 255, 130)),
    ];
  }
  return [255, 208, 138];
}

/**
 * Formats temperature sensor values to exactly 1 decimal place (e.g. 20.64 -> "20.6").
 * Preserves non-numeric states such as "unavailable" safely.
 */
export function formatTemperature(raw: unknown): string {
  const normalized = typeof raw === 'string' ? raw.trim().replace(',', '.') : raw;
  const num =
    typeof normalized === 'number'
      ? normalized
      : typeof normalized === 'string' && normalized !== ''
        ? Number(normalized)
        : NaN;
  if (Number.isFinite(num)) {
    return num.toFixed(1);
  }
  return typeof raw === 'string' && raw.trim() ? raw : '—';
}

const NOISE_ENTITY_RE =
  /(child[_\s]?lock|frost[_\s]?protection|scale[_\s]?protection|window[_\s]?detection|open[_\s]?window|loudness|crossfade|bridge[_\s]?restart|\bidentify\b|\bidentifier\b|\brestart\b|\breboot\b|led[_\s]?mode|indicator|backlight|power[_\s]?on[_\s]?behavior|calibrat|do[_\s]?not[_\s]?disturb|linkquality|signal[_\s]?strength|\brssi\b|\blqi\b|firmware|uptime|update\.|zigbee2mqtt[_\s]?bridge)/i;

const SERVICE_PERSON_RE = /^(person\.)?(mqtt|zigbee2mqtt|z2m|hassio|system|admin|kiosk|wallpanel|homeassistant|ha)$/i;

/**
 * Identifies technical/config/maintenance entities (e.g. Child Lock, Bridge Restart,
 * Identify, Frost Protection, Loudness) that should never clutter the main UI.
 */
export function isNoiseEntity(entity: {
  entity_id: string;
  friendly_name: string;
  entity_category?: string;
}): boolean {
  const cat = (entity.entity_category ?? '').toLowerCase();
  if (cat === 'diagnostic' || cat === 'config') return true;
  return NOISE_ENTITY_RE.test(entity.entity_id) || NOISE_ENTITY_RE.test(entity.friendly_name);
}

/**
 * Excludes technical Home Assistant accounts (e.g. person.mqtt) from presence pills.
 */
export function isServicePerson(entity: { entity_id: string; friendly_name: string }): boolean {
  return SERVICE_PERSON_RE.test(entity.entity_id) || SERVICE_PERSON_RE.test(entity.friendly_name.trim());
}

/**
 * Formats messy Home Assistant friendly names (e.g. "Prise_porte_") into clean labels.
 */
const NOISE_SUFFIX_RE =
  /\b(trigger|contact\s+sec|impulsion|relais|relay|binary\s+sensor|switch|button|opening|capteur|detecteur)\b/gi;

/**
 * Formats and intelligently beautifies Home Assistant friendly names
 * (e.g. "Porte_garage_Trigger" -> "Porte de garage", "Prise_porte_" -> "Prise porte").
 */
export function cleanDisplayName(raw: string): string {
  const base = raw
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—]+|[\s\-–—]+$/g, '')
    .trim();
  if (!base) return raw;

  // Strip technical suffixes only if a meaningful label remains.
  const stripped = base
    .replace(NOISE_SUFFIX_RE, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—]+|[\s\-–—]+$/g, '')
    .trim();
  let label = stripped.length >= 2 ? stripped : base;

  // Deduplicate consecutive identical words (e.g. "Salon Salon" -> "Salon").
  label = label.replace(/\b(\p{L}+)\s+\1\b/giu, '$1');

  // Polish common French smart-home phrasing.
  if (/^porte\s+garage$/i.test(label)) label = 'Porte de garage';
  else if (/^capteur\s+porte\s+garage$/i.test(label)) label = 'Porte de garage';
  else if (/^porte\s+entree$/i.test(label)) label = 'Porte d’entrée';
  else if (/^lumiere\s+salon$/i.test(label)) label = 'Lumière salon';

  return label.charAt(0).toUpperCase() + label.slice(1);
}

const GARAGE_ENTITY_RE = /(garage|portail|gate|barri[eè]re)/i;

/**
 * Distinguishes a sectional garage door / gate from a classic hinged door.
 */
export function isGarageEntity(
  entity: { entity_id: string; friendly_name: string },
  areaName?: string,
  openingSensor?: { entity_id: string; friendly_name: string; device_class?: string },
): boolean {
  if ((openingSensor?.device_class ?? '').toLowerCase() === 'garage_door') {
    return true;
  }
  const hay = `${entity.entity_id} ${entity.friendly_name} ${openingSensor?.entity_id ?? ''} ${openingSensor?.friendly_name ?? ''} ${areaName ?? ''}`;
  return GARAGE_ENTITY_RE.test(hay);
}

export type ConsolePlatform = 'xbox' | 'playstation' | 'nintendo' | 'steam';

const XBOX_RE = /\b(xbox|xbl|series[_\s]?[xs]|xbox[_\s]?one)\b/i;
const PSN_RE = /\b(playstation|psn|ps[345])\b/i;
const NINTENDO_RE = /\b(nintendo|switch[_\s]?(oled|lite|console))\b/i;
const STEAM_RE = /\b(steam|steam[_\s]?deck)\b/i;

/**
 * Automatically identifies gaming console entities (Xbox, PlayStation/PSN,
 * Nintendo Switch, Steam) from entity_id, friendly_name, or source.
 */
export function detectConsolePlatform(entity: {
  entity_id: string;
  friendly_name: string;
  domain: string;
  attributes?: Record<string, unknown>;
}): ConsolePlatform | null {
  if (entity.domain === 'sensor' && !/status|state|etat|online|playing/i.test(entity.entity_id)) {
    return null;
  }
  const source = typeof entity.attributes?.source === 'string' ? entity.attributes.source : '';
  const hay = `${entity.entity_id} ${entity.friendly_name} ${source}`;
  if (XBOX_RE.test(hay)) return 'xbox';
  if (PSN_RE.test(hay)) return 'playstation';
  if (NINTENDO_RE.test(hay)) return 'nintendo';
  if (STEAM_RE.test(hay)) return 'steam';
  return null;
}

export type ISPBrand = 'freebox' | 'orange' | 'sosh' | 'bouygues' | 'sfr' | 'starlink' | 'router';

export interface InternetBoxSummary {
  brand: ISPBrand;
  name: string;
  online: boolean | null;
  downloadSensor?: { state: string; unit: string };
  uploadSensor?: { state: string; unit: string };
  pingSensor?: { state: string; unit: string };
  wifiSwitchEntityId?: string;
  wifiOn?: boolean;
  rebootEntityId?: string;
}

const ISP_MATCHERS: Array<{ brand: ISPBrand; label: string; re: RegExp }> = [
  { brand: 'freebox', label: 'Freebox', re: /\bfreebox\b/i },
  { brand: 'sosh', label: 'Box Sosh', re: /\bsosh\b/i },
  { brand: 'orange', label: 'Livebox Orange', re: /\b(livebox|orange[_\s]?box)\b/i },
  { brand: 'bouygues', label: 'Bbox Bouygues', re: /\b(bbox|bouygues)\b/i },
  { brand: 'sfr', label: 'SFR Box', re: /\b(sfr[_\s]?box|sfrbox|neufbox)\b/i },
  { brand: 'starlink', label: 'Starlink', re: /\bstarlink\b/i },
  {
    brand: 'router',
    label: 'Routeur',
    re: /\b(fritz[_\s]?box|asuswrt|openwrt|pfsense|opnsense|unifi[_\s]?(gateway|udm|dream)|eero|deco[_\s]?router)\b/i,
  },
];

export function detectInternetBoxBrand(entity: {
  entity_id: string;
  friendly_name: string;
}): { brand: ISPBrand; label: string } | null {
  const hay = `${entity.entity_id} ${entity.friendly_name}`;
  for (const m of ISP_MATCHERS) {
    if (m.re.test(hay)) return { brand: m.brand, label: m.label };
  }
  return null;
}

/**
 * Groups Internet box / ISP router sensors and switches into clean summary cards
 * (download, upload, ping, WAN connectivity, Wi-Fi switch).
 */
export function extractInternetBoxes(
  entities: Array<{
    entity_id: string;
    domain: string;
    state: string;
    friendly_name: string;
    device_class?: string;
    unit?: string;
  }>,
): InternetBoxSummary[] {
  const byBrand = new Map<ISPBrand, InternetBoxSummary>();

  for (const ent of entities) {
    const match = detectInternetBoxBrand(ent);
    if (!match) continue;

    let box = byBrand.get(match.brand);
    if (!box) {
      box = {
        brand: match.brand,
        name: match.label,
        online: null,
      };
      byBrand.set(match.brand, box);
    }

    const hay = `${ent.entity_id} ${ent.friendly_name}`.toLowerCase();
    const dc = (ent.device_class ?? '').toLowerCase();

    if (ent.domain === 'binary_sensor' && (dc === 'connectivity' || /wan|internet|link|online|etat|connection/.test(hay))) {
      box.online = ent.state === 'on';
    } else if (ent.domain === 'sensor') {
      if (!box.downloadSensor && /(download|descendant|rx|down[_\s]?speed|debit[_\s]?desc|reception)/.test(hay)) {
        box.downloadSensor = { state: ent.state, unit: ent.unit ?? 'Mb/s' };
      } else if (!box.uploadSensor && /(upload|montant|tx|up[_\s]?speed|debit[_\s]?mont|emission)/.test(hay)) {
        box.uploadSensor = { state: ent.state, unit: ent.unit ?? 'Mb/s' };
      } else if (!box.pingSensor && /(ping|latenc)/.test(hay)) {
        box.pingSensor = { state: ent.state, unit: ent.unit ?? 'ms' };
      }
    } else if (ent.domain === 'switch' && !box.wifiSwitchEntityId && /(wifi|wi_fi|wi-fi|wlan)/.test(hay)) {
      box.wifiSwitchEntityId = ent.entity_id;
      box.wifiOn = ent.state === 'on';
    }
  }

  return Array.from(byBrand.values());
}

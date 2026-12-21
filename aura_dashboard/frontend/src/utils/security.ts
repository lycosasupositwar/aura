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
export function cleanDisplayName(raw: string): string {
  const cleaned = raw
    .replace(/_/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—]+|[\s\-–—]+$/g, '')
    .trim();
  return cleaned || raw;
}

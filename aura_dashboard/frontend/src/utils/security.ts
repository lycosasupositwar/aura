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

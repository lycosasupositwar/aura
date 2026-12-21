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

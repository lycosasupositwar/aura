import type { HAEntity } from '../schemas/ha';

export interface EnergySummary {
  isLinky: boolean;
  hasSolar: boolean;
  hasBattery: boolean;
  hasGrid: boolean;
  gridImportW: number | null;
  gridExportW: number | null;
  solarW: number | null;
  homeW: number | null;
  batterySocPct: number | null;
  batteryChargeW: number | null;
  batteryDischargeW: number | null;
  solarDailyKwh: number | null;
  gridDailyKwh: number | null;
  autonomyPct: number | null;
  tariffLabel: string | null;
  tariffTone: 'blue' | 'white' | 'red' | 'hc' | 'hp' | 'neutral';
  powerSparkline: number[];
}

const LINKY_RE = /(linky|enedis|zlinky|lixee|papp|sinsts|sinsti|ptec|tempo)/i;
const SOLAR_RE =
  /(solar|solaire|photovolt|enphase|solaredge|fronius|hoymiles|opendtu|huawei_solar|apsystems|sma_|pv_power|pv_prod|production_solaire|onduleur|inverter)/i;
const HOME_BATTERY_RE =
  /(powerwall|victron|luna2000|zendure|ecoflow|marstek|solix|iq_battery|home_battery|house_battery|solar_battery|batterie_solaire|batterie_maison|batterie_stockage|stockage|ess_battery|battery_power|batterie_puissance)/i;
const GRID_EXPORT_RE = /(export|injection|inject|surplus|feed_in|sinsti|retour_reseau|to_grid)/i;
const GRID_IMPORT_RE = /(import|soutirage|grid|reseau|linky|papp|sinsts|from_grid|enedis|zlinky|lixee)/i;
const HOME_LOAD_RE = /(maison_puissance|house_power|home_power|total_power|puissance_totale|consommation_totale|load_power|conso_maison|maison_conso)/i;
const CHARGE_RE = /(charge|charging|recharge)/i;
const DISCHARGE_RE = /(discharge|discharging|decharge)/i;
const TARIFF_RE = /(ptec|tempo.*couleur|couleur.*tempo|tempo_jour|tarif|periode_tarifaire|hc_hp|heures_creuses)/i;

function parseNumeric(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string') {
    const cleaned = raw.trim().replace(',', '.');
    if (cleaned === '') return null;
    const n = Number(cleaned);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function toWatts(raw: unknown, unit: string | undefined): number | null {
  const val = parseNumeric(raw);
  if (val === null) return null;
  const u = (unit ?? 'W').trim().toLowerCase();
  if (u === 'kw' || u === 'kva') return val * 1000;
  if (u === 'mw') return val * 1_000_000;
  return val;
}

function toKwh(raw: unknown, unit: string | undefined): number | null {
  const val = parseNumeric(raw);
  if (val === null) return null;
  const u = (unit ?? 'kWh').trim().toLowerCase();
  if (u === 'wh') return val / 1000;
  if (u === 'mwh') return val * 1000;
  return val;
}

export function formatWatts(watts: number | null): string {
  if (watts === null || !Number.isFinite(watts)) return '—';
  const abs = Math.abs(watts);
  if (abs >= 1000) {
    return `${(watts / 1000).toFixed(1)} kW`;
  }
  return `${Math.round(watts)} W`;
}

export function formatKwh(kwh: number | null): string {
  if (kwh === null || !Number.isFinite(kwh)) return '—';
  return `${kwh.toFixed(1)} kWh`;
}

function classifyTariff(state: string): {
  label: string;
  tone: EnergySummary['tariffTone'];
} | null {
  const s = state.trim();
  if (!s || s === 'unknown' || s === 'unavailable') return null;
  const low = s.toLowerCase();
  if (low.includes('rouge') || low.includes('red')) return { label: s, tone: 'red' };
  if (low.includes('blanc') || low.includes('white')) return { label: s, tone: 'white' };
  if (low.includes('bleu') || low.includes('blue')) return { label: s, tone: 'blue' };
  if (low.includes('hc') || low.includes('creuse') || low.includes('off_peak')) {
    return { label: s, tone: 'hc' };
  }
  if (low.includes('hp') || low.includes('pleine') || low.includes('peak')) {
    return { label: s, tone: 'hp' };
  }
  return { label: s, tone: 'neutral' };
}

/**
 * Automatically maps Linky (TIC/Tempo/HC-HP), Solar PV, and Home Battery Storage
 * entities into a unified, unit-normalized real-time energy summary.
 * Guards strictly against confusing small Zigbee sensor batteries with home storage.
 */
export function extractEnergySummary(entities: HAEntity[]): EnergySummary | null {
  let isLinky = false;
  let hasSolar = false;
  let hasBattery = false;
  let hasGrid = false;

  let gridImportW: number | null = null;
  let gridExportW: number | null = null;
  let solarW: number | null = null;
  let homeW: number | null = null;
  let batterySocPct: number | null = null;
  let batteryChargeW: number | null = null;
  let batteryDischargeW: number | null = null;
  let solarDailyKwh: number | null = null;
  let gridDailyKwh: number | null = null;
  let tariffLabel: string | null = null;
  let tariffTone: EnergySummary['tariffTone'] = 'neutral';
  let powerSparkline: number[] = [];
  let solarSparkline: number[] = [];

  for (const e of entities) {
    if (e.domain !== 'sensor') continue;
    const hay = `${e.entity_id} ${e.friendly_name}`;
    const dc = (e.device_class ?? '').toLowerCase();
    const u = (e.unit ?? '').toLowerCase();
    const isPower = dc === 'power' || dc === 'apparent_power' || u === 'w' || u === 'kw' || u === 'va';
    const isEnergy = dc === 'energy' || u === 'kwh' || u === 'wh';
    const isPct = dc === 'battery' || u === '%';

    // Linky detection & Tempo / HC-HP tariff
    if (LINKY_RE.test(hay)) {
      isLinky = true;
      if (TARIFF_RE.test(hay) && !tariffLabel) {
        const t = classifyTariff(e.state);
        if (t) {
          tariffLabel = t.label;
          tariffTone = t.tone;
        }
      }
    }

    // Home Battery Storage (STRICTLY requires home storage tokens)
    if (HOME_BATTERY_RE.test(hay)) {
      hasBattery = true;
      if (isPct && batterySocPct === null && /soc|charge|niveau|level|percent|batter/i.test(hay)) {
        const pct = parseNumeric(e.state);
        if (pct !== null && pct >= 0 && pct <= 100) batterySocPct = Math.round(pct);
      } else if (isPower) {
        const w = toWatts(e.state, e.unit);
        if (w !== null) {
          if (DISCHARGE_RE.test(hay)) {
            batteryDischargeW = Math.abs(w);
          } else if (CHARGE_RE.test(hay)) {
            batteryChargeW = Math.abs(w);
          } else if (batteryChargeW === null && batteryDischargeW === null) {
            // Convention: negative = charging, positive = discharging (or vice versa)
            if (w < 0) batteryChargeW = Math.abs(w);
            else if (w > 0) batteryDischargeW = w;
            else {
              batteryChargeW = 0;
              batteryDischargeW = 0;
            }
          }
        }
      }
      continue;
    }

    // Solar PV
    if (SOLAR_RE.test(hay)) {
      hasSolar = true;
      if (isPower && solarW === null) {
        const w = toWatts(e.state, e.unit);
        if (w !== null) solarW = Math.max(0, w);
        if (e.sparkline && e.sparkline.length > 1) solarSparkline = e.sparkline;
      } else if (isEnergy && solarDailyKwh === null && /jour|day|today|daily/i.test(hay)) {
        solarDailyKwh = toKwh(e.state, e.unit);
      }
      continue;
    }

    // Grid / Linky import & export
    if (GRID_EXPORT_RE.test(hay) && isPower && gridExportW === null) {
      hasGrid = true;
      const w = toWatts(e.state, e.unit);
      if (w !== null) gridExportW = Math.max(0, w);
      continue;
    }

    if (GRID_IMPORT_RE.test(hay)) {
      if (isPower && gridImportW === null) {
        hasGrid = true;
        const w = toWatts(e.state, e.unit);
        if (w !== null) {
          if (w < 0) {
            gridExportW = gridExportW ?? Math.abs(w);
            gridImportW = 0;
          } else {
            gridImportW = w;
          }
        }
        if (e.sparkline && e.sparkline.length > 1) powerSparkline = e.sparkline;
      } else if (isEnergy && gridDailyKwh === null && /jour|day|today|daily/i.test(hay)) {
        hasGrid = true;
        gridDailyKwh = toKwh(e.state, e.unit);
      }
      continue;
    }

    // General whole-home power load
    if (isPower && HOME_LOAD_RE.test(hay) && homeW === null) {
      const w = toWatts(e.state, e.unit);
      if (w !== null) homeW = Math.max(0, w);
      if (e.sparkline && e.sparkline.length > 1) powerSparkline = e.sparkline;
    }
  }

  // Fallback: compute whole-home load from energy balance if not directly reported
  if (homeW === null && (solarW !== null || gridImportW !== null || batteryDischargeW !== null)) {
    const balance =
      (solarW ?? 0) +
      (gridImportW ?? 0) -
      (gridExportW ?? 0) +
      (batteryDischargeW ?? 0) -
      (batteryChargeW ?? 0);
    if (balance >= 0) homeW = Math.round(balance);
  }

  // Fallback: general power sparkline
  if (powerSparkline.length === 0 && solarSparkline.length > 1) {
    powerSparkline = solarSparkline;
  }

  // Compute real-time self-sufficiency (autonomy %)
  let autonomyPct: number | null = null;
  if (homeW !== null && homeW > 0 && (hasSolar || hasBattery)) {
    const imported = gridImportW ?? 0;
    const ratio = Math.max(0, Math.min(1, (homeW - imported) / homeW));
    autonomyPct = Math.round(ratio * 100);
  }

  const foundAnything =
    isLinky ||
    hasSolar ||
    hasBattery ||
    hasGrid ||
    homeW !== null;

  if (!foundAnything) return null;

  return {
    isLinky,
    hasSolar,
    hasBattery,
    hasGrid: hasGrid || isLinky,
    gridImportW,
    gridExportW,
    solarW,
    homeW,
    batterySocPct,
    batteryChargeW,
    batteryDischargeW,
    solarDailyKwh,
    gridDailyKwh,
    autonomyPct,
    tariffLabel,
    tariffTone,
    powerSparkline,
  };
}

export interface EnergyCoachAdvice {
  tone: 'good' | 'warn' | 'critical';
  headline: string;
  detail: string;
  ctaLabel?: string;
}

/**
 * Generates actionable energy-saving recommendations by correlating Linky
 * tariffs (Tempo / HC-HP) and live solar surplus with household appliances.
 */
export function computeEnergyCoachAdvice(
  summary: EnergySummary | null,
): EnergyCoachAdvice | null {
  if (!summary) return null;

  const surplusW =
    summary.gridExportW !== null && summary.gridExportW >= 600
      ? summary.gridExportW
      : summary.solarW !== null && summary.homeW !== null
        ? summary.solarW - summary.homeW
        : 0;

  if (summary.tariffTone === 'red') {
    return {
      tone: 'critical',
      headline: 'Jour Tempo Rouge — différez vos cycles',
      detail: 'Privilégiez le départ différé ou attendez les heures creuses (22h–06h).',
      ctaLabel: 'Programmer',
    };
  }

  if (surplusW >= 600) {
    return {
      tone: 'good',
      headline: `Surplus solaire (+${formatWatts(surplusW)})`,
      detail: 'Moment idéal pour lancer lave-linge, lave-vaisselle ou recharge.',
      ctaLabel: 'Ouvrir options',
    };
  }

  if (summary.tariffTone === 'hc') {
    return {
      tone: 'good',
      headline: 'Heures Creuses actives',
      detail: 'Tarif optimal : lancez vos appareils énergivores maintenant.',
      ctaLabel: 'Voir appareil',
    };
  }

  if (summary.tariffTone === 'hp') {
    return {
      tone: 'warn',
      headline: 'Heures Pleines en cours',
      detail: 'Utilisez le départ différé pour décaler les cycles en heures creuses.',
      ctaLabel: 'Différer',
    };
  }

  return null;
}

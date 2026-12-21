import { AnimatePresence, motion } from 'framer-motion';
import { Lightbulb, Sun, X } from 'lucide-react';
import type { HAEntity } from '../schemas/ha';
import { clampNumber, extractRgbTuple } from '../utils/security';

interface LightControlModalProps {
  entity: HAEntity | null;
  onClose: () => void;
  onCallService: (
    domain: string,
    service: string,
    entityId: string,
    data?: Record<string, unknown>,
  ) => Promise<void>;
}

const RGB_PRESETS: Array<{ label: string; rgb: [number, number, number] }> = [
  { label: 'Chaud', rgb: [255, 196, 125] },
  { label: 'Ambre', rgb: [255, 152, 72] },
  { label: 'Neutre', rgb: [255, 244, 224] },
  { label: 'Azur', rgb: [148, 210, 255] },
  { label: 'Aurore', rgb: [244, 162, 196] },
  { label: 'Lavande', rgb: [186, 168, 255] },
];

export function LightControlModal({ entity, onClose, onCallService }: LightControlModalProps) {
  const isOn = entity?.state === 'on';
  const brightnessPct = entity
    ? Math.round((clampNumber(entity.attributes.brightness, 0, 255, 200) / 255) * 100)
    : 0;
  const rgb: [number, number, number] = entity
    ? extractRgbTuple(entity.attributes.rgb_color)
    : [255, 208, 138];
  const colorTemp = entity
    ? Math.round(clampNumber(entity.attributes.color_temp_kelvin, 2000, 6500, 3000))
    : 3000;

  return (
    <AnimatePresence>
      {entity && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center p-4 sm:items-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-950/50 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            role="dialog"
            aria-modal="true"
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            className="glass-modal relative z-10 w-full max-w-sm overflow-hidden p-6"
          >
            {/* Live halo preview */}
            {isOn && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-0 h-44 w-72 -translate-x-1/2 rounded-full opacity-35 blur-3xl transition-all duration-300"
                style={{ backgroundColor: `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})` }}
              />
            )}

            <div className="relative mb-6 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  {entity.friendly_name}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isOn ? `Allumée · ${brightnessPct}%` : 'Éteinte'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-1.5 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative space-y-6">
              <button
                type="button"
                onClick={() => void onCallService('light', 'toggle', entity.entity_id)}
                className={`flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-sm font-semibold transition active:scale-[0.98] ${
                  isOn
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-amber-400 text-slate-950'
                }`}
              >
                <Lightbulb className="h-4 w-4" />
                {isOn ? 'Éteindre' : 'Allumer'}
              </button>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Sun className="h-3.5 w-3.5 text-amber-500" />
                    Luminosité
                  </span>
                  <span className="tabular-nums">{brightnessPct}%</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={100}
                  value={Math.max(1, brightnessPct)}
                  onChange={(e) => {
                    const pct = Number(e.target.value);
                    void onCallService('light', 'turn_on', entity.entity_id, {
                      brightness_pct: pct,
                    });
                  }}
                  className="aura-slider w-full"
                  aria-label="Luminosité"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs font-medium text-slate-600 dark:text-slate-300">
                  <span>Température de couleur</span>
                  <span className="tabular-nums">{colorTemp} K</span>
                </div>
                <input
                  type="range"
                  min={2000}
                  max={6500}
                  step={100}
                  value={colorTemp}
                  onChange={(e) => {
                    void onCallService('light', 'turn_on', entity.entity_id, {
                      color_temp_kelvin: Number(e.target.value),
                    });
                  }}
                  className="aura-slider w-full"
                  aria-label="Température de couleur"
                />
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">Ambiances</p>
                <div className="grid grid-cols-3 gap-2">
                  {RGB_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        void onCallService('light', 'turn_on', entity.entity_id, {
                          rgb_color: preset.rgb,
                        })
                      }
                      className="flex items-center gap-2 rounded-xl border border-white/60 bg-white/60 px-2.5 py-2 text-xs font-medium text-slate-800 transition hover:bg-white dark:border-white/10 dark:bg-slate-800/70 dark:text-slate-100"
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded-full shadow-inner"
                        style={{
                          backgroundColor: `rgb(${preset.rgb[0]}, ${preset.rgb[1]}, ${preset.rgb[2]})`,
                        }}
                      />
                      <span className="truncate">{preset.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

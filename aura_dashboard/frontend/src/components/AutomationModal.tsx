import { useEffect, useState, type FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Home, Power, Save, Trash2, X } from 'lucide-react';
import type {
  AutomationAction,
  AutomationDraft,
  HAEntity,
  Weekday,
} from '../schemas/ha';
import { cleanDisplayName } from '../utils/security';

const AUTOMATION_DOMAINS = new Set([
  'light',
  'switch',
  'input_boolean',
  'fan',
  'cover',
  'climate',
  'media_player',
  'lock',
  'vacuum',
]);

const WEEKDAY_ITEMS: Array<{ id: Weekday; label: string }> = [
  { id: 'mon', label: 'Lun' },
  { id: 'tue', label: 'Mar' },
  { id: 'wed', label: 'Mer' },
  { id: 'thu', label: 'Jeu' },
  { id: 'fri', label: 'Ven' },
  { id: 'sat', label: 'Sam' },
  { id: 'sun', label: 'Dim' },
];

const WORKDAYS: Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri'];
const WEEKEND: Weekday[] = ['sat', 'sun'];
const ALL_DAYS: Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

interface AutomationModalProps {
  draft: AutomationDraft | null;
  entities: HAEntity[];
  onSave: (draft: AutomationDraft) => Promise<boolean>;
  onDelete: (id: string) => Promise<void>;
  onClose: () => void;
}

export function AutomationModal({
  draft,
  entities,
  onSave,
  onDelete,
  onClose,
}: AutomationModalProps) {
  const [alias, setAlias] = useState('');
  const [entityId, setEntityId] = useState('');
  const [actionType, setActionType] = useState<AutomationAction>('turn_on');
  const [triggerTime, setTriggerTime] = useState('20:00');
  const [weekdays, setWeekdays] = useState<Weekday[]>(ALL_DAYS);
  const [onlyIfHome, setOnlyIfHome] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const eligibleEntities = entities.filter((e) => AUTOMATION_DOMAINS.has(e.domain));

  useEffect(() => {
    if (!draft) return;
    setAlias(draft.alias);
    setEntityId(draft.entity_id || eligibleEntities[0]?.entity_id || '');
    setActionType(draft.action_type);
    setTriggerTime(draft.trigger_time);
    setWeekdays(draft.weekdays.length > 0 ? draft.weekdays : ALL_DAYS);
    setOnlyIfHome(draft.only_if_home);
    setEnabled(draft.enabled);
    setValidationError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  const toggleDay = (day: Weekday) => {
    setWeekdays((prev) => {
      if (prev.includes(day)) {
        if (prev.length === 1) return prev;
        return prev.filter((d) => d !== day);
      }
      return ALL_DAYS.filter((d) => prev.includes(d) || d === day);
    });
  };

  const selectedEntity = eligibleEntities.find((e) => e.entity_id === entityId);
  const isCover = selectedEntity?.domain === 'cover';
  const isLock = selectedEntity?.domain === 'lock';

  const onLabel = isCover ? 'Ouvrir' : isLock ? 'Déverrouiller' : 'Allumer';
  const offLabel = isCover ? 'Fermer' : isLock ? 'Verrouiller' : 'Éteindre';

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = alias.trim();
    if (trimmed.length < 2) {
      setValidationError('Donnez un nom d’au moins 2 caractères.');
      return;
    }
    if (!entityId) {
      setValidationError('Sélectionnez un appareil.');
      return;
    }
    if (weekdays.length === 0) {
      setValidationError('Choisissez au moins un jour.');
      return;
    }

    setValidationError(null);
    setSaving(true);
    try {
      const ok = await onSave({
        id: draft?.id,
        alias: trimmed,
        entity_id: entityId,
        action_type: actionType,
        trigger_time: triggerTime,
        weekdays,
        only_if_home: onlyIfHome,
        enabled,
        source_key: draft?.source_key,
      });
      if (ok) onClose();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!draft?.id) return;
    setSaving(true);
    try {
      await onDelete(draft.id);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {draft && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.form
            initial={{ opacity: 0, y: 40, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleSubmit(e)}
            role="dialog"
            aria-modal="true"
            aria-label={draft.id ? 'Modifier l’automatisation' : 'Créer une automatisation'}
            className="glass-card flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl p-5 sm:rounded-3xl sm:p-6"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200/60 pb-4 dark:border-white/10">
              <div>
                <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                  {draft.id ? 'Modifier l’automatisation' : 'Valider l’automatisation'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Créée nativement dans Home Assistant · modifiable à tout moment.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900/5 text-slate-600 hover:bg-slate-900/10 dark:bg-white/10 dark:text-slate-300"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex-1 space-y-4 overflow-y-auto pr-1">
              {validationError && (
                <p className="rounded-xl border border-rose-300/60 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-700 dark:text-rose-200">
                  {validationError}
                </p>
              )}

              <div>
                <label
                  htmlFor="aura-auto-alias"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Nom de l’automatisation
                </label>
                <input
                  id="aura-auto-alias"
                  type="text"
                  maxLength={80}
                  value={alias}
                  onChange={(e) => setAlias(e.target.value)}
                  placeholder="Ex. Salon le soir"
                  className="w-full rounded-xl border border-white/60 bg-white/85 px-3.5 py-2.5 text-sm font-medium text-slate-900 focus:outline-none dark:border-white/10 dark:bg-slate-800/80 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="aura-auto-entity"
                  className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  Appareil concerné
                </label>
                <select
                  id="aura-auto-entity"
                  value={entityId}
                  onChange={(e) => setEntityId(e.target.value)}
                  className="w-full rounded-xl border border-white/60 bg-white/85 px-3 py-2.5 text-sm font-medium text-slate-900 focus:outline-none dark:border-white/10 dark:bg-slate-800/80 dark:text-white"
                >
                  {eligibleEntities.map((ent) => (
                    <option key={ent.entity_id} value={ent.entity_id}>
                      {cleanDisplayName(ent.friendly_name)} ({ent.domain})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <span className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Action
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setActionType('turn_on')}
                      className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                        actionType === 'turn_on'
                          ? 'bg-amber-400 text-slate-950 shadow-sm'
                          : 'bg-slate-900/5 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                      }`}
                    >
                      {onLabel}
                    </button>
                    <button
                      type="button"
                      onClick={() => setActionType('turn_off')}
                      className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                        actionType === 'turn_off'
                          ? 'bg-slate-900 text-white shadow-sm dark:bg-white dark:text-slate-900'
                          : 'bg-slate-900/5 text-slate-600 dark:bg-white/10 dark:text-slate-300'
                      }`}
                    >
                      {offLabel}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="aura-auto-time"
                    className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Heure de déclenchement
                  </label>
                  <input
                    id="aura-auto-time"
                    type="time"
                    value={triggerTime}
                    onChange={(e) => setTriggerTime(e.target.value)}
                    className="w-full rounded-xl border border-white/60 bg-white/85 px-3 py-2 text-sm font-semibold tabular-nums text-slate-900 focus:outline-none dark:border-white/10 dark:bg-slate-800/80 dark:text-white"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Jours actifs
                  </span>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setWeekdays(WORKDAYS)}
                      className="rounded-full bg-slate-900/5 px-2 py-0.5 font-medium text-slate-600 hover:bg-slate-900/10 dark:bg-white/10 dark:text-slate-300"
                    >
                      Semaine
                    </button>
                    <button
                      type="button"
                      onClick={() => setWeekdays(WEEKEND)}
                      className="rounded-full bg-slate-900/5 px-2 py-0.5 font-medium text-slate-600 hover:bg-slate-900/10 dark:bg-white/10 dark:text-slate-300"
                    >
                      Week-end
                    </button>
                    <button
                      type="button"
                      onClick={() => setWeekdays(ALL_DAYS)}
                      className="rounded-full bg-slate-900/5 px-2 py-0.5 font-medium text-slate-600 hover:bg-slate-900/10 dark:bg-white/10 dark:text-slate-300"
                    >
                      Tous
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {WEEKDAY_ITEMS.map((day) => {
                    const active = weekdays.includes(day.id);
                    return (
                      <button
                        key={day.id}
                        type="button"
                        onClick={() => toggleDay(day.id)}
                        className={`rounded-xl py-2 text-xs font-semibold transition active:scale-95 ${
                          active
                            ? 'bg-indigo-600 text-white shadow-sm'
                            : 'bg-slate-900/5 text-slate-500 dark:bg-white/10 dark:text-slate-400'
                        }`}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => setOnlyIfHome((v) => !v)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/60 bg-white/65 px-4 py-3 text-left dark:border-white/10 dark:bg-slate-800/55"
                  aria-pressed={onlyIfHome}
                >
                  <span className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                    <Home className="h-4 w-4 text-emerald-500" />
                    Uniquement si quelqu’un est à la maison
                  </span>
                  <span
                    className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full transition-colors ${
                      onlyIfHome ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                        onlyIfHome ? 'translate-x-5' : 'translate-x-1'
                      }`}
                    />
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setEnabled((v) => !v)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-white/60 bg-white/65 px-4 py-3 text-left dark:border-white/10 dark:bg-slate-800/55"
                  aria-pressed={enabled}
                >
                  <span className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                    <Power className="h-4 w-4 text-cyan-500" />
                    Automatisation active
                  </span>
                  <span
                    className={`relative inline-flex h-5 w-10 shrink-0 items-center rounded-full transition-colors ${
                      enabled ? 'bg-cyan-500' : 'bg-slate-300 dark:bg-slate-600'
                    }`}
                  >
                    <span
                      className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                        enabled ? 'translate-x-5' : 'translate-x-1'
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>

            <div className="mt-5 flex items-center gap-2 border-t border-slate-200/60 pt-4 dark:border-white/10">
              {draft.id && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleDelete()}
                  className="inline-flex h-11 items-center gap-1.5 rounded-2xl bg-rose-500/12 px-4 text-xs font-semibold text-rose-700 transition hover:bg-rose-500/20 disabled:opacity-50 dark:text-rose-300"
                >
                  <Trash2 className="h-4 w-4" />
                  Supprimer
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="ml-auto inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-slate-800 disabled:opacity-50 sm:flex-initial dark:bg-white dark:text-slate-900"
              >
                <Save className="h-4 w-4" />
                {saving
                  ? 'Enregistrement…'
                  : draft.id
                    ? 'Enregistrer'
                    : 'Créer dans HA'}
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

import { Clock, Edit3, Plus, Sparkles, X } from 'lucide-react';
import type {
  AuraAutomation,
  AutomationDraft,
  AutomationSuggestion,
  HAEntity,
  Weekday,
} from '../schemas/ha';
import { cleanDisplayName } from '../utils/security';

interface AutomationsPanelProps {
  suggestions: AutomationSuggestion[];
  automations: AuraAutomation[];
  entities: HAEntity[];
  onOpenDraft: (draft: AutomationDraft) => void;
  onToggleEnabled: (auto: AuraAutomation) => Promise<void>;
  onDismissSuggestion: (key: string) => Promise<void>;
}

const DAY_SHORT: Record<Weekday, string> = {
  mon: 'Lun',
  tue: 'Mar',
  wed: 'Mer',
  thu: 'Jeu',
  fri: 'Ven',
  sat: 'Sam',
  sun: 'Dim',
};

function formatDaysLabel(days: Weekday[]): string {
  if (days.length === 7) return 'Tous les jours';
  if (
    days.length === 5 &&
    ['mon', 'tue', 'wed', 'thu', 'fri'].every((d) => days.includes(d as Weekday))
  ) {
    return 'Lun–Ven';
  }
  if (days.length === 2 && days.includes('sat') && days.includes('sun')) {
    return 'Week-end';
  }
  return days.map((d) => DAY_SHORT[d]).join(', ');
}

function actionVerb(entity: HAEntity | undefined, action: 'turn_on' | 'turn_off'): string {
  if (entity?.domain === 'cover') return action === 'turn_on' ? 'Ouvrir' : 'Fermer';
  if (entity?.domain === 'lock') return action === 'turn_on' ? 'Déverrouiller' : 'Verrouiller';
  return action === 'turn_on' ? 'Allumer' : 'Éteindre';
}

export function AutomationsPanel({
  suggestions,
  automations,
  entities,
  onOpenDraft,
  onToggleEnabled,
  onDismissSuggestion,
}: AutomationsPanelProps) {
  const byId = new Map(entities.map((e) => [e.entity_id, e]));

  const handleCreateBlank = () => {
    const firstEnt = entities.find((e) =>
      ['light', 'switch', 'cover', 'climate', 'fan', 'media_player', 'lock'].includes(e.domain),
    );
    onOpenDraft({
      alias: '',
      entity_id: firstEnt?.entity_id ?? '',
      action_type: 'turn_on',
      trigger_time: '20:00',
      weekdays: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
      only_if_home: false,
      enabled: true,
    });
  };

  return (
    <section className="space-y-3" aria-label="Automatisations intelligentes">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-indigo-500" />
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Automatisations intelligentes
          </h2>
        </div>
        <button
          type="button"
          onClick={handleCreateBlank}
          className="glass-pill inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-white/90 active:scale-95 dark:text-indigo-300"
        >
          <Plus className="h-3.5 w-3.5" />
          Créer
        </button>
      </div>

      {suggestions.length === 0 && automations.length === 0 ? (
        <div className="glass-card flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 text-xs text-slate-500 dark:text-slate-400">
          <span>
            Aura analyse vos habitudes en continu (app et interrupteurs physiques) et vous
            proposera automatiquement des routines dès qu’un motif fiable se répète.
          </span>
        </div>
      ) : (
        <div className="space-y-2.5">
          {/* Learned routine suggestions */}
          {suggestions.map((sug) => {
            const ent = byId.get(sug.entity_id);
            const name = ent ? cleanDisplayName(ent.friendly_name) : sug.entity_id;
            const verb = actionVerb(ent, sug.action_type);
            return (
              <article
                key={sug.suggestion_key}
                className="glass-card flex flex-col justify-between gap-3 border-indigo-300/60 p-4 sm:flex-row sm:items-center dark:border-indigo-400/30"
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                      Suggestion · {sug.confidence}%
                    </span>
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Détectée {sug.occurrences}×
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {verb} <span className="text-indigo-600 dark:text-indigo-300">{name}</span>{' '}
                    vers <span className="tabular-nums">{sug.trigger_time}</span>
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {formatDaysLabel(sug.weekdays)} · Vous pourrez tout modifier avant et après
                    création.
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onOpenDraft({
                        alias: `${verb} ${name}`,
                        entity_id: sug.entity_id,
                        action_type: sug.action_type,
                        trigger_time: sug.trigger_time,
                        weekdays: sug.weekdays,
                        only_if_home: false,
                        enabled: true,
                        source_key: sug.suggestion_key,
                      })
                    }
                    className="rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 active:scale-95"
                  >
                    Valider & Modifier
                  </button>
                  <button
                    type="button"
                    onClick={() => void onDismissSuggestion(sug.suggestion_key)}
                    className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900/5 text-slate-500 transition hover:bg-rose-500/15 hover:text-rose-600 dark:bg-white/10 dark:text-slate-400"
                    aria-label={`Ignorer la suggestion ${name}`}
                    title="Ignorer"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })}

          {/* Existing editable Aura-managed native HA automations */}
          {automations.length > 0 && (
            <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
              {automations.map((auto) => {
                const ent = byId.get(auto.entity_id);
                const verb = actionVerb(ent, auto.action_type);
                return (
                  <article
                    key={auto.id}
                    className="glass-card flex items-center justify-between gap-3 px-4 py-3.5"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {auto.alias}
                        </p>
                        {auto.synced_to_ha && (
                          <span className="shrink-0 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                            Native HA
                          </span>
                        )}
                      </div>
                      <p className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                        <Clock className="h-3 w-3 shrink-0" />
                        <span className="font-semibold tabular-nums">{auto.trigger_time}</span>
                        <span>· {formatDaysLabel(auto.weekdays)}</span>
                        <span>· {verb}</span>
                        {auto.only_if_home && <span>· Si présent</span>}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void onToggleEnabled(auto)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                          auto.enabled ? 'bg-cyan-500' : 'bg-slate-300 dark:bg-slate-600'
                        }`}
                        aria-label={`${auto.enabled ? 'Désactiver' : 'Activer'} ${auto.alias}`}
                        aria-pressed={auto.enabled}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                            auto.enabled ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenDraft({
                            id: auto.id,
                            alias: auto.alias,
                            entity_id: auto.entity_id,
                            action_type: auto.action_type,
                            trigger_time: auto.trigger_time,
                            weekdays: auto.weekdays,
                            only_if_home: auto.only_if_home,
                            enabled: auto.enabled,
                            source_key: auto.source_key,
                          })
                        }
                        className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-900/5 text-slate-600 transition hover:bg-slate-900/15 dark:bg-white/10 dark:text-slate-300"
                        aria-label={`Modifier ${auto.alias}`}
                        title="Modifier"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}

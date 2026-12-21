import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  Copy,
  Link2,
  Monitor,
  Moon,
  Rocket,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import type { InboxItem, ThemeMode } from '../schemas/ha';

interface InboxDrawerProps {
  open: boolean;
  inbox: InboxItem[];
  quarantinedCount: number;
  panelPath: string;
  theme: ThemeMode;
  editMode: boolean;
  onClose: () => void;
  onThemeChange: (theme: ThemeMode) => Promise<void>;
  onToggleEditMode: () => void;
  onInboxAction: (entityId: string, action: 'accept' | 'dismiss') => Promise<void>;
  onResetLearning: () => Promise<void>;
  onReplayIntro: () => void;
}

const THEME_OPTIONS: Array<{ value: ThemeMode; label: string; icon: typeof Sun }> = [
  { value: 'light', label: 'Clair', icon: Sun },
  { value: 'dark', label: 'Sombre', icon: Moon },
  { value: 'auto', label: 'Auto', icon: Monitor },
];

export function InboxDrawer({
  open,
  inbox,
  quarantinedCount,
  panelPath,
  theme,
  editMode,
  onClose,
  onThemeChange,
  onToggleEditMode,
  onInboxAction,
  onResetLearning,
  onReplayIntro,
}: InboxDrawerProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<'path' | 'url' | null>(null);

  const normalizedPath = panelPath.startsWith('/') ? panelPath : `/${panelPath}`;
  const fullUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${normalizedPath}` : normalizedPath;

  const copyText = async (value: string, target: 'path' | 'url') => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(value);
      } else {
        const ta = document.createElement('textarea');
        ta.value = value;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget((cur) => (cur === target ? null : cur)), 2000);
    } catch {
      // Clipboard blocked by iframe policy; text stays selectable for manual copy.
    }
  };

  const handleReset = async () => {
    await onResetLearning();
    setConfirmReset(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.aside
            role="dialog"
            aria-modal="true"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', stiffness: 320, damping: 32 }}
            className="glass-modal relative z-10 flex h-full w-full max-w-md flex-col rounded-none border-l p-6 sm:rounded-l-3xl"
          >
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                  Paramètres & Inbox
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Auto-découverte, apparence et apprentissage local.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-full p-2 text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
                aria-label="Fermer les paramètres"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto pr-1">
              {/* Theme selector */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Thème adaptatif
                </h3>
                <div className="grid grid-cols-3 gap-2">
                  {THEME_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const selected = theme === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => void onThemeChange(opt.value)}
                        className={`flex flex-col items-center gap-1.5 rounded-2xl border px-3 py-3 text-xs font-medium transition ${
                          selected
                            ? 'border-amber-400 bg-amber-500/15 text-amber-800 dark:text-amber-200'
                            : 'border-white/50 bg-white/50 text-slate-600 hover:bg-white/80 dark:border-white/10 dark:bg-slate-800/50 dark:text-slate-300'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Direct startup link for HA Companion & browsers */}
              <section className="space-y-3 rounded-2xl border border-white/50 bg-white/55 p-4 dark:border-white/10 dark:bg-slate-800/45">
                <div className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-sky-500" />
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Démarrage & Accès direct
                  </h3>
                </div>

                <div className="space-y-2">
                  <div>
                    <p className="mb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      Chemin pour HA Companion (Page de démarrage)
                    </p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 truncate rounded-xl bg-slate-900/5 px-3 py-2 text-xs font-medium text-slate-800 select-all dark:bg-slate-950/60 dark:text-slate-200">
                        {normalizedPath}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copyText(normalizedPath, 'path')}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition active:scale-95 ${
                          copiedTarget === 'path'
                            ? 'bg-emerald-500 text-white'
                            : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900'
                        }`}
                      >
                        {copiedTarget === 'path' ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Copié
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copier
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <p className="mb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      URL complète (Tablette / Kiosk / Favori)
                    </p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 truncate rounded-xl bg-slate-900/5 px-3 py-2 text-xs font-medium text-slate-800 select-all dark:bg-slate-950/60 dark:text-slate-200">
                        {fullUrl}
                      </code>
                      <button
                        type="button"
                        onClick={() => void copyText(fullUrl, 'url')}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition active:scale-95 ${
                          copiedTarget === 'url'
                            ? 'bg-emerald-500 text-white'
                            : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900'
                        }`}
                      >
                        {copiedTarget === 'url' ? (
                          <>
                            <Check className="h-3.5 w-3.5" />
                            Copié
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            Copier
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                  Sur Android : <strong>Paramètres → Application compagnon → Serveur → Page de
                  démarrage</strong>. Sur iOS / tablette : utilisez le chemin ou l’URL comme
                  raccourci ou page d’accueil.
                </p>
              </section>

              {/* Edit mode */}
              <section className="rounded-2xl border border-white/50 bg-white/55 p-4 dark:border-white/10 dark:bg-slate-800/45">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <SlidersHorizontal className="h-4 w-4 text-amber-500" />
                    <div>
                      <p className="text-sm font-medium text-slate-900 dark:text-white">
                        Mode Édition
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Épingler ou masquer des tuiles d’accès rapide
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleEditMode}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      editMode
                        ? 'bg-amber-500 text-white'
                        : 'bg-slate-900/10 text-slate-700 dark:bg-white/10 dark:text-slate-200'
                    }`}
                  >
                    {editMode ? 'Actif' : 'Activer'}
                  </button>
                </div>
              </section>

              {/* Auto-discovery Inbox */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                    Inbox — Nouveaux équipements
                  </h3>
                  <span className="text-xs font-medium text-slate-500">{inbox.length}</span>
                </div>

                {inbox.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-slate-300/80 py-5 text-center text-xs text-slate-500 dark:border-slate-700">
                    Aucun nouvel équipement en attente.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {inbox.map((item) => (
                      <div
                        key={item.entity_id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-white/60 bg-white/65 px-4 py-3 dark:border-white/10 dark:bg-slate-800/60"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                            {item.friendly_name}
                          </p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {item.domain}
                            {item.device_class ? ` · ${item.device_class}` : ''}
                          </p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => void onInboxAction(item.entity_id, 'accept')}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-700 transition hover:bg-emerald-500 hover:text-white dark:text-emerald-300"
                            title="Afficher"
                            aria-label={`Afficher ${item.friendly_name}`}
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void onInboxAction(item.entity_id, 'dismiss')}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-500/15 text-rose-700 transition hover:bg-rose-500 hover:text-white dark:text-rose-300"
                            title="Masquer"
                            aria-label={`Masquer ${item.friendly_name}`}
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2 rounded-2xl bg-slate-900/5 px-3.5 py-2.5 text-xs text-slate-600 dark:bg-white/5 dark:text-slate-400">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-500" />
                  <span>
                    {quarantinedCount} entité{quarantinedCount > 1 ? 's' : ''} technique
                    {quarantinedCount > 1 ? 's' : ''} isolée{quarantinedCount > 1 ? 's' : ''} (RSSI,
                    linkquality, mises à jour).
                  </span>
                </div>
              </section>

              {/* Reset learning */}
              <section className="space-y-2.5 border-t border-slate-200/70 pt-5 dark:border-slate-800">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Expérience & Apprentissage
                </h3>
                <button
                  type="button"
                  onClick={onReplayIntro}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl border border-indigo-300/60 bg-indigo-500/10 px-4 py-2.5 text-sm font-medium text-indigo-700 transition hover:bg-indigo-500/20 dark:border-indigo-500/30 dark:text-indigo-200"
                >
                  <Rocket className="h-4 w-4" />
                  Revoir l’animation de décollage
                </button>
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="flex w-full items-center justify-center gap-2 rounded-2xl border border-rose-300/60 bg-rose-500/10 px-4 py-2.5 text-sm font-medium text-rose-700 transition hover:bg-rose-500/20 dark:border-rose-500/30 dark:text-rose-300"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Réinitialiser l’apprentissage
                  </button>
                ) : (
                  <div className="space-y-2 rounded-2xl border border-rose-400/50 bg-rose-500/10 p-3">
                    <p className="text-xs text-rose-800 dark:text-rose-200">
                      Confirmer la suppression de l’historique d’usage local (SQLite) ?
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => void handleReset()}
                        className="flex-1 rounded-xl bg-rose-600 py-2 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        Confirmer
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="flex-1 rounded-xl bg-white/70 py-2 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                      >
                        Annuler
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}

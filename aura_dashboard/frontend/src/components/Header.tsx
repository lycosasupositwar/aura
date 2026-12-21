import { useEffect, useState } from 'react';
import { CloudSun, Inbox, Lock, Monitor, SlidersHorizontal, Sparkles, Wifi, WifiOff } from 'lucide-react';
import type { HAEntity } from '../schemas/ha';
import { clampNumber, isServicePerson } from '../utils/security';

interface HeaderProps {
  weatherEntity?: HAEntity;
  persons: HAEntity[];
  demoMode: boolean;
  connected: boolean;
  pendingInboxCount: number;
  editMode: boolean;
  guestMode: boolean;
  onToggleEditMode: () => void;
  onOpenSettings: () => void;
  onEnterScreensaver: () => void;
  onExitGuestMode: () => void;
}

function getGreeting(hour: number): string {
  if (hour < 6) return 'Bonne nuit';
  if (hour < 12) return 'Bonjour';
  if (hour < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

function formatWeatherCondition(state: string | undefined): string {
  switch (state) {
    case 'sunny':
    case 'clear-night':
      return 'Dégagé';
    case 'partlycloudy':
      return 'Éclaircies';
    case 'cloudy':
      return 'Nuageux';
    case 'rainy':
      return 'Pluie';
    case 'snowy':
      return 'Neige';
    default:
      return 'Calme';
  }
}

export function Header({
  weatherEntity,
  persons,
  demoMode,
  connected,
  pendingInboxCount,
  editMode,
  guestMode,
  onToggleEditMode,
  onOpenSettings,
  onEnterScreensaver,
  onExitGuestMode,
}: HeaderProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const greeting = getGreeting(now.getHours());
  const dateLabel = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(now);
  const timeLabel = new Intl.DateTimeFormat('fr-FR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(now);

  const weatherTemp = weatherEntity
    ? clampNumber(weatherEntity.attributes.temperature, -40, 60, 19)
    : null;

  const realPersons = persons.filter((p) => !isServicePerson(p));

  return (
    <header className="space-y-3">
      {/* Row 1: Greeting + top-right action buttons (never wraps awkwardly on mobile) */}
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="mb-1 flex items-center gap-2 text-[11px] font-medium uppercase tracking-widest text-slate-500 dark:text-slate-400">
            <span className="truncate capitalize">{dateLabel}</span>
            <span>·</span>
            <span>{timeLabel}</span>
            {demoMode ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold tracking-wider text-amber-700 dark:text-amber-300">
                <Sparkles className="h-3 w-3" />
                DÉMO
              </span>
            ) : connected ? (
              <Wifi className="h-3.5 w-3.5 shrink-0 text-emerald-500" />
            ) : (
              <WifiOff className="h-3.5 w-3.5 shrink-0 text-rose-500" />
            )}
          </div>
          <h1 className="text-3xl font-semibold tracking-tight text-slate-900 dark:text-white sm:text-4xl">
            {greeting}
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-2 pt-1">
          {guestMode ? (
            <button
              type="button"
              onClick={onExitGuestMode}
              className="glass-pill flex h-10 items-center gap-2 bg-indigo-500/15 px-3.5 text-xs font-semibold text-indigo-800 ring-1 ring-indigo-400/40 transition hover:bg-indigo-500/25 active:scale-95 dark:text-indigo-200"
              aria-label="Quitter le mode Invité"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Mode Invité</span>
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onEnterScreensaver}
                className="glass-pill flex h-10 w-10 items-center justify-center text-slate-700 transition hover:bg-white/90 active:scale-95 dark:text-slate-200 dark:hover:bg-slate-800/80"
                aria-label="Mode veille tablette"
                title="Mode veille"
              >
                <Monitor className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={onToggleEditMode}
                className={`glass-pill flex h-10 items-center gap-2 px-3 text-sm font-medium transition active:scale-95 ${
                  editMode
                    ? 'bg-amber-500/15 text-amber-800 ring-2 ring-amber-400/70 dark:text-amber-200'
                    : 'hover:bg-white/90 dark:hover:bg-slate-800/80'
                }`}
                aria-pressed={editMode}
                aria-label={editMode ? 'Terminer l’organisation' : 'Organiser le dashboard'}
              >
                <SlidersHorizontal className="h-4 w-4" />
                <span className="hidden sm:inline">{editMode ? 'Terminé' : 'Organiser'}</span>
              </button>

              <button
                type="button"
                onClick={onOpenSettings}
                className="glass-pill relative flex h-10 items-center gap-2 px-3 text-sm font-medium transition hover:bg-white/90 active:scale-95 dark:hover:bg-slate-800/80"
                aria-label="Ouvrir les paramètres et l'Inbox"
              >
                <Inbox className="h-4 w-4" />
                <span className="hidden sm:inline">Paramètres</span>
                {pendingInboxCount > 0 && (
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-amber-500 px-1.5 text-[11px] font-bold text-white shadow-sm">
                    {pendingInboxCount}
                  </span>
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Row 2: Weather + Real Presence pills */}
      {(weatherTemp !== null || realPersons.length > 0) && (
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
          {weatherEntity && weatherTemp !== null && (
            <div className="glass-pill flex shrink-0 items-center gap-2 px-3.5 py-2 text-xs">
              <CloudSun className="h-4 w-4 text-amber-500" />
              <span className="font-semibold tabular-nums">{weatherTemp.toFixed(1)}°</span>
              <span className="text-slate-500 dark:text-slate-400">
                {formatWeatherCondition(weatherEntity.state)}
              </span>
            </div>
          )}

          {realPersons.length > 0 && (
            <div className="glass-pill flex shrink-0 items-center gap-3 px-3.5 py-2 text-xs">
              {realPersons.slice(0, 5).map((p) => {
                const home = p.state === 'home';
                return (
                  <span
                    key={p.entity_id}
                    className="inline-flex items-center gap-1.5 font-medium text-slate-700 dark:text-slate-200"
                    title={`${p.friendly_name} : ${home ? 'À la maison' : 'Absent'}`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        home ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]' : 'bg-slate-400/60'
                      }`}
                    />
                    <span>{p.friendly_name}</span>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}
    </header>
  );
}

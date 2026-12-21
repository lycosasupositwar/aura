import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Grid2x2,
  Home,
  Lightbulb,
  Search,
  Sparkles,
  Thermometer,
  Tv,
  X,
  type LucideIcon,
} from 'lucide-react';

export type NavTab = 'today' | 'lights' | 'climate_covers' | 'actions' | 'media' | 'all';

export interface NavTabOption {
  id: NavTab;
  label: string;
  badge?: number;
}

interface NavigationBarProps {
  tabs: NavTabOption[];
  activeTab: NavTab;
  searchQuery: string;
  onSelectTab: (tab: NavTab) => void;
  onSearchChange: (value: string) => void;
}

const TAB_ICONS: Record<NavTab, LucideIcon> = {
  today: Home,
  lights: Lightbulb,
  climate_covers: Thermometer,
  actions: Sparkles,
  media: Tv,
  all: Grid2x2,
};

export function NavigationBar({
  tabs,
  activeTab,
  searchQuery,
  onSelectTab,
  onSearchChange,
}: NavigationBarProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const showSearchInput = searchOpen || searchQuery.length > 0;

  return (
    <div className="sticky top-2.5 z-30 flex items-center gap-2">
      {/* Compact scrollable pill nav with scrollbar completely hidden */}
      <nav
        aria-label="Navigation par catégorie"
        className="glass-pill no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto p-1.5"
      >
        {tabs.map((tab) => {
          const Icon = TAB_ICONS[tab.id];
          const isActive = activeTab === tab.id && searchQuery.trim() === '';
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onSelectTab(tab.id);
                if (searchQuery) onSearchChange('');
                setSearchOpen(false);
              }}
              className={`relative flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition active:scale-95 ${
                isActive
                  ? 'text-white dark:text-slate-950'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
              }`}
            >
              {isActive && (
                <motion.span
                  layoutId="activeNavPill"
                  transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-full bg-slate-900 shadow-sm dark:bg-white"
                />
              )}
              <Icon className="relative z-10 h-3.5 w-3.5" />
              <span className="relative z-10">{tab.label}</span>
              {tab.badge !== undefined && tab.badge > 0 && (
                <span
                  className={`relative z-10 ml-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                    isActive
                      ? 'bg-amber-400 text-slate-950'
                      : 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Expandable search toggle so mobile stays a single sleek sticky bar */}
      <AnimatePresence mode="wait" initial={false}>
        {showSearchInput ? (
          <motion.div
            key="search-open"
            initial={{ opacity: 0, scale: 0.94, width: 48 }}
            animate={{ opacity: 1, scale: 1, width: 220 }}
            exit={{ opacity: 0, scale: 0.94, width: 48 }}
            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            className="glass-pill flex h-11 shrink-0 items-center gap-2 px-3.5"
          >
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Rechercher…"
              className="w-full min-w-0 bg-transparent text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
              aria-label="Rechercher un appareil"
            />
            <button
              type="button"
              onClick={() => {
                onSearchChange('');
                setSearchOpen(false);
              }}
              className="rounded-full p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800"
              aria-label="Fermer la recherche"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        ) : (
          <motion.button
            key="search-closed"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            type="button"
            onClick={() => setSearchOpen(true)}
            className="glass-pill flex h-11 w-11 shrink-0 items-center justify-center text-slate-700 transition hover:bg-white/90 active:scale-95 dark:text-slate-200 dark:hover:bg-slate-800/80"
            aria-label="Rechercher un appareil"
          >
            <Search className="h-4 w-4" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}

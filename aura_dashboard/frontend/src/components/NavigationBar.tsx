import { motion } from 'framer-motion';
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
  return (
    <div className="sticky top-3 z-30 flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
      <nav
        aria-label="Navigation par catégorie"
        className="glass-pill flex items-center gap-1 overflow-x-auto p-1.5"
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
              }}
              className={`relative flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition ${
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

      {/* Instant live search & direct control */}
      <div className="glass-pill flex items-center gap-2 px-3.5 py-2 lg:w-72">
        <Search className="h-4 w-4 shrink-0 text-slate-400" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Rechercher un appareil…"
          className="w-full bg-transparent text-xs font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
          aria-label="Rechercher un appareil"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => onSearchChange('')}
            className="rounded-full p-0.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800"
            aria-label="Effacer la recherche"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}

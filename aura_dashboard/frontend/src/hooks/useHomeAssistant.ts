import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AutomationsResponseSchema,
  BootstrapResponseSchema,
  EMPTY_ECOSYSTEM,
  EMPTY_LEARNING_STATUS,
  ScoresResponseSchema,
  WSMessageSchema,
  type AuraAutomation,
  type AutomationDraft,
  type AutomationSuggestion,
  type ContextualScore,
  type CustomEntityType,
  type EcosystemProfile,
  type EntityPreference,
  type HAArea,
  type HAEntity,
  type HouseMode,
  type InboxItem,
  type LearningStatus,
  type ThemeMode,
} from '../schemas/ha';
import { MOCK_BOOTSTRAP } from '../data/mockData';

function resolveApiUrl(path: string): string {
  // Relative URL works transparently inside Home Assistant Ingress subpaths.
  return `./${path.replace(/^\/+/, '')}`;
}

function resolveWsUrl(path: string): string {
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const basePath = window.location.pathname.endsWith('/')
    ? window.location.pathname
    : `${window.location.pathname.replace(/\/[^/]*$/, '')}/`;
  return `${protocol}//${window.location.host}${basePath}${path.replace(/^\/+/, '')}`;
}

export interface UseHomeAssistantState {
  loading: boolean;
  demoMode: boolean;
  connected: boolean;
  areas: HAArea[];
  entities: HAEntity[];
  preferences: Record<string, EntityPreference>;
  scores: ContextualScore[];
  learning: LearningStatus;
  automationSuggestions: AutomationSuggestion[];
  automations: AuraAutomation[];
  inbox: InboxItem[];
  quarantinedCount: number;
  ecosystem: EcosystemProfile;
  panelPath: string;
  introSeen: boolean;
  theme: ThemeMode;
  houseMode: HouseMode;
  kioskIdleMinutes: number;
  guestMode: boolean;
  guestPinConfigured: boolean;
  error: string | null;
  callService: (
    domain: string,
    service: string,
    entityId: string,
    data?: Record<string, unknown>,
  ) => Promise<void>;
  togglePin: (entityId: string) => Promise<void>;
  toggleHide: (entityId: string) => Promise<void>;
  setCustomType: (entityId: string, customType: CustomEntityType) => Promise<void>;
  setTheme: (theme: ThemeMode) => Promise<void>;
  markIntroSeen: () => Promise<void>;
  handleInboxAction: (entityId: string, action: 'accept' | 'dismiss') => Promise<void>;
  resetLearning: () => Promise<void>;
  saveAutomation: (draft: AutomationDraft) => Promise<boolean>;
  deleteAutomation: (id: string) => Promise<void>;
  dismissSuggestion: (suggestionKey: string) => Promise<void>;
  setHouseMode: (mode: HouseMode) => Promise<void>;
  setKioskIdleMinutes: (minutes: number) => Promise<void>;
  setGuestMode: (enabled: boolean) => Promise<void>;
  setGuestPin: (pin: string) => Promise<boolean>;
  unlockGuestMode: (pin: string) => Promise<boolean>;
}

export function useHomeAssistant(): UseHomeAssistantState {
  const [loading, setLoading] = useState(true);
  const [demoMode, setDemoMode] = useState(false);
  const [connected, setConnected] = useState(false);
  const [areas, setAreas] = useState<HAArea[]>([]);
  const [entities, setEntities] = useState<HAEntity[]>([]);
  const [preferences, setPreferences] = useState<Record<string, EntityPreference>>({});
  const [scores, setScores] = useState<ContextualScore[]>([]);
  const [learning, setLearning] = useState<LearningStatus>(EMPTY_LEARNING_STATUS);
  const [automationSuggestions, setAutomationSuggestions] = useState<AutomationSuggestion[]>([]);
  const [automations, setAutomations] = useState<AuraAutomation[]>([]);
  const [inbox, setInbox] = useState<InboxItem[]>([]);
  const [quarantinedCount, setQuarantinedCount] = useState(0);
  const [ecosystem, setEcosystem] = useState<EcosystemProfile>(EMPTY_ECOSYSTEM);
  const [panelPath, setPanelPath] = useState('/aura_dashboard');
  const [introSeen, setIntroSeen] = useState(true);
  const [theme, setThemeState] = useState<ThemeMode>('auto');
  const [houseMode, setHouseModeState] = useState<HouseMode>('home');
  const [kioskIdleMinutes, setKioskIdleMinutesState] = useState(0);
  const [guestMode, setGuestModeState] = useState(false);
  const [guestPinConfigured, setGuestPinConfigured] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const demoModeRef = useRef(false);
  demoModeRef.current = demoMode;
  const scoreRefreshTimerRef = useRef<number | undefined>(undefined);

  const applyBootstrap = useCallback((raw: unknown) => {
    const parsed = BootstrapResponseSchema.parse(raw);
    setDemoMode(parsed.demo_mode);
    setConnected(parsed.ha_connected);
    setAreas(parsed.areas);
    setEntities(parsed.entities);
    const prefMap: Record<string, EntityPreference> = {};
    for (const p of parsed.preferences) {
      prefMap[p.entity_id] = p;
    }
    setPreferences(prefMap);
    setScores(parsed.scores);
    setLearning(parsed.learning);
    setAutomationSuggestions(parsed.automation_suggestions);
    setAutomations(parsed.automations);
    setInbox(parsed.inbox);
    setQuarantinedCount(parsed.quarantined_count);
    setEcosystem(parsed.ecosystem);
    setPanelPath(parsed.panel_path);
    setIntroSeen(parsed.intro_seen);
    setThemeState(parsed.theme);
    setHouseModeState(parsed.house_mode);
    setKioskIdleMinutesState(parsed.kiosk_idle_minutes);
    setGuestModeState(parsed.guest_mode);
    setGuestPinConfigured(parsed.guest_pin_configured);
  }, []);

  const refreshScores = useCallback(async () => {
    if (demoModeRef.current) return;
    try {
      const res = await fetch(resolveApiUrl('api/usage/scores'), {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return;
      const json: unknown = await res.json();
      const parsed = ScoresResponseSchema.safeParse(json);
      if (!parsed.success) return;
      setScores(parsed.data.scores);
      if (parsed.data.learning) {
        setLearning(parsed.data.learning);
      }
    } catch {
      // Ignore transient network errors during background score refresh.
    }
  }, []);

  useEffect(() => {
    return () => {
      if (scoreRefreshTimerRef.current !== undefined) {
        window.clearTimeout(scoreRefreshTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (loading || demoMode) return;
    const intervalId = window.setInterval(() => {
      void refreshScores();
    }, 600_000);
    return () => window.clearInterval(intervalId);
  }, [loading, demoMode, refreshScores]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch(resolveApiUrl('api/bootstrap'), {
          credentials: 'same-origin',
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json: unknown = await res.json();
        if (!active) return;
        applyBootstrap(json);
        setError(null);
      } catch {
        // Outside Home Assistant / backend offline -> seamless local Demo Mode.
        if (!active) return;
        applyBootstrap(MOCK_BOOTSTRAP);
        setError(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [applyBootstrap]);

  // WebSocket live sync with automatic exponential backoff reconnect.
  useEffect(() => {
    if (loading || demoMode) return;
    let closedByEffect = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: number | undefined;
    let backoff = 2000;

    const connect = () => {
      if (closedByEffect) return;
      try {
        socket = new WebSocket(resolveWsUrl('api/ws'));
      } catch {
        scheduleReconnect();
        return;
      }

      socket.onopen = () => {
        backoff = 2000;
        setConnected(true);
      };

      socket.onmessage = (event) => {
        try {
          const parsedJson: unknown = JSON.parse(String(event.data));
          const msg = WSMessageSchema.safeParse(parsedJson);
          if (!msg.success) return;

          if (msg.data.type === 'state_changed') {
            const updated = msg.data.payload;
            setEntities((prev) => {
              const idx = prev.findIndex((e) => e.entity_id === updated.entity_id);
              if (idx === -1) return [...prev, updated];
              const next = [...prev];
              const existing = prev[idx];
              next[idx] =
                existing?.sparkline && !updated.sparkline
                  ? { ...updated, sparkline: existing.sparkline }
                  : updated;
              return next;
            });
          } else if (msg.data.type === 'areas_updated') {
            setAreas(msg.data.payload);
          } else if (msg.data.type === 'inbox_new') {
            const item = msg.data.payload;
            setInbox((prev) => {
              if (prev.some((i) => i.entity_id === item.entity_id)) return prev;
              return [item, ...prev];
            });
          } else if (msg.data.type === 'ecosystem_updated') {
            setEcosystem(msg.data.payload);
          }
        } catch {
          // Ignore malformed frames silently.
        }
      };

      socket.onclose = () => {
        setConnected(false);
        scheduleReconnect();
      };
      socket.onerror = () => {
        socket?.close();
      };
    };

    const scheduleReconnect = () => {
      if (closedByEffect) return;
      reconnectTimer = window.setTimeout(() => {
        backoff = Math.min(backoff * 1.8, 25000);
        connect();
      }, backoff);
    };

    connect();
    return () => {
      closedByEffect = true;
      if (reconnectTimer !== undefined) window.clearTimeout(reconnectTimer);
      socket?.close();
    };
  }, [loading, demoMode]);

  const applyLocalServiceOptimistic = useCallback(
    (domain: string, service: string, entityId: string, data?: Record<string, unknown>) => {
      setEntities((prev) =>
        prev.map((ent) => {
          if (ent.entity_id !== entityId) return ent;
          const nextAttrs = { ...ent.attributes };
          let nextState = ent.state;

          if (domain === 'light') {
            if (service === 'turn_on') {
              nextState = 'on';
              if (data?.brightness !== undefined) nextAttrs.brightness = data.brightness;
              if (data?.brightness_pct !== undefined && typeof data.brightness_pct === 'number') {
                nextAttrs.brightness = Math.round(data.brightness_pct * 2.55);
              }
              if (data?.rgb_color !== undefined) nextAttrs.rgb_color = data.rgb_color;
              if (data?.color_temp_kelvin !== undefined) {
                nextAttrs.color_temp_kelvin = data.color_temp_kelvin;
              }
            } else if (service === 'turn_off') {
              nextState = 'off';
            } else if (service === 'toggle') {
              nextState = ent.state === 'on' ? 'off' : 'on';
            }
          } else if (domain === 'switch' || domain === 'fan') {
            if (service === 'turn_on') nextState = 'on';
            else if (service === 'turn_off') nextState = 'off';
            else if (service === 'toggle') nextState = ent.state === 'on' ? 'off' : 'on';
            if (data?.percentage !== undefined) nextAttrs.percentage = data.percentage;
          } else if (domain === 'climate') {
            if (data?.temperature !== undefined) nextAttrs.temperature = data.temperature;
            if (typeof data?.hvac_mode === 'string') {
              nextState = data.hvac_mode;
              nextAttrs.hvac_mode = data.hvac_mode;
            }
          } else if (domain === 'cover') {
            if (service === 'open_cover') {
              nextState = 'open';
              nextAttrs.current_position = 100;
            } else if (service === 'close_cover') {
              nextState = 'closed';
              nextAttrs.current_position = 0;
            } else if (service === 'set_cover_position' && typeof data?.position === 'number') {
              nextAttrs.current_position = data.position;
              nextState = data.position === 0 ? 'closed' : 'open';
            }
          } else if (domain === 'lock') {
            nextState = service === 'lock' ? 'locked' : 'unlocked';
          } else if (domain === 'alarm_control_panel') {
            if (service === 'alarm_arm_home') nextState = 'armed_home';
            else if (service === 'alarm_arm_away') nextState = 'armed_away';
            else if (service === 'alarm_arm_night') nextState = 'armed_night';
            else if (service === 'alarm_arm_vacation') nextState = 'armed_vacation';
            else if (service === 'alarm_arm_custom_bypass') nextState = 'armed_custom_bypass';
            else if (service === 'alarm_disarm') nextState = 'disarmed';
          } else if (domain === 'input_boolean' || domain === 'remote') {
            if (service === 'turn_on') nextState = 'on';
            else if (service === 'turn_off') nextState = 'off';
            else if (service === 'toggle') nextState = ent.state === 'on' ? 'off' : 'on';
          } else if (domain === 'select' || domain === 'input_select') {
            if (service === 'select_option' && typeof data?.option === 'string') {
              nextState = data.option;
            }
          } else if (domain === 'number') {
            if (service === 'set_value' && data?.value !== undefined) {
              nextState = String(data.value);
            }
          } else if (domain === 'lawn_mower') {
            if (service === 'start_mowing') nextState = 'mowing';
            else if (service === 'pause') nextState = 'paused';
            else if (service === 'dock') nextState = 'docked';
          } else if (domain === 'media_player') {
            if (service === 'media_play') nextState = 'playing';
            else if (service === 'media_pause') nextState = 'paused';
            else if (service === 'media_play_pause') {
              nextState = ent.state === 'playing' ? 'paused' : 'playing';
            } else if (service === 'volume_set' && data?.volume_level !== undefined) {
              nextAttrs.volume_level = data.volume_level;
            } else if (service === 'volume_mute' && data?.is_volume_muted !== undefined) {
              nextAttrs.is_volume_muted = data.is_volume_muted;
            }
          }

          return {
            ...ent,
            state: nextState,
            attributes: nextAttrs,
            last_changed: new Date().toISOString(),
          };
        }),
      );
    },
    [],
  );

  const callService = useCallback(
    async (
      domain: string,
      service: string,
      entityId: string,
      data?: Record<string, unknown>,
    ) => {
      applyLocalServiceOptimistic(domain, service, entityId, data);

      if (demoModeRef.current) {
        setScores((prev) => {
          const found = prev.find((s) => s.entity_id === entityId);
          if (found) {
            return prev
              .map((s) =>
                s.entity_id === entityId
                  ? { ...s, uses: s.uses + 1, score: Number((s.score + 1.5).toFixed(1)) }
                  : s,
              )
              .sort((a, b) => b.score - a.score);
          }
          return [...prev, { entity_id: entityId, score: 3.0, uses: 1 }].sort(
            (a, b) => b.score - a.score,
          );
        });
        return;
      }

      const res = await fetch(
        resolveApiUrl(`api/services/${encodeURIComponent(domain)}/${encodeURIComponent(service)}`),
        {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...data, entity_id: entityId }),
        },
      );
      if (!res.ok) {
        setError('Action refusée ou impossible vers Home Assistant.');
      } else {
        setError(null);
        if (scoreRefreshTimerRef.current !== undefined) {
          window.clearTimeout(scoreRefreshTimerRef.current);
        }
        scoreRefreshTimerRef.current = window.setTimeout(() => {
          void refreshScores();
        }, 1500);
      }
    },
    [applyLocalServiceOptimistic, refreshScores],
  );

  const persistPreference = useCallback(
    async (entityId: string, nextPref: EntityPreference) => {
      setPreferences((prev) => ({ ...prev, [entityId]: nextPref }));
      if (demoModeRef.current) return;
      await fetch(resolveApiUrl('api/preferences'), {
        method: 'PUT',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entity_id: entityId,
          pinned: nextPref.pinned,
          hidden: nextPref.hidden,
          sort_order: nextPref.sort_order,
          custom_type: nextPref.custom_type ?? '',
        }),
      });
    },
    [],
  );

  const togglePin = useCallback(
    async (entityId: string) => {
      const cur = preferences[entityId];
      await persistPreference(entityId, {
        entity_id: entityId,
        pinned: !(cur?.pinned ?? false),
        hidden: cur?.hidden ?? false,
        sort_order: cur?.sort_order ?? 10,
        custom_type: cur?.custom_type ?? '',
        updated_at: new Date().toISOString(),
      });
    },
    [preferences, persistPreference],
  );

  const toggleHide = useCallback(
    async (entityId: string) => {
      const cur = preferences[entityId];
      await persistPreference(entityId, {
        entity_id: entityId,
        pinned: cur?.hidden ? (cur?.pinned ?? false) : false,
        hidden: !(cur?.hidden ?? false),
        sort_order: cur?.sort_order ?? 10,
        custom_type: cur?.custom_type ?? '',
        updated_at: new Date().toISOString(),
      });
    },
    [preferences, persistPreference],
  );

  const setCustomType = useCallback(
    async (entityId: string, customType: CustomEntityType) => {
      const cur = preferences[entityId];
      await persistPreference(entityId, {
        entity_id: entityId,
        pinned: cur?.pinned ?? false,
        hidden: cur?.hidden ?? false,
        sort_order: cur?.sort_order ?? 10,
        custom_type: customType,
        updated_at: new Date().toISOString(),
      });
    },
    [preferences, persistPreference],
  );

  const setTheme = useCallback(async (nextTheme: ThemeMode) => {
    setThemeState(nextTheme);
    if (demoModeRef.current) return;
    await fetch(resolveApiUrl('api/preferences'), {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ theme: nextTheme }),
    });
  }, []);

  const markIntroSeen = useCallback(async () => {
    setIntroSeen(true);
    if (demoModeRef.current) return;
    await fetch(resolveApiUrl('api/preferences'), {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ intro_seen: true }),
    });
  }, []);

  const handleInboxAction = useCallback(
    async (entityId: string, action: 'accept' | 'dismiss') => {
      setInbox((prev) => prev.filter((item) => item.entity_id !== entityId));
      if (action === 'dismiss') {
        setPreferences((prev) => ({
          ...prev,
          [entityId]: {
            entity_id: entityId,
            pinned: false,
            hidden: true,
            sort_order: 99,
            custom_type: '',
            updated_at: new Date().toISOString(),
          },
        }));
      }
      if (demoModeRef.current) return;
      await fetch(resolveApiUrl(`api/inbox/${action}`), {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ entity_id: entityId }),
      });
    },
    [],
  );

  const resetLearning = useCallback(async () => {
    setScores([]);
    setLearning(EMPTY_LEARNING_STATUS);
    setAutomationSuggestions([]);
    if (demoModeRef.current) return;
    await fetch(resolveApiUrl('api/usage/reset'), {
      method: 'POST',
      credentials: 'same-origin',
    });
  }, []);

  const refreshAutomations = useCallback(async () => {
    if (demoModeRef.current) return;
    try {
      const res = await fetch(resolveApiUrl('api/automations'), {
        credentials: 'same-origin',
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) return;
      const json: unknown = await res.json();
      const parsed = AutomationsResponseSchema.safeParse(json);
      if (!parsed.success) return;
      setAutomationSuggestions(parsed.data.automation_suggestions);
      setAutomations(parsed.data.automations);
    } catch {
      // Ignore transient refresh errors.
    }
  }, []);

  const saveAutomation = useCallback(
    async (draft: AutomationDraft): Promise<boolean> => {
      if (demoModeRef.current) {
        const now = new Date().toISOString();
        const safeId =
          draft.id && /^aura_[a-z0-9_]{4,48}$/.test(draft.id)
            ? draft.id
            : `aura_${draft.entity_id.replace(/[^a-z0-9]/gi, '_').slice(0, 24).toLowerCase()}_${Math.floor(Date.now() / 1000)}`;
        const saved: AuraAutomation = {
          id: safeId,
          alias: draft.alias.trim(),
          entity_id: draft.entity_id,
          action_type: draft.action_type,
          trigger_time: draft.trigger_time,
          weekdays: draft.weekdays,
          only_if_home: draft.only_if_home,
          enabled: draft.enabled,
          source_key: draft.source_key,
          synced_to_ha: true,
          created_at: now,
          updated_at: now,
        };
        setAutomations((prev) => {
          const exists = prev.some((a) => a.id === safeId);
          return exists ? prev.map((a) => (a.id === safeId ? saved : a)) : [...prev, saved];
        });
        if (draft.source_key) {
          setAutomationSuggestions((prev) =>
            prev.filter((s) => s.suggestion_key !== draft.source_key),
          );
        }
        return true;
      }

      const url = draft.id
        ? resolveApiUrl(`api/automations/${encodeURIComponent(draft.id)}`)
        : resolveApiUrl('api/automations');
      const res = await fetch(url, {
        method: draft.id ? 'PUT' : 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      if (!res.ok) {
        setError('Impossible d’enregistrer l’automatisation dans Home Assistant.');
        return false;
      }
      setError(null);
      await refreshAutomations();
      return true;
    },
    [refreshAutomations],
  );

  const deleteAutomation = useCallback(
    async (id: string) => {
      setAutomations((prev) => prev.filter((a) => a.id !== id));
      if (demoModeRef.current) return;
      const res = await fetch(resolveApiUrl(`api/automations/${encodeURIComponent(id)}`), {
        method: 'DELETE',
        credentials: 'same-origin',
      });
      if (!res.ok) {
        setError('Impossible de supprimer l’automatisation.');
        await refreshAutomations();
      } else {
        setError(null);
        await refreshAutomations();
      }
    },
    [refreshAutomations],
  );

  const dismissSuggestion = useCallback(async (suggestionKey: string) => {
    setAutomationSuggestions((prev) =>
      prev.filter((s) => s.suggestion_key !== suggestionKey),
    );
    if (demoModeRef.current) return;
    await fetch(resolveApiUrl('api/automations/dismiss'), {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ suggestion_key: suggestionKey }),
    });
  }, []);

  const demoGuestPinRef = useRef('');

  const setHouseMode = useCallback(async (mode: HouseMode) => {
    setHouseModeState(mode);
    if (demoModeRef.current) return;
    await fetch(resolveApiUrl('api/preferences'), {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ house_mode: mode }),
    });
  }, []);

  const setKioskIdleMinutes = useCallback(async (minutes: number) => {
    const safe = Math.max(0, Math.min(60, Math.round(minutes)));
    setKioskIdleMinutesState(safe);
    if (demoModeRef.current) return;
    await fetch(resolveApiUrl('api/preferences'), {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kiosk_idle_minutes: safe }),
    });
  }, []);

  const setGuestMode = useCallback(async (enabled: boolean) => {
    if (!enabled && guestPinConfigured) return;
    setGuestModeState(enabled);
    if (demoModeRef.current) return;
    const res = await fetch(resolveApiUrl('api/preferences'), {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_mode: enabled }),
    });
    if (!res.ok) {
      setGuestModeState(!enabled);
    }
  }, [guestPinConfigured]);

  const setGuestPin = useCallback(async (pin: string): Promise<boolean> => {
    const trimmed = pin.trim();
    if (trimmed !== '' && !/^[0-9]{4,8}$/.test(trimmed)) return false;
    if (demoModeRef.current) {
      demoGuestPinRef.current = trimmed;
      setGuestPinConfigured(trimmed !== '');
      return true;
    }
    const res = await fetch(resolveApiUrl('api/preferences'), {
      method: 'PUT',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guest_pin: trimmed }),
    });
    if (!res.ok) return false;
    setGuestPinConfigured(trimmed !== '');
    return true;
  }, []);

  const unlockGuestMode = useCallback(async (pin: string): Promise<boolean> => {
    const trimmed = pin.trim();
    if (demoModeRef.current) {
      if (demoGuestPinRef.current !== '' && trimmed !== demoGuestPinRef.current) {
        return false;
      }
      setGuestModeState(false);
      return true;
    }
    const res = await fetch(resolveApiUrl('api/guest/unlock'), {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: trimmed }),
    });
    if (!res.ok) return false;
    setGuestModeState(false);
    return true;
  }, []);

  return useMemo(
    () => ({
      loading,
      demoMode,
      connected,
      areas,
      entities,
      preferences,
      scores,
      learning,
      automationSuggestions,
      automations,
      inbox,
      quarantinedCount,
      ecosystem,
      panelPath,
      introSeen,
      theme,
      houseMode,
      kioskIdleMinutes,
      guestMode,
      guestPinConfigured,
      error,
      callService,
      togglePin,
      toggleHide,
      setCustomType,
      setTheme,
      markIntroSeen,
      handleInboxAction,
      resetLearning,
      saveAutomation,
      deleteAutomation,
      dismissSuggestion,
      setHouseMode,
      setKioskIdleMinutes,
      setGuestMode,
      setGuestPin,
      unlockGuestMode,
    }),
    [
      loading,
      demoMode,
      connected,
      areas,
      entities,
      preferences,
      scores,
      learning,
      automationSuggestions,
      automations,
      inbox,
      quarantinedCount,
      ecosystem,
      panelPath,
      introSeen,
      theme,
      houseMode,
      kioskIdleMinutes,
      guestMode,
      guestPinConfigured,
      error,
      callService,
      togglePin,
      toggleHide,
      setCustomType,
      setTheme,
      markIntroSeen,
      handleInboxAction,
      resetLearning,
      saveAutomation,
      deleteAutomation,
      dismissSuggestion,
      setHouseMode,
      setKioskIdleMinutes,
      setGuestMode,
      setGuestPin,
      unlockGuestMode,
    ],
  );
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BootstrapResponseSchema,
  EMPTY_ECOSYSTEM,
  WSMessageSchema,
  type ContextualScore,
  type CustomEntityType,
  type EcosystemProfile,
  type EntityPreference,
  type HAArea,
  type HAEntity,
  type InboxItem,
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
  inbox: InboxItem[];
  quarantinedCount: number;
  ecosystem: EcosystemProfile;
  panelPath: string;
  introSeen: boolean;
  theme: ThemeMode;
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
}

export function useHomeAssistant(): UseHomeAssistantState {
  const [loading, setLoading] = useState(true);
  const [demoMode, setDemoMode] = useState(false);
  const [connected, setConnected] = useState(false);
  const [areas, setAreas] = useState<HAArea[]>([]);
  const [entities, setEntities] = useState<HAEntity[]>([]);
  const [preferences, setPreferences] = useState<Record<string, EntityPreference>>({});
  const [scores, setScores] = useState<ContextualScore[]>([]);
  const [inbox, setInbox] = useState<InboxItem[]>([]);
  const [quarantinedCount, setQuarantinedCount] = useState(0);
  const [ecosystem, setEcosystem] = useState<EcosystemProfile>(EMPTY_ECOSYSTEM);
  const [panelPath, setPanelPath] = useState('/aura_dashboard');
  const [introSeen, setIntroSeen] = useState(true);
  const [theme, setThemeState] = useState<ThemeMode>('auto');
  const [error, setError] = useState<string | null>(null);

  const demoModeRef = useRef(false);
  demoModeRef.current = demoMode;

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
    setInbox(parsed.inbox);
    setQuarantinedCount(parsed.quarantined_count);
    setEcosystem(parsed.ecosystem);
    setPanelPath(parsed.panel_path);
    setIntroSeen(parsed.intro_seen);
    setThemeState(parsed.theme);
  }, []);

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
      }
    },
    [applyLocalServiceOptimistic],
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
    if (demoModeRef.current) return;
    await fetch(resolveApiUrl('api/usage/reset'), {
      method: 'POST',
      credentials: 'same-origin',
    });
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
      inbox,
      quarantinedCount,
      ecosystem,
      panelPath,
      introSeen,
      theme,
      error,
      callService,
      togglePin,
      toggleHide,
      setCustomType,
      setTheme,
      markIntroSeen,
      handleInboxAction,
      resetLearning,
    }),
    [
      loading,
      demoMode,
      connected,
      areas,
      entities,
      preferences,
      scores,
      inbox,
      quarantinedCount,
      ecosystem,
      panelPath,
      introSeen,
      theme,
      error,
      callService,
      togglePin,
      toggleHide,
      setCustomType,
      setTheme,
      markIntroSeen,
      handleInboxAction,
      resetLearning,
    ],
  );
}

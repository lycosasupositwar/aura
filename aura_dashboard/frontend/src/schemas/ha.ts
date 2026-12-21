import { z } from 'zod';

export const ThemeModeSchema = z.enum(['light', 'dark', 'auto']);
export type ThemeMode = z.infer<typeof ThemeModeSchema>;

export const EntityDomainSchema = z.enum([
  'light',
  'switch',
  'climate',
  'cover',
  'media_player',
  'sensor',
  'binary_sensor',
  'lock',
  'vacuum',
  'fan',
  'scene',
  'script',
  'weather',
]);

export const HAEntitySchema = z.object({
  entity_id: z.string().regex(/^[a-z0-9_]+\.[a-z0-9_]+$/),
  domain: z.string().min(1).max(32),
  state: z.string().max(128),
  friendly_name: z.string().max(160),
  area_id: z.string().max(64).default(''),
  device_class: z.string().max(64).optional(),
  entity_category: z.string().max(32).optional(),
  unit: z.string().max(24).optional(),
  attributes: z.record(z.unknown()).default({}),
  last_changed: z.string().optional(),
  sparkline: z.array(z.number().finite()).max(64).optional(),
});
export type HAEntity = z.infer<typeof HAEntitySchema>;

export const HAAreaSchema = z.object({
  area_id: z.string().min(1).max(64),
  name: z.string().min(1).max(80),
  icon: z.string().max(40).optional(),
});
export type HAArea = z.infer<typeof HAAreaSchema>;

export const EntityPreferenceSchema = z.object({
  entity_id: z.string().regex(/^[a-z0-9_]+\.[a-z0-9_]+$/),
  pinned: z.boolean(),
  hidden: z.boolean(),
  sort_order: z.number().int(),
  updated_at: z.string(),
});
export type EntityPreference = z.infer<typeof EntityPreferenceSchema>;

export const ContextualScoreSchema = z.object({
  entity_id: z.string().regex(/^[a-z0-9_]+\.[a-z0-9_]+$/),
  score: z.number().finite(),
  uses: z.number().int().nonnegative(),
});
export type ContextualScore = z.infer<typeof ContextualScoreSchema>;

export const InboxItemSchema = z.object({
  entity_id: z.string().regex(/^[a-z0-9_]+\.[a-z0-9_]+$/),
  friendly_name: z.string().max(160),
  domain: z.string().max(32),
  device_class: z.string().max(64).default(''),
  area_id: z.string().max(64).default(''),
  entity_category: z.string().max(32).default(''),
  status: z.enum(['pending', 'accepted', 'dismissed', 'quarantined']),
  detected_at: z.string(),
});
export type InboxItem = z.infer<typeof InboxItemSchema>;

export const BootstrapResponseSchema = z.object({
  demo_mode: z.boolean(),
  ha_connected: z.boolean(),
  areas: z.array(HAAreaSchema),
  entities: z.array(HAEntitySchema),
  preferences: z.array(EntityPreferenceSchema),
  theme: ThemeModeSchema,
  scores: z.array(ContextualScoreSchema),
  inbox: z.array(InboxItemSchema),
  quarantined_count: z.number().int().nonnegative(),
});
export type BootstrapResponse = z.infer<typeof BootstrapResponseSchema>;

export const WSMessageSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('state_changed'),
    payload: HAEntitySchema,
  }),
  z.object({
    type: z.literal('areas_updated'),
    payload: z.array(HAAreaSchema),
  }),
  z.object({
    type: z.literal('inbox_new'),
    payload: InboxItemSchema,
  }),
]);
export type WSMessage = z.infer<typeof WSMessageSchema>;

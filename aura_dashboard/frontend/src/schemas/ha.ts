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
  'alarm_control_panel',
  'person',
  'camera',
  'calendar',
  'button',
  'input_boolean',
  'input_select',
  'select',
  'number',
  'humidifier',
  'water_heater',
  'lawn_mower',
  'valve',
  'siren',
  'remote',
]);

export const HAEntitySchema = z.object({
  entity_id: z.string().regex(/^[a-z0-9_]+\.[a-z0-9_]+$/),
  domain: z.string().min(1).max(32),
  state: z.string().max(128),
  friendly_name: z.string().max(160),
  area_id: z.string().max(64).default(''),
  device_id: z.string().max(64).optional(),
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

export const CustomEntityTypeSchema = z.enum([
  '',
  'light',
  'appliance',
  'garage',
  'climate',
  'fan',
  'media',
  'coffee',
  'charger',
  'outlet',
  'console',
  'router',
]);
export type CustomEntityType = z.infer<typeof CustomEntityTypeSchema>;

export const EntityPreferenceSchema = z.object({
  entity_id: z.string().regex(/^[a-z0-9_]+\.[a-z0-9_]+$/),
  pinned: z.boolean(),
  hidden: z.boolean(),
  sort_order: z.number().int(),
  custom_type: CustomEntityTypeSchema.optional().default(''),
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

export const DetectedModuleSchema = z.object({
  id: z.string().min(1).max(80),
  name: z.string().min(1).max(120),
  category: z.string().min(1).max(32),
  source: z.enum(['addon', 'integration', 'both']),
  status: z.enum(['started', 'stopped', 'active']),
  entity_count: z.number().int().nonnegative(),
  summary: z.string().max(180).optional(),
  update_available: z.boolean().optional(),
  ingress_path: z.string().max(240).optional(),
});
export type DetectedModule = z.infer<typeof DetectedModuleSchema>;

export const EcosystemCapabilitiesSchema = z.object({
  has_alarm: z.boolean(),
  has_cameras: z.boolean(),
  has_energy: z.boolean(),
  has_solar: z.boolean(),
  has_ev: z.boolean(),
  has_presence: z.boolean(),
  has_calendar: z.boolean(),
  has_network_protection: z.boolean(),
  has_media: z.boolean(),
  has_zigbee: z.boolean(),
  has_zwave: z.boolean(),
  has_esphome: z.boolean(),
  has_matter: z.boolean(),
  has_3d_printer: z.boolean(),
  has_vacuum_or_mower: z.boolean(),
  has_gaming: z.boolean().default(false),
  has_router: z.boolean().default(false),
  has_home_battery: z.boolean().default(false),
  has_smart_appliances: z.boolean().default(false),
});
export type EcosystemCapabilities = z.infer<typeof EcosystemCapabilitiesSchema>;

export const EcosystemProfileSchema = z.object({
  detected_modules: z.array(DetectedModuleSchema),
  capabilities: EcosystemCapabilitiesSchema,
});
export type EcosystemProfile = z.infer<typeof EcosystemProfileSchema>;

export const EMPTY_ECOSYSTEM: EcosystemProfile = {
  detected_modules: [],
  capabilities: {
    has_alarm: false,
    has_cameras: false,
    has_energy: false,
    has_solar: false,
    has_ev: false,
    has_presence: false,
    has_calendar: false,
    has_network_protection: false,
    has_media: false,
    has_zigbee: false,
    has_zwave: false,
    has_esphome: false,
    has_matter: false,
    has_3d_printer: false,
    has_vacuum_or_mower: false,
    has_gaming: false,
    has_router: false,
    has_home_battery: false,
    has_smart_appliances: false,
  },
};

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
  ecosystem: EcosystemProfileSchema.default(EMPTY_ECOSYSTEM),
  panel_path: z.string().max(128).default('/aura_dashboard'),
  intro_seen: z.boolean().default(false),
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
  z.object({
    type: z.literal('ecosystem_updated'),
    payload: EcosystemProfileSchema,
  }),
]);
export type WSMessage = z.infer<typeof WSMessageSchema>;

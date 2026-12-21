package ha

// HAEntity is the sanitized entity representation exposed to the frontend.
// No tokens, secrets, or internal Supervisor fields are ever included.
type HAEntity struct {
	EntityID       string         `json:"entity_id"`
	Domain         string         `json:"domain"`
	State          string         `json:"state"`
	FriendlyName   string         `json:"friendly_name"`
	AreaID         string         `json:"area_id"`
	DeviceID       string         `json:"device_id,omitempty"`
	DeviceClass    string         `json:"device_class,omitempty"`
	EntityCategory string         `json:"entity_category,omitempty"`
	Unit           string         `json:"unit,omitempty"`
	Attributes     map[string]any `json:"attributes"`
	LastChanged    string         `json:"last_changed,omitempty"`
	Sparkline      []float64      `json:"sparkline,omitempty"`
}

// HAArea represents a Home Assistant area (room).
type HAArea struct {
	AreaID string `json:"area_id"`
	Name   string `json:"name"`
	Icon   string `json:"icon,omitempty"`
}

// WSOutMessage is the structured envelope pushed over /api/ws.
type WSOutMessage struct {
	Type    string `json:"type"`
	Payload any    `json:"payload"`
}

// Raw HA Core REST/WS structures (server-side only).
type rawState struct {
	EntityID    string         `json:"entity_id"`
	State       string         `json:"state"`
	Attributes  map[string]any `json:"attributes"`
	LastChanged string         `json:"last_changed"`
}

type rawEntityRegistryEntry struct {
	EntityID       string `json:"entity_id"`
	AreaID         string `json:"area_id"`
	DeviceID       string `json:"device_id"`
	EntityCategory string `json:"entity_category"`
	Name           string `json:"name"`
	OriginalName   string `json:"original_name"`
	DisabledBy     string `json:"disabled_by"`
}

type rawDeviceRegistryEntry struct {
	ID     string `json:"id"`
	AreaID string `json:"area_id"`
}

type rawAreaRegistryEntry struct {
	AreaID string `json:"area_id"`
	Name   string `json:"name"`
	Icon   string `json:"icon"`
}

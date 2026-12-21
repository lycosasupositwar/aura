package ha

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"aura-dashboard/internal/security"
	"aura-dashboard/internal/storage"

	"github.com/gorilla/websocket"
)

const (
	supervisorRESTBase = "http://supervisor/core/api"
	supervisorWSURL    = "ws://supervisor/core/websocket"
)

// Client manages the server-side connection to Home Assistant Core (or Demo Mode),
// auto-discovery routing into SQLite, and real-time broadcasts to browser clients.
type Client struct {
	token    string
	demoMode bool
	store    *storage.Store
	logger   *slog.Logger
	http     *http.Client

	mu        sync.RWMutex
	areas     map[string]HAArea
	entities  map[string]HAEntity
	addons    []supervisorAddon
	panelPath string
	entArea   map[string]string // entity_id -> area_id
	entDevice map[string]string // entity_id -> device_id
	entCat    map[string]string // entity_id -> entity_category
	devArea   map[string]string // device_id -> area_id
	lastUsage map[string]time.Time // debounce between Aura calls & HA state_changed echoes

	hubMu   sync.RWMutex
	clients map[*wsClient]struct{}

	cmdID     atomic.Int64
	connected atomic.Bool
}

type wsClient struct {
	conn *websocket.Conn
	send chan []byte
}

func NewClient(token string, demoMode bool, store *storage.Store, logger *slog.Logger) *Client {
	if token == "" {
		demoMode = true
	}
	c := &Client{
		token:    token,
		demoMode: demoMode,
		store:    store,
		logger:   logger,
		http: &http.Client{
			Timeout: 10 * time.Second,
		},
		areas:     make(map[string]HAArea),
		entities:  make(map[string]HAEntity),
		panelPath: "/aura_dashboard",
		entArea:   make(map[string]string),
		entDevice: make(map[string]string),
		entCat:    make(map[string]string),
		devArea:   make(map[string]string),
		lastUsage: make(map[string]time.Time),
		clients:  make(map[*wsClient]struct{}),
	}
	if c.demoMode {
		c.seedDemoData()
		c.connected.Store(true)
	}
	return c
}

func (c *Client) IsDemoMode() bool {
	return c.demoMode
}

func (c *Client) IsConnected() bool {
	return c.connected.Load()
}

func (c *Client) GetPanelPath() string {
	c.mu.RLock()
	defer c.mu.RUnlock()
	if c.panelPath == "" {
		return "/aura_dashboard"
	}
	return c.panelPath
}

// Start launches the resilient Home Assistant WebSocket event listener.
func (c *Client) Start(ctx context.Context) {
	if c.demoMode {
		c.logger.Info("starting in demo mode (mock smart home data active)")
		return
	}
	go c.runLoop(ctx)
	go c.StartAddonDiscoveryPoller(ctx)
}

func (c *Client) runLoop(ctx context.Context) {
	backoff := 2 * time.Second
	for {
		select {
		case <-ctx.Done():
			return
		default:
		}

		err := c.connectAndListen(ctx)
		c.connected.Store(false)
		if ctx.Err() != nil {
			return
		}
		c.logger.Warn("home assistant websocket disconnected, retrying", "err", err, "retry_in", backoff.String())

		timer := time.NewTimer(backoff)
		select {
		case <-ctx.Done():
			timer.Stop()
			return
		case <-timer.C:
		}

		if backoff < 30*time.Second {
			backoff *= 2
		}
	}
}

func (c *Client) connectAndListen(ctx context.Context) error {
	dialer := websocket.Dialer{
		HandshakeTimeout: 10 * time.Second,
	}
	conn, _, err := dialer.DialContext(ctx, supervisorWSURL, nil)
	if err != nil {
		return fmt.Errorf("dial ha ws: %w", err)
	}
	defer conn.Close()

	// Expect auth_required.
	var authMsg map[string]any
	if err := conn.ReadJSON(&authMsg); err != nil {
		return fmt.Errorf("read auth_required: %w", err)
	}

	// Authenticate using SUPERVISOR_TOKEN exclusively server-side.
	if err := conn.WriteJSON(map[string]string{
		"type":         "auth",
		"access_token": c.token,
	}); err != nil {
		return fmt.Errorf("send auth: %w", err)
	}

	if err := conn.ReadJSON(&authMsg); err != nil {
		return fmt.Errorf("read auth response: %w", err)
	}
	if authMsg["type"] != "auth_ok" {
		return errors.New("home assistant websocket authentication failed")
	}

	c.connected.Store(true)
	c.logger.Info("connected to home assistant core websocket")

	// Request registries and initial states over this WS connection.
	areaReqID := c.cmdID.Add(1)
	devReqID := c.cmdID.Add(1)
	entReqID := c.cmdID.Add(1)
	stateReqID := c.cmdID.Add(1)
	subStateID := c.cmdID.Add(1)
	subEntID := c.cmdID.Add(1)
	subDevID := c.cmdID.Add(1)
	subAreaID := c.cmdID.Add(1)

	requests := []map[string]any{
		{"id": areaReqID, "type": "config/area_registry/list"},
		{"id": devReqID, "type": "config/device_registry/list"},
		{"id": entReqID, "type": "config/entity_registry/list"},
		{"id": stateReqID, "type": "get_states"},
		{"id": subStateID, "type": "subscribe_events", "event_type": "state_changed"},
		{"id": subEntID, "type": "subscribe_events", "event_type": "entity_registry_updated"},
		{"id": subDevID, "type": "subscribe_events", "event_type": "device_registry_updated"},
		{"id": subAreaID, "type": "subscribe_events", "event_type": "area_registry_updated"},
	}
	for _, req := range requests {
		if err := conn.WriteJSON(req); err != nil {
			return fmt.Errorf("send ws command: %w", err)
		}
	}

	// Close WS cleanly if context cancels.
	go func() {
		<-ctx.Done()
		_ = conn.Close()
	}()

	for {
		_, data, err := conn.ReadMessage()
		if err != nil {
			return err
		}

		var envelope struct {
			ID      int64           `json:"id"`
			Type    string          `json:"type"`
			Success bool            `json:"success"`
			Result  json.RawMessage `json:"result"`
			Event   struct {
				EventType string          `json:"event_type"`
				Data      json.RawMessage `json:"data"`
			} `json:"event"`
		}
		if err := json.Unmarshal(data, &envelope); err != nil {
			continue
		}

		switch envelope.Type {
		case "result":
			if !envelope.Success {
				continue
			}
			switch envelope.ID {
			case areaReqID:
				c.handleAreasResult(envelope.Result)
			case devReqID:
				c.handleDevicesResult(envelope.Result)
			case entReqID:
				c.handleEntitiesResult(envelope.Result)
			case stateReqID:
				c.handleStatesResult(ctx, envelope.Result, false)
			}

		case "event":
			switch envelope.Event.EventType {
			case "state_changed":
				c.handleStateChangedEvent(ctx, envelope.Event.Data)
			case "entity_registry_updated", "device_registry_updated", "area_registry_updated":
				// Refresh registries and broadcast update to keep discovery live.
				newAreaID := c.cmdID.Add(1)
				newDevID := c.cmdID.Add(1)
				newEntID := c.cmdID.Add(1)
				areaReqID = newAreaID
				devReqID = newDevID
				entReqID = newEntID
				_ = conn.WriteJSON(map[string]any{"id": newAreaID, "type": "config/area_registry/list"})
				_ = conn.WriteJSON(map[string]any{"id": newDevID, "type": "config/device_registry/list"})
				_ = conn.WriteJSON(map[string]any{"id": newEntID, "type": "config/entity_registry/list"})
				c.logger.Debug("registry event received", "event_type", envelope.Event.EventType)
			}
		}
	}
}

func (c *Client) handleAreasResult(raw json.RawMessage) {
	var list []rawAreaRegistryEntry
	if err := json.Unmarshal(raw, &list); err != nil {
		return
	}
	c.mu.Lock()
	areas := make(map[string]HAArea, len(list))
	for _, a := range list {
		if a.AreaID != "" {
			areas[a.AreaID] = HAArea{AreaID: a.AreaID, Name: a.Name, Icon: a.Icon}
		}
	}
	c.areas = areas
	c.mu.Unlock()
	c.Broadcast(WSOutMessage{Type: "areas_updated", Payload: c.GetAreas()})
}

func (c *Client) handleDevicesResult(raw json.RawMessage) {
	var list []rawDeviceRegistryEntry
	if err := json.Unmarshal(raw, &list); err != nil {
		return
	}
	c.mu.Lock()
	devArea := make(map[string]string, len(list))
	for _, d := range list {
		if d.ID != "" && d.AreaID != "" {
			devArea[d.ID] = d.AreaID
		}
	}
	c.devArea = devArea
	c.mu.Unlock()
}

func (c *Client) handleEntitiesResult(raw json.RawMessage) {
	var list []rawEntityRegistryEntry
	if err := json.Unmarshal(raw, &list); err != nil {
		return
	}
	c.mu.Lock()
	for _, e := range list {
		if e.EntityID == "" {
			continue
		}
		areaID := e.AreaID
		if areaID == "" && e.DeviceID != "" {
			areaID = c.devArea[e.DeviceID]
		}
		if areaID != "" {
			c.entArea[e.EntityID] = areaID
			if existing, ok := c.entities[e.EntityID]; ok {
				existing.AreaID = areaID
				c.entities[e.EntityID] = existing
			}
		}
		if e.DeviceID != "" {
			c.entDevice[e.EntityID] = e.DeviceID
			if existing, ok := c.entities[e.EntityID]; ok {
				existing.DeviceID = e.DeviceID
				c.entities[e.EntityID] = existing
			}
		}
		if e.EntityCategory != "" {
			c.entCat[e.EntityID] = e.EntityCategory
		}
	}
	c.mu.Unlock()
}

func (c *Client) handleStatesResult(ctx context.Context, raw json.RawMessage, isLive bool) {
	var list []rawState
	if err := json.Unmarshal(raw, &list); err != nil {
		return
	}
	for _, rs := range list {
		c.ingestState(ctx, rs, isLive)
	}
}

func isLearnableDomain(domain string) bool {
	switch domain {
	case "light", "switch", "input_boolean", "climate", "cover",
		"media_player", "fan", "lock", "vacuum", "lawn_mower", "remote":
		return true
	default:
		return false
	}
}

func isTransientState(s string) bool {
	return s == "" || s == "unknown" || s == "unavailable"
}

func (c *Client) handleStateChangedEvent(ctx context.Context, raw json.RawMessage) {
	var ev struct {
		EntityID string    `json:"entity_id"`
		OldState *rawState `json:"old_state"`
		NewState *rawState `json:"new_state"`
	}
	if err := json.Unmarshal(raw, &ev); err != nil || ev.NewState == nil {
		return
	}
	ent, ok := c.ingestState(ctx, *ev.NewState, true)
	if !ok {
		return
	}
	c.Broadcast(WSOutMessage{
		Type:    "state_changed",
		Payload: ent,
	})

	// Passive habit learning: capture real physical wall-switch / voice / external changes
	// (e.g. NSPanel switches) into SQLite with a 5s debounce to avoid double-counting Aura clicks.
	if ev.OldState == nil || ev.OldState.State == ev.NewState.State {
		return
	}
	if isTransientState(ev.OldState.State) || isTransientState(ev.NewState.State) {
		return
	}
	if !isLearnableDomain(ent.Domain) || security.IsDiagnosticEntity(ent.EntityID, ent.DeviceClass, ent.EntityCategory) {
		return
	}

	now := time.Now()
	shouldRecord := false
	c.mu.Lock()
	if prev, exists := c.lastUsage[ent.EntityID]; !exists || now.Sub(prev) > 5*time.Second {
		c.lastUsage[ent.EntityID] = now
		shouldRecord = true
	}
	c.mu.Unlock()

	if shouldRecord {
		action := "external.state_changed"
		switch ev.NewState.State {
		case "on", "open", "playing", "heat", "cool", "cleaning", "unlocked":
			action = "external.turn_on"
		case "off", "closed", "idle", "paused", "standby", "locked":
			action = "external.turn_off"
		}
		if err := c.store.RecordUsage(ctx, ent.EntityID, action, now); err != nil {
			c.logger.Debug("failed to record passive usage", "entity_id", ent.EntityID, "err", err)
		}
	}
}

func (c *Client) ingestState(ctx context.Context, rs rawState, notifyDiscovery bool) (HAEntity, bool) {
	parts := strings.SplitN(rs.EntityID, ".", 2)
	if len(parts) != 2 {
		return HAEntity{}, false
	}
	domain := parts[0]
	if _, supported := security.SupportedDiscoveryDomains[domain]; !supported {
		return HAEntity{}, false
	}

	c.mu.RLock()
	areaID := c.entArea[rs.EntityID]
	deviceID := c.entDevice[rs.EntityID]
	category := c.entCat[rs.EntityID]
	c.mu.RUnlock()

	attrs := sanitizeAttributes(rs.Attributes)
	friendlyName := stringAttr(rs.Attributes, "friendly_name")
	if friendlyName == "" {
		friendlyName = rs.EntityID
	}
	deviceClass := stringAttr(rs.Attributes, "device_class")
	unit := stringAttr(rs.Attributes, "unit_of_measurement")

	isDiag := security.IsDiagnosticEntity(rs.EntityID, deviceClass, category)

	// Record entity in auto-discovery Inbox / Quarantine table.
	status := "accepted"
	if isDiag {
		status = "quarantined"
	} else if notifyDiscovery {
		status = "pending"
	}

	item := storage.InboxItem{
		EntityID:       rs.EntityID,
		FriendlyName:   friendlyName,
		Domain:         domain,
		DeviceClass:    deviceClass,
		AreaID:         areaID,
		EntityCategory: category,
		Status:         status,
		DetectedAt:     time.Now().UTC().Format(time.RFC3339),
	}
	if isNew, err := c.store.UpsertInboxEntity(ctx, item); err == nil && isNew && status == "pending" {
		c.Broadcast(WSOutMessage{
			Type:    "inbox_new",
			Payload: item,
		})
	}

	ent := HAEntity{
		EntityID:       rs.EntityID,
		Domain:         domain,
		State:          rs.State,
		FriendlyName:   friendlyName,
		AreaID:         areaID,
		DeviceID:       deviceID,
		DeviceClass:    deviceClass,
		EntityCategory: category,
		Unit:           unit,
		Attributes:     attrs,
		LastChanged:    rs.LastChanged,
	}

	c.mu.Lock()
	c.entities[rs.EntityID] = ent
	c.mu.Unlock()
	return ent, true
}

// sanitizeAttributes forwards only safe, display-relevant scalar/slice attributes.
func sanitizeAttributes(in map[string]any) map[string]any {
	allow := map[string]struct{}{
		"friendly_name":       {},
		"device_class":        {},
		"unit_of_measurement": {},
		"brightness":          {},
		"rgb_color":           {},
		"color_temp_kelvin":   {},
		"color_mode":          {},
		"supported_color_modes": {},
		"temperature":         {},
		"current_temperature": {},
		"hvac_mode":           {},
		"hvac_modes":          {},
		"hvac_action":         {},
		"min_temp":            {},
		"max_temp":            {},
		"current_position":    {},
		"volume_level":        {},
		"is_volume_muted":     {},
		"media_title":         {},
		"media_artist":        {},
		"entity_picture":      {},
		"percentage":          {},
		"battery_level":       {},
		"icon":                {},
		"state_class":         {},
		"condition":             {},
		"humidity":              {},
		"wind_speed":            {},
		"code_format":           {},
		"code_arm_required":     {},
		"supported_features":    {},
		"changed_by":            {},
		"next_alarm":            {},
		"start_time":            {},
		"message":               {},
		"app_name":              {},
		"game":                  {},
		"source":                {},
		"title":                 {},
		"options":               {},
		"min":                   {},
		"max":                   {},
		"step":                  {},
	}
	out := make(map[string]any)
	for k, v := range in {
		if _, ok := allow[k]; ok {
			out[k] = v
		}
	}
	return out
}

func stringAttr(m map[string]any, key string) string {
	if v, ok := m[key]; ok {
		if s, ok := v.(string); ok {
			return s
		}
	}
	return ""
}

func (c *Client) GetAreas() []HAArea {
	c.mu.RLock()
	defer c.mu.RUnlock()
	res := make([]HAArea, 0, len(c.areas))
	for _, a := range c.areas {
		res = append(res, a)
	}
	return res
}

func (c *Client) GetEntities() []HAEntity {
	c.mu.RLock()
	defer c.mu.RUnlock()
	res := make([]HAEntity, 0, len(c.entities))
	for _, e := range c.entities {
		res = append(res, e)
	}
	return res
}

// CallService validates against the strict allowlist before forwarding to Home Assistant Core.
func (c *Client) CallService(ctx context.Context, domain, service, entityID string, rawPayload map[string]any) error {
	if err := security.ValidateServiceCall(domain, service, entityID); err != nil {
		return err
	}
	cleanPayload := security.FilterServiceData(rawPayload, entityID)

	if c.demoMode {
		c.applyDemoService(domain, service, entityID, cleanPayload)
		return nil
	}

	body, err := json.Marshal(cleanPayload)
	if err != nil {
		return err
	}

	endpoint := fmt.Sprintf("%s/services/%s/%s", supervisorRESTBase, domain, service)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+c.token)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("supervisor service call failed: %w", err)
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("home assistant returned HTTP %d", resp.StatusCode)
	}

	// Mark timestamp so the immediate HA state_changed echo is not double-counted.
	c.mu.Lock()
	c.lastUsage[entityID] = time.Now()
	c.mu.Unlock()
	return nil
}

// ProxyCameraSnapshot securely fetches a camera snapshot from Home Assistant Core
// using SUPERVISOR_TOKEN exclusively server-side.
func (c *Client) ProxyCameraSnapshot(ctx context.Context, entityID string) ([]byte, string, error) {
	if err := security.ValidateCameraEntityID(entityID); err != nil {
		return nil, "", err
	}
	if c.demoMode {
		return nil, "", errors.New("camera proxy disabled in demo mode")
	}

	endpoint := fmt.Sprintf("%s/camera_proxy/%s", supervisorRESTBase, entityID)
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, endpoint, nil)
	if err != nil {
		return nil, "", err
	}
	req.Header.Set("Authorization", "Bearer "+c.token)

	resp, err := c.http.Do(req)
	if err != nil {
		return nil, "", err
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return nil, "", fmt.Errorf("camera proxy returned HTTP %d", resp.StatusCode)
	}
	data, err := io.ReadAll(io.LimitReader(resp.Body, 8*1024*1024))
	if err != nil {
		return nil, "", err
	}
	ct := resp.Header.Get("Content-Type")
	if !strings.HasPrefix(ct, "image/") {
		ct = "image/jpeg"
	}
	return data, ct, nil
}

// RegisterWS adds a browser WebSocket client to the broadcast hub.
func (c *Client) RegisterWS(conn *websocket.Conn) {
	wc := &wsClient{
		conn: conn,
		send: make(chan []byte, 64),
	}

	c.hubMu.Lock()
	c.clients[wc] = struct{}{}
	c.hubMu.Unlock()

	// Writer goroutine.
	go func() {
		defer func() {
			c.unregisterWS(wc)
			_ = conn.Close()
		}()
		for msg := range wc.send {
			_ = conn.SetWriteDeadline(time.Now().Add(10 * time.Second))
			if err := conn.WriteMessage(websocket.TextMessage, msg); err != nil {
				return
			}
		}
	}()

	// Reader goroutine (keeps connection alive and detects disconnects).
	go func() {
		defer func() {
			c.unregisterWS(wc)
			_ = conn.Close()
		}()
		conn.SetReadLimit(4096)
		for {
			if _, _, err := conn.ReadMessage(); err != nil {
				return
			}
		}
	}()
}

func (c *Client) unregisterWS(wc *wsClient) {
	c.hubMu.Lock()
	if _, exists := c.clients[wc]; exists {
		delete(c.clients, wc)
		close(wc.send)
	}
	c.hubMu.Unlock()
}

// Broadcast sends a sanitized message to all connected dashboard browsers.
func (c *Client) Broadcast(msg WSOutMessage) {
	data, err := json.Marshal(msg)
	if err != nil {
		return
	}
	c.hubMu.RLock()
	defer c.hubMu.RUnlock()
	for wc := range c.clients {
		select {
		case wc.send <- data:
		default:
			// Slow consumer: drop event rather than blocking HA ingestion loop.
		}
	}
}

func (c *Client) seedDemoData() {
	c.areas = map[string]HAArea{
		"salon":           {AreaID: "salon", Name: "Salon", Icon: "sofa"},
		"cuisine":         {AreaID: "cuisine", Name: "Cuisine", Icon: "utensils"},
		"chambre_parent":  {AreaID: "chambre_parent", Name: "Chambre", Icon: "bed"},
		"bureau":          {AreaID: "bureau", Name: "Bureau", Icon: "laptop"},
		"salle_de_bain":   {AreaID: "salle_de_bain", Name: "Salle de bain", Icon: "droplets"},
		"entree":          {AreaID: "entree", Name: "Entrée", Icon: "door"},
	}

	c.entities = map[string]HAEntity{
		"weather.maison": {
			EntityID: "weather.maison", Domain: "weather", State: "partlycloudy",
			FriendlyName: "Météo Maison", AreaID: "",
			Attributes: map[string]any{"temperature": 19.4, "humidity": 56, "condition": "partlycloudy", "wind_speed": 14},
		},
		"light.salon_canape": {
			EntityID: "light.salon_canape", Domain: "light", State: "on",
			FriendlyName: "Ruban LED Canapé", AreaID: "salon",
			Attributes: map[string]any{"brightness": 198, "rgb_color": []int{255, 194, 122}, "color_temp_kelvin": 2900},
		},
		"light.salon_plafonnier": {
			EntityID: "light.salon_plafonnier", Domain: "light", State: "on",
			FriendlyName: "Suspension Salon", AreaID: "salon",
			Attributes: map[string]any{"brightness": 160, "rgb_color": []int{255, 226, 178}, "color_temp_kelvin": 3200},
		},
		"climate.salon": {
			EntityID: "climate.salon", Domain: "climate", State: "heat",
			FriendlyName: "Thermostat Salon", AreaID: "salon",
			Attributes: map[string]any{"temperature": 21.0, "current_temperature": 20.6, "hvac_mode": "heat", "hvac_action": "heating", "min_temp": 14, "max_temp": 26},
		},
		"cover.salon_baie": {
			EntityID: "cover.salon_baie", Domain: "cover", State: "open",
			FriendlyName: "Baie Vitrée", AreaID: "salon",
			Attributes: map[string]any{"current_position": 85},
		},
		"media_player.salon_tv": {
			EntityID: "media_player.salon_tv", Domain: "media_player", State: "playing",
			FriendlyName: "Apple TV Salon", AreaID: "salon",
			Attributes: map[string]any{"media_title": "Nuit Calme (Acoustic)", "media_artist": "Solène", "volume_level": 0.42, "is_volume_muted": false},
		},
		"sensor.salon_temperature": {
			EntityID: "sensor.salon_temperature", Domain: "sensor", State: "20.6",
			FriendlyName: "Température Salon", AreaID: "salon", DeviceClass: "temperature", Unit: "°C",
			Attributes: map[string]any{"device_class": "temperature", "unit_of_measurement": "°C"},
			Sparkline:  []float64{19.4, 19.6, 19.8, 20.1, 20.3, 20.5, 20.4, 20.6},
		},
		"sensor.salon_humidity": {
			EntityID: "sensor.salon_humidity", Domain: "sensor", State: "48",
			FriendlyName: "Humidité Salon", AreaID: "salon", DeviceClass: "humidity", Unit: "%",
			Attributes: map[string]any{"device_class": "humidity", "unit_of_measurement": "%"},
			Sparkline:  []float64{50, 49, 49, 48, 47, 48, 48, 48},
		},
		"light.cuisine_ilot": {
			EntityID: "light.cuisine_ilot", Domain: "light", State: "on",
			FriendlyName: "Îlot Cuisine", AreaID: "cuisine",
			Attributes: map[string]any{"brightness": 225, "rgb_color": []int{255, 244, 224}, "color_temp_kelvin": 3800},
		},
		"sensor.cuisine_temperature": {
			EntityID: "sensor.cuisine_temperature", Domain: "sensor", State: "21.4",
			FriendlyName: "Température Cuisine", AreaID: "cuisine", DeviceClass: "temperature", Unit: "°C",
			Attributes: map[string]any{"device_class": "temperature", "unit_of_measurement": "°C"},
			Sparkline:  []float64{20.1, 20.3, 20.9, 21.6, 21.8, 21.5, 21.3, 21.4},
		},
		"switch.cuisine_cafetiere": {
			EntityID: "switch.cuisine_cafetiere", Domain: "switch", State: "off",
			FriendlyName: "Machine à café", AreaID: "cuisine",
			Attributes: map[string]any{},
		},
		"light.chambre_chevet": {
			EntityID: "light.chambre_chevet", Domain: "light", State: "off",
			FriendlyName: "Lampe de chevet", AreaID: "chambre_parent",
			Attributes: map[string]any{"brightness": 110, "rgb_color": []int{255, 168, 92}, "color_temp_kelvin": 2400},
		},
		"sensor.chambre_temperature": {
			EntityID: "sensor.chambre_temperature", Domain: "sensor", State: "18.8",
			FriendlyName: "Température Chambre", AreaID: "chambre_parent", DeviceClass: "temperature", Unit: "°C",
			Attributes: map[string]any{"device_class": "temperature", "unit_of_measurement": "°C"},
			Sparkline:  []float64{19.2, 19.0, 18.9, 18.7, 18.6, 18.7, 18.8, 18.8},
		},
		"binary_sensor.chambre_fenetre": {
			EntityID: "binary_sensor.chambre_fenetre", Domain: "binary_sensor", State: "on",
			FriendlyName: "Fenêtre Chambre", AreaID: "chambre_parent", DeviceClass: "window",
			Attributes: map[string]any{"device_class": "window"},
		},
		"sensor.chambre_batterie_capteur": {
			EntityID: "sensor.chambre_batterie_capteur", Domain: "sensor", State: "12",
			FriendlyName: "Batterie Capteur Chambre", AreaID: "chambre_parent", DeviceClass: "battery", Unit: "%",
			Attributes: map[string]any{"device_class": "battery", "unit_of_measurement": "%"},
		},
		"light.bureau_barre": {
			EntityID: "light.bureau_barre", Domain: "light", State: "on",
			FriendlyName: "Barre Écran Bureau", AreaID: "bureau",
			Attributes: map[string]any{"brightness": 210, "rgb_color": []int{173, 216, 255}, "color_temp_kelvin": 4600},
		},
		"sensor.bureau_temperature": {
			EntityID: "sensor.bureau_temperature", Domain: "sensor", State: "21.1",
			FriendlyName: "Température Bureau", AreaID: "bureau", DeviceClass: "temperature", Unit: "°C",
			Attributes: map[string]any{"device_class": "temperature", "unit_of_measurement": "°C"},
			Sparkline:  []float64{20.0, 20.3, 20.6, 20.8, 21.0, 21.2, 21.1, 21.1},
		},
		"switch.bureau_recharge": {
			EntityID: "switch.bureau_recharge", Domain: "switch", State: "on",
			FriendlyName: "Station Recharge", AreaID: "bureau",
			Attributes: map[string]any{"device_class": "outlet"},
		},
		"sensor.sdb_temperature": {
			EntityID: "sensor.sdb_temperature", Domain: "sensor", State: "22.3",
			FriendlyName: "Température Salle de bain", AreaID: "salle_de_bain", DeviceClass: "temperature", Unit: "°C",
			Attributes: map[string]any{"device_class": "temperature", "unit_of_measurement": "°C"},
			Sparkline:  []float64{21.2, 21.5, 22.8, 23.1, 22.7, 22.5, 22.4, 22.3},
		},
		"sensor.sdb_humidity": {
			EntityID: "sensor.sdb_humidity", Domain: "sensor", State: "64",
			FriendlyName: "Humidité Salle de bain", AreaID: "salle_de_bain", DeviceClass: "humidity", Unit: "%",
			Attributes: map[string]any{"device_class": "humidity", "unit_of_measurement": "%"},
			Sparkline:  []float64{58, 60, 74, 71, 68, 66, 65, 64},
		},
		"switch.sdb_lave_linge": {
			EntityID: "switch.sdb_lave_linge", Domain: "switch", State: "on",
			FriendlyName: "Lave-linge", AreaID: "salle_de_bain",
			Attributes: map[string]any{},
		},
		"lock.entree_porte": {
			EntityID: "lock.entree_porte", Domain: "lock", State: "locked",
			FriendlyName: "Serrure Entrée", AreaID: "entree",
			Attributes: map[string]any{},
		},
		"light.entree_spot": {
			EntityID: "light.entree_spot", Domain: "light", State: "off",
			FriendlyName: "Spot Entrée", AreaID: "entree",
			Attributes: map[string]any{"brightness": 180, "rgb_color": []int{255, 228, 196}},
		},
		// Community Ecosystem Demo Entities (Alarmo, Presence, Energy/Solar, AdGuard, Frigate)
		"alarm_control_panel.alarmo": {
			EntityID: "alarm_control_panel.alarmo", Domain: "alarm_control_panel", State: "armed_home",
			FriendlyName: "Alarmo", AreaID: "entree",
			Attributes: map[string]any{"code_format": "number", "code_arm_required": false, "changed_by": "Aura Dashboard"},
		},
		"person.alex": {
			EntityID: "person.alex", Domain: "person", State: "home",
			FriendlyName: "Alex", AreaID: "",
			Attributes: map[string]any{},
		},
		"person.camille": {
			EntityID: "person.camille", Domain: "person", State: "not_home",
			FriendlyName: "Camille", AreaID: "",
			Attributes: map[string]any{},
		},
		"sensor.maison_puissance_totale": {
			EntityID: "sensor.maison_puissance_totale", Domain: "sensor", State: "1420",
			FriendlyName: "Puissance Maison", AreaID: "", DeviceClass: "power", Unit: "W",
			Attributes: map[string]any{"device_class": "power", "unit_of_measurement": "W"},
			Sparkline:  []float64{620, 740, 1850, 1620, 1290, 1510, 1380, 1420},
		},
		"sensor.solaire_production": {
			EntityID: "sensor.solaire_production", Domain: "sensor", State: "2180",
			FriendlyName: "Production Solaire", AreaID: "", DeviceClass: "power", Unit: "W",
			Attributes: map[string]any{"device_class": "power", "unit_of_measurement": "W"},
			Sparkline:  []float64{0, 240, 980, 1750, 2340, 2490, 2310, 2180},
		},
		"switch.adguard_protection": {
			EntityID: "switch.adguard_protection", Domain: "switch", State: "on",
			FriendlyName: "AdGuard Home Protection", AreaID: "",
			Attributes: map[string]any{},
		},
		"sensor.adguard_taux_blocage": {
			EntityID: "sensor.adguard_taux_blocage", Domain: "sensor", State: "24.6",
			FriendlyName: "AdGuard Taux de blocage", AreaID: "", Unit: "%",
			Attributes: map[string]any{"unit_of_measurement": "%"},
		},
		"camera.frigate_entree": {
			EntityID: "camera.frigate_entree", Domain: "camera", State: "idle",
			FriendlyName: "Caméra Entrée (Frigate)", AreaID: "entree",
			Attributes: map[string]any{},
		},
	}

	c.addons = []supervisorAddon{
		{Name: "Alarmo", Slug: "alarmo", State: "started", Version: "1.10.5"},
		{Name: "Zigbee2MQTT", Slug: "45df7312_zigbee2mqtt", State: "started", UpdateAvailable: true, Ingress: true, IngressURL: "/api/hassio_ingress/demo-z2m", Version: "2.1.0"},
		{Name: "Frigate NVR", Slug: "ccab4aaf_frigate", State: "started", Ingress: true, IngressURL: "/api/hassio_ingress/demo-frigate", Version: "0.14.1"},
		{Name: "AdGuard Home", Slug: "a0d7b954_adguard", State: "started", Ingress: true, IngressURL: "/api/hassio_ingress/demo-adguard", Version: "5.2.0"},
		{Name: "Music Assistant", Slug: "d5369777_music_assistant", State: "started", Ingress: true, IngressURL: "/api/hassio_ingress/demo-mass", Version: "2.3.4"},
		{Name: "ESPHome", Slug: "5c53de3b_esphome", State: "started", Ingress: true, IngressURL: "/api/hassio_ingress/demo-esphome", Version: "2024.12.2"},
		{Name: "Tailscale", Slug: "a0d7b954_tailscale", State: "started", Version: "0.23.0"},
	}

	ctx := context.Background()
	now := time.Now().UTC().Format(time.RFC3339)
	_, _ = c.store.UpsertInboxEntity(ctx, storage.InboxItem{
		EntityID:     "sensor.salon_co2",
		FriendlyName: "Capteur CO₂ Salon",
		Domain:       "sensor",
		DeviceClass:  "carbon_dioxide",
		AreaID:       "salon",
		Status:       "pending",
		DetectedAt:   now,
	})
	_, _ = c.store.UpsertInboxEntity(ctx, storage.InboxItem{
		EntityID:     "light.terrasse_guirlande",
		FriendlyName: "Guirlande Terrasse",
		Domain:       "light",
		AreaID:       "salon",
		Status:       "pending",
		DetectedAt:   now,
	})
	_, _ = c.store.UpsertInboxEntity(ctx, storage.InboxItem{
		EntityID:       "sensor.salon_zigbee_linkquality",
		FriendlyName:   "Salon Linkquality",
		Domain:         "sensor",
		DeviceClass:    "signal_strength",
		AreaID:         "salon",
		EntityCategory: "diagnostic",
		Status:         "quarantined",
		DetectedAt:     now,
	})
}

func (c *Client) applyDemoService(domain, service, entityID string, payload map[string]any) {
	c.mu.Lock()
	ent, ok := c.entities[entityID]
	if !ok {
		c.mu.Unlock()
		return
	}

	switch domain {
	case "light":
		switch service {
		case "turn_on":
			ent.State = "on"
			if b, ok := payload["brightness"]; ok {
				ent.Attributes["brightness"] = b
			}
			if bp, ok := payload["brightness_pct"].(float64); ok {
				ent.Attributes["brightness"] = int(bp * 2.55)
			}
			if rgb, ok := payload["rgb_color"]; ok {
				ent.Attributes["rgb_color"] = rgb
			}
			if k, ok := payload["color_temp_kelvin"]; ok {
				ent.Attributes["color_temp_kelvin"] = k
			}
		case "turn_off":
			ent.State = "off"
		case "toggle":
			if ent.State == "on" {
				ent.State = "off"
			} else {
				ent.State = "on"
			}
		}
	case "switch", "fan":
		switch service {
		case "turn_on":
			ent.State = "on"
		case "turn_off":
			ent.State = "off"
		case "toggle":
			if ent.State == "on" {
				ent.State = "off"
			} else {
				ent.State = "on"
			}
		}
		if p, ok := payload["percentage"]; ok {
			ent.Attributes["percentage"] = p
		}
	case "climate":
		if t, ok := payload["temperature"]; ok {
			ent.Attributes["temperature"] = t
		}
		if m, ok := payload["hvac_mode"].(string); ok {
			ent.State = m
			ent.Attributes["hvac_mode"] = m
		}
	case "cover":
		switch service {
		case "open_cover":
			ent.State = "open"
			ent.Attributes["current_position"] = 100
		case "close_cover":
			ent.State = "closed"
			ent.Attributes["current_position"] = 0
		case "set_cover_position":
			if p, ok := payload["position"].(float64); ok {
				ent.Attributes["current_position"] = int(p)
				if p == 0 {
					ent.State = "closed"
				} else {
					ent.State = "open"
				}
			}
		}
	case "lock":
		if service == "lock" {
			ent.State = "locked"
		} else if service == "unlock" {
			ent.State = "unlocked"
		}
	case "alarm_control_panel":
		switch service {
		case "alarm_arm_home":
			ent.State = "armed_home"
		case "alarm_arm_away":
			ent.State = "armed_away"
		case "alarm_arm_night":
			ent.State = "armed_night"
		case "alarm_arm_vacation":
			ent.State = "armed_vacation"
		case "alarm_arm_custom_bypass":
			ent.State = "armed_custom_bypass"
		case "alarm_disarm":
			ent.State = "disarmed"
		}
	case "input_boolean", "remote":
		switch service {
		case "turn_on":
			ent.State = "on"
		case "turn_off":
			ent.State = "off"
		case "toggle":
			if ent.State == "on" {
				ent.State = "off"
			} else {
				ent.State = "on"
			}
		}
	case "select", "input_select":
		if service == "select_option" {
			if opt, ok := payload["option"].(string); ok && opt != "" {
				ent.State = opt
			}
		}
	case "lawn_mower":
		switch service {
		case "start_mowing":
			ent.State = "mowing"
		case "pause":
			ent.State = "paused"
		case "dock":
			ent.State = "docked"
		}
	case "media_player":
		switch service {
		case "media_play":
			ent.State = "playing"
		case "media_pause":
			ent.State = "paused"
		case "media_play_pause":
			if ent.State == "playing" {
				ent.State = "paused"
			} else {
				ent.State = "playing"
			}
		case "volume_set":
			if v, ok := payload["volume_level"]; ok {
				ent.Attributes["volume_level"] = v
			}
		case "volume_mute":
			if v, ok := payload["is_volume_muted"]; ok {
				ent.Attributes["is_volume_muted"] = v
			}
		}
	}

	ent.LastChanged = time.Now().UTC().Format(time.RFC3339)
	c.entities[entityID] = ent
	c.mu.Unlock()

	c.Broadcast(WSOutMessage{
		Type:    "state_changed",
		Payload: ent,
	})
}

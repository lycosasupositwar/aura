package api

import (
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"

	"aura-dashboard/internal/ha"
	"aura-dashboard/internal/security"
	"aura-dashboard/internal/storage"

	"github.com/gorilla/websocket"
)

const maxJSONBodyBytes = 64 * 1024

type Handler struct {
	store    *storage.Store
	haClient *ha.Client
	logger   *slog.Logger
	upgrader websocket.Upgrader
}

func NewHandler(store *storage.Store, haClient *ha.Client, logger *slog.Logger) *Handler {
	return &Handler{
		store:    store,
		haClient: haClient,
		logger:   logger,
		upgrader: websocket.Upgrader{
			ReadBufferSize:  1024,
			WriteBufferSize: 1024,
			CheckOrigin:     security.CheckWSOrigin,
		},
	}
}

func (h *Handler) RegisterRoutes(mux *http.ServeMux, demoMode bool) {
	guard := security.RequireIngressOrDemo(demoMode)

	// Lightweight health probe (no sensitive data).
	mux.HandleFunc("GET /api/health", h.handleHealth)

	// Protected API endpoints (Ingress + Origin verification).
	mux.Handle("GET /api/bootstrap", guard(http.HandlerFunc(h.handleBootstrap)))
	mux.Handle("POST /api/services/{domain}/{service}", guard(http.HandlerFunc(h.handleServiceCall)))
	mux.Handle("GET /api/preferences", guard(http.HandlerFunc(h.handleGetPreferences)))
	mux.Handle("PUT /api/preferences", guard(http.HandlerFunc(h.handleUpdatePreferences)))
	mux.Handle("GET /api/usage/scores", guard(http.HandlerFunc(h.handleGetScores)))
	mux.Handle("POST /api/usage/reset", guard(http.HandlerFunc(h.handleResetUsage)))
	mux.Handle("GET /api/inbox", guard(http.HandlerFunc(h.handleGetInbox)))
	mux.Handle("POST /api/inbox/{action}", guard(http.HandlerFunc(h.handleInboxAction)))
	mux.Handle("GET /api/automations", guard(http.HandlerFunc(h.handleGetAutomations)))
	mux.Handle("POST /api/automations", guard(http.HandlerFunc(h.handleCreateAutomation)))
	mux.Handle("PUT /api/automations/{id}", guard(http.HandlerFunc(h.handleUpdateAutomation)))
	mux.Handle("DELETE /api/automations/{id}", guard(http.HandlerFunc(h.handleDeleteAutomation)))
	mux.Handle("POST /api/automations/dismiss", guard(http.HandlerFunc(h.handleDismissSuggestion)))
	mux.Handle("POST /api/guest/unlock", guard(http.HandlerFunc(h.handleGuestUnlock)))
	mux.Handle("GET /api/camera/{entity_id}", guard(http.HandlerFunc(h.handleCameraProxy)))
	mux.Handle("GET /api/ws", guard(http.HandlerFunc(h.handleWS)))
}

func (h *Handler) handleHealth(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]any{
		"status":       "ok",
		"demo_mode":    h.haClient.IsDemoMode(),
		"ha_connected": h.haClient.IsConnected(),
	})
}

func (h *Handler) handleBootstrap(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()

	prefs, err := h.store.GetPreferences(ctx)
	if err != nil {
		h.logger.Error("get preferences failed", "err", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
		return
	}
	settings, err := h.store.GetSettings(ctx)
	if err != nil {
		h.logger.Error("get settings failed", "err", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
		return
	}
	now := time.Now()
	scores, err := h.store.GetContextualScores(ctx, now, 12)
	if err != nil {
		h.logger.Error("get scores failed", "err", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
		return
	}
	learning, err := h.store.GetLearningStatus(ctx, now)
	if err != nil {
		h.logger.Warn("get learning status failed", "err", err)
		learning = storage.LearningStatus{TargetDays: 30, Phase: "discovery"}
	}
	inbox, err := h.store.GetPendingInbox(ctx)
	if err != nil {
		h.logger.Error("get inbox failed", "err", err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
		return
	}
	quarantined, err := h.store.GetQuarantinedCount(ctx)
	if err != nil {
		quarantined = 0
	}
	suggestions, err := h.store.GetAutomationSuggestions(ctx, now, 6)
	if err != nil {
		h.logger.Warn("get automation suggestions failed", "err", err)
		suggestions = make([]storage.AutomationSuggestion, 0)
	}
	automations, err := h.store.ListAuraAutomations(ctx)
	if err != nil {
		h.logger.Warn("list automations failed", "err", err)
		automations = make([]storage.AuraAutomation, 0)
	}

	theme := settings["theme"]
	if !security.IsValidTheme(theme) {
		theme = "auto"
	}
	houseMode := settings["house_mode"]
	if !security.IsValidHouseMode(houseMode) {
		houseMode = "home"
	}
	kioskIdleMinutes := 0
	if raw := settings["kiosk_idle_minutes"]; raw != "" {
		if parsed, perr := strconv.Atoi(raw); perr == nil && parsed >= 0 && parsed <= 60 {
			kioskIdleMinutes = parsed
		}
	}
	guestMode := settings["guest_mode"] == "true"
	guestPinConfigured := settings["guest_pin_hash"] != ""

	writeJSON(w, http.StatusOK, map[string]any{
		"demo_mode":              h.haClient.IsDemoMode(),
		"ha_connected":           h.haClient.IsConnected(),
		"areas":                  h.haClient.GetAreas(),
		"entities":               h.haClient.GetEntities(),
		"preferences":            prefs,
		"theme":                  theme,
		"house_mode":             houseMode,
		"kiosk_idle_minutes":     kioskIdleMinutes,
		"guest_mode":             guestMode,
		"guest_pin_configured":   guestPinConfigured,
		"scores":                 scores,
		"learning":               learning,
		"automation_suggestions": suggestions,
		"automations":            automations,
		"inbox":                  inbox,
		"quarantined_count":      quarantined,
		"ecosystem":              h.haClient.BuildEcosystemProfile(),
		"panel_path":             h.haClient.GetPanelPath(),
		"intro_seen":             settings["intro_seen"] == "true",
	})
}

func (h *Handler) handleServiceCall(w http.ResponseWriter, r *http.Request) {
	domain := r.PathValue("domain")
	service := r.PathValue("service")

	body, err := readLimitedJSON(w, r)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	var payload map[string]any
	if err := json.Unmarshal(body, &payload); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid json payload"})
		return
	}

	entityID, _ := payload["entity_id"].(string)
	if err := security.ValidateServiceCall(domain, service, entityID); err != nil {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": err.Error()})
		return
	}

	if err := h.haClient.CallService(r.Context(), domain, service, entityID, payload); err != nil {
		h.logger.Warn("service call rejected or failed", "domain", domain, "service", service, "entity_id", entityID, "err", err)
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "service call failed"})
		return
	}

	if err := h.store.RecordUsage(r.Context(), entityID, domain+"."+service, time.Now()); err != nil {
		h.logger.Warn("failed to record usage", "err", err)
	}

	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (h *Handler) handleGetPreferences(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	prefs, err := h.store.GetPreferences(ctx)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
		return
	}
	settings, err := h.store.GetSettings(ctx)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
		return
	}
	theme := settings["theme"]
	if !security.IsValidTheme(theme) {
		theme = "auto"
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"preferences": prefs,
		"theme":       theme,
	})
}

func (h *Handler) handleUpdatePreferences(w http.ResponseWriter, r *http.Request) {
	body, err := readLimitedJSON(w, r)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	var req struct {
		EntityID         *string `json:"entity_id"`
		Pinned           *bool   `json:"pinned"`
		Hidden           *bool   `json:"hidden"`
		SortOrder        *int    `json:"sort_order"`
		CustomType       *string `json:"custom_type"`
		Theme            *string `json:"theme"`
		HouseMode        *string `json:"house_mode"`
		KioskIdleMinutes *int    `json:"kiosk_idle_minutes"`
		GuestMode        *bool   `json:"guest_mode"`
		GuestPIN         *string `json:"guest_pin"`
		IntroSeen        *bool   `json:"intro_seen"`
	}
	if err := json.Unmarshal(body, &req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid json payload"})
		return
	}

	ctx := r.Context()
	if req.Theme != nil {
		if !security.IsValidTheme(*req.Theme) {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid theme"})
			return
		}
		if err := h.store.SetSetting(ctx, "theme", *req.Theme); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
			return
		}
	}

	if req.IntroSeen != nil {
		val := "false"
		if *req.IntroSeen {
			val = "true"
		}
		if err := h.store.SetSetting(ctx, "intro_seen", val); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
			return
		}
	}

	if req.HouseMode != nil {
		if !security.IsValidHouseMode(*req.HouseMode) {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid house_mode"})
			return
		}
		if err := h.store.SetSetting(ctx, "house_mode", *req.HouseMode); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
			return
		}
	}

	if req.KioskIdleMinutes != nil {
		mins := *req.KioskIdleMinutes
		if mins < 0 || mins > 60 {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid kiosk_idle_minutes"})
			return
		}
		if err := h.store.SetSetting(ctx, "kiosk_idle_minutes", strconv.Itoa(mins)); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
			return
		}
	}

	if req.GuestPIN != nil {
		trimmedPin := strings.TrimSpace(*req.GuestPIN)
		if trimmedPin == "" {
			if err := h.store.SetSetting(ctx, "guest_pin_hash", ""); err != nil {
				writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
				return
			}
		} else {
			if !security.IsValidGuestPIN(trimmedPin) {
				writeJSON(w, http.StatusBadRequest, map[string]string{"error": "PIN must be 4 to 8 digits"})
				return
			}
			sum := sha256.Sum256([]byte(trimmedPin))
			if err := h.store.SetSetting(ctx, "guest_pin_hash", hex.EncodeToString(sum[:])); err != nil {
				writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
				return
			}
		}
	}

	if req.GuestMode != nil {
		if !*req.GuestMode {
			// When a Guest PIN is configured, disabling Guest Mode requires POST /api/guest/unlock.
			settings, serr := h.store.GetSettings(ctx)
			if serr == nil && settings["guest_pin_hash"] != "" {
				writeJSON(w, http.StatusForbidden, map[string]string{"error": "guest PIN required"})
				return
			}
		}
		val := "false"
		if *req.GuestMode {
			val = "true"
		}
		if err := h.store.SetSetting(ctx, "guest_mode", val); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
			return
		}
	}

	if req.EntityID != nil {
		if err := security.ValidateEntityID(*req.EntityID); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
		pinned := false
		if req.Pinned != nil {
			pinned = *req.Pinned
		}
		hidden := false
		if req.Hidden != nil {
			hidden = *req.Hidden
		}
		sortOrder := 0
		if req.SortOrder != nil {
			sortOrder = *req.SortOrder
		}
		customType := ""
		if req.CustomType != nil {
			if !security.IsValidCustomType(*req.CustomType) {
				writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid custom_type"})
				return
			}
			customType = *req.CustomType
		}
		if err := h.store.UpsertEntityPreference(ctx, *req.EntityID, pinned, hidden, sortOrder, customType); err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
			return
		}
	}

	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (h *Handler) handleGetScores(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	now := time.Now()
	scores, err := h.store.GetContextualScores(ctx, now, 12)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
		return
	}
	learning, err := h.store.GetLearningStatus(ctx, now)
	if err != nil {
		learning = storage.LearningStatus{TargetDays: 30, Phase: "discovery"}
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"scores":   scores,
		"learning": learning,
	})
}

func (h *Handler) handleResetUsage(w http.ResponseWriter, r *http.Request) {
	if err := h.store.ResetUsage(r.Context()); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (h *Handler) handleGetInbox(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	items, err := h.store.GetPendingInbox(ctx)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
		return
	}
	quarantined, _ := h.store.GetQuarantinedCount(ctx)
	writeJSON(w, http.StatusOK, map[string]any{
		"inbox":             items,
		"quarantined_count": quarantined,
	})
}

func (h *Handler) handleInboxAction(w http.ResponseWriter, r *http.Request) {
	action := r.PathValue("action")
	var status string
	switch action {
	case "accept":
		status = "accepted"
	case "dismiss":
		status = "dismissed"
	default:
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid inbox action"})
		return
	}

	body, err := readLimitedJSON(w, r)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	var req struct {
		EntityID string `json:"entity_id"`
	}
	if err := json.Unmarshal(body, &req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid json payload"})
		return
	}
	if err := security.ValidateEntityID(req.EntityID); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	if err := h.store.UpdateInboxStatus(r.Context(), req.EntityID, status); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
		return
	}
	if status == "dismissed" {
		_ = h.store.UpsertEntityPreference(r.Context(), req.EntityID, false, true, 0, "")
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (h *Handler) handleCameraProxy(w http.ResponseWriter, r *http.Request) {
	entityID := r.PathValue("entity_id")
	if err := security.ValidateCameraEntityID(entityID); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	imgBytes, contentType, err := h.haClient.ProxyCameraSnapshot(r.Context(), entityID)
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "camera snapshot unavailable"})
		return
	}
	w.Header().Set("Content-Type", contentType)
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(imgBytes)
}

func (h *Handler) handleWS(w http.ResponseWriter, r *http.Request) {
	conn, err := h.upgrader.Upgrade(w, r, nil)
	if err != nil {
		return
	}
	h.haClient.RegisterWS(conn)
}

type automationRequest struct {
	ID          string   `json:"id"`
	Alias       string   `json:"alias"`
	EntityID    string   `json:"entity_id"`
	ActionType  string   `json:"action_type"`
	TriggerTime string   `json:"trigger_time"`
	Weekdays    []string `json:"weekdays"`
	OnlyIfHome  bool     `json:"only_if_home"`
	Enabled     bool     `json:"enabled"`
	SourceKey   string   `json:"source_key"`
}

func makeAuraAutomationID(entityID string) string {
	sanitized := strings.ReplaceAll(strings.ToLower(entityID), ".", "_")
	if len(sanitized) > 28 {
		sanitized = sanitized[:28]
	}
	return fmt.Sprintf("aura_%s_%d", sanitized, time.Now().Unix())
}

func (h *Handler) handleGetAutomations(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	suggestions, err := h.store.GetAutomationSuggestions(ctx, time.Now(), 6)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
		return
	}
	automations, err := h.store.ListAuraAutomations(ctx)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{
		"automation_suggestions": suggestions,
		"automations":            automations,
	})
}

func (h *Handler) handleCreateAutomation(w http.ResponseWriter, r *http.Request) {
	body, err := readLimitedJSON(w, r)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	var req automationRequest
	if err := json.Unmarshal(body, &req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid json payload"})
		return
	}

	req.Alias = strings.TrimSpace(req.Alias)
	if req.ID == "" {
		req.ID = makeAuraAutomationID(req.EntityID)
	}
	if err := security.ValidateAuraAutomationID(req.ID); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	if err := security.ValidateAuraAutomationInput(req.Alias, req.EntityID, req.ActionType, req.TriggerTime, req.Weekdays); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	if req.SourceKey != "" {
		if err := security.ValidateSuggestionKey(req.SourceKey); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
	}

	auto := storage.AuraAutomation{
		ID:          req.ID,
		Alias:       req.Alias,
		EntityID:    req.EntityID,
		ActionType:  req.ActionType,
		TriggerTime: req.TriggerTime,
		Weekdays:    req.Weekdays,
		OnlyIfHome:  req.OnlyIfHome,
		Enabled:     req.Enabled,
		SourceKey:   req.SourceKey,
		SyncedToHA:  h.haClient.IsDemoMode(),
	}

	if err := h.haClient.SyncAutomationToHA(r.Context(), auto); err != nil {
		h.logger.Warn("ha automation sync failed", "id", auto.ID, "err", err)
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "failed to sync automation with Home Assistant"})
		return
	}
	auto.SyncedToHA = true

	if err := h.store.UpsertAuraAutomation(r.Context(), auto); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"ok": true, "automation": auto})
}

func (h *Handler) handleUpdateAutomation(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := security.ValidateAuraAutomationID(id); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	body, err := readLimitedJSON(w, r)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	var req automationRequest
	if err := json.Unmarshal(body, &req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid json payload"})
		return
	}

	req.Alias = strings.TrimSpace(req.Alias)
	if err := security.ValidateAuraAutomationInput(req.Alias, req.EntityID, req.ActionType, req.TriggerTime, req.Weekdays); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	auto := storage.AuraAutomation{
		ID:          id,
		Alias:       req.Alias,
		EntityID:    req.EntityID,
		ActionType:  req.ActionType,
		TriggerTime: req.TriggerTime,
		Weekdays:    req.Weekdays,
		OnlyIfHome:  req.OnlyIfHome,
		Enabled:     req.Enabled,
		SourceKey:   req.SourceKey,
		SyncedToHA:  true,
	}

	if err := h.haClient.SyncAutomationToHA(r.Context(), auto); err != nil {
		h.logger.Warn("ha automation update sync failed", "id", auto.ID, "err", err)
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "failed to update automation in Home Assistant"})
		return
	}

	if err := h.store.UpsertAuraAutomation(r.Context(), auto); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true, "automation": auto})
}

func (h *Handler) handleDeleteAutomation(w http.ResponseWriter, r *http.Request) {
	id := r.PathValue("id")
	if err := security.ValidateAuraAutomationID(id); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	if err := h.haClient.DeleteAutomationFromHA(r.Context(), id); err != nil {
		h.logger.Warn("ha automation delete failed", "id", id, "err", err)
	}
	if err := h.store.DeleteAuraAutomation(r.Context(), id); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (h *Handler) handleDismissSuggestion(w http.ResponseWriter, r *http.Request) {
	body, err := readLimitedJSON(w, r)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	var req struct {
		SuggestionKey string `json:"suggestion_key"`
	}
	if err := json.Unmarshal(body, &req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid json payload"})
		return
	}
	if err := security.ValidateSuggestionKey(req.SuggestionKey); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	if err := h.store.DismissSuggestion(r.Context(), req.SuggestionKey); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func (h *Handler) handleGuestUnlock(w http.ResponseWriter, r *http.Request) {
	body, err := readLimitedJSON(w, r)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	var req struct {
		PIN string `json:"pin"`
	}
	if err := json.Unmarshal(body, &req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid json payload"})
		return
	}

	ctx := r.Context()
	settings, err := h.store.GetSettings(ctx)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
		return
	}
	storedHash := settings["guest_pin_hash"]
	if storedHash != "" {
		pin := strings.TrimSpace(req.PIN)
		if !security.IsValidGuestPIN(pin) {
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "invalid pin"})
			return
		}
		sum := sha256.Sum256([]byte(pin))
		candidateHash := hex.EncodeToString(sum[:])
		if subtle.ConstantTimeCompare([]byte(candidateHash), []byte(storedHash)) != 1 {
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "invalid pin"})
			return
		}
	}

	if err := h.store.SetSetting(ctx, "guest_mode", "false"); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "database error"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"ok": true})
}

func readLimitedJSON(w http.ResponseWriter, r *http.Request) ([]byte, error) {
	r.Body = http.MaxBytesReader(w, r.Body, maxJSONBodyBytes)
	defer r.Body.Close()
	return io.ReadAll(r.Body)
}

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

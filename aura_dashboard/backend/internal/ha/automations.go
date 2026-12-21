package ha

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"

	"aura-dashboard/internal/security"
	"aura-dashboard/internal/storage"
)

func resolveAutomationService(entityID, actionType string) (string, error) {
	parts := strings.SplitN(entityID, ".", 2)
	if len(parts) != 2 {
		return "", fmt.Errorf("invalid entity_id %q", entityID)
	}
	domain := parts[0]
	var service string
	switch domain {
	case "cover":
		if actionType == "turn_off" {
			service = "close_cover"
		} else {
			service = "open_cover"
		}
	case "lock":
		if actionType == "turn_off" {
			service = "lock"
		} else {
			service = "unlock"
		}
	case "light", "switch", "input_boolean", "fan", "climate", "media_player", "vacuum":
		if actionType == "turn_off" {
			service = "turn_off"
		} else {
			service = "turn_on"
		}
	default:
		return "", fmt.Errorf("unsupported automation domain %q", domain)
	}

	if err := security.ValidateServiceCall(domain, service, entityID); err != nil {
		return "", err
	}
	return domain + "." + service, nil
}

// SyncAutomationToHA creates or updates a native Home Assistant automation via Core REST API.
// Because it uses native HA automations, users can edit/toggle/delete it in either Aura or HA.
func (c *Client) SyncAutomationToHA(ctx context.Context, auto storage.AuraAutomation) error {
	if c.demoMode {
		return nil
	}
	if err := security.ValidateAuraAutomationID(auto.ID); err != nil {
		return err
	}
	if err := security.ValidateAuraAutomationInput(
		auto.Alias,
		auto.EntityID,
		auto.ActionType,
		auto.TriggerTime,
		auto.Weekdays,
	); err != nil {
		return err
	}

	fullService, err := resolveAutomationService(auto.EntityID, auto.ActionType)
	if err != nil {
		return err
	}

	conditions := []map[string]any{
		{
			"condition": "time",
			"weekday":   auto.Weekdays,
		},
	}
	if auto.OnlyIfHome {
		conditions = append(conditions, map[string]any{
			"condition": "numeric_state",
			"entity_id": "zone.home",
			"above":     0,
		})
	}

	payload := map[string]any{
		"id":          auto.ID,
		"alias":       auto.Alias,
		"description": "Créée et gérée par Aura Dashboard (modifiable dans Aura et Home Assistant)",
		"mode":        "single",
		"trigger": []map[string]any{
			{
				"platform": "time",
				"at":       auto.TriggerTime + ":00",
			},
		},
		"condition": conditions,
		"action": []map[string]any{
			{
				"service": fullService,
				"target": map[string]any{
					"entity_id": auto.EntityID,
				},
			},
		},
	}

	body, err := json.Marshal(payload)
	if err != nil {
		return err
	}

	endpoint := fmt.Sprintf("%s/config/automation/config/%s", supervisorRESTBase, auto.ID)
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+c.token)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("create ha automation: %w", err)
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("home assistant automation config returned HTTP %d", resp.StatusCode)
	}

	_ = c.reloadAutomations(ctx)
	_ = c.setAutomationEnabled(ctx, auto.ID, auto.Enabled)
	return nil
}

// DeleteAutomationFromHA removes an Aura-managed native Home Assistant automation.
func (c *Client) DeleteAutomationFromHA(ctx context.Context, id string) error {
	if c.demoMode {
		return nil
	}
	if err := security.ValidateAuraAutomationID(id); err != nil {
		return err
	}

	endpoint := fmt.Sprintf("%s/config/automation/config/%s", supervisorRESTBase, id)
	req, err := http.NewRequestWithContext(ctx, http.MethodDelete, endpoint, nil)
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+c.token)

	resp, err := c.http.Do(req)
	if err != nil {
		return fmt.Errorf("delete ha automation: %w", err)
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 4096))

	if resp.StatusCode >= 200 && resp.StatusCode < 300 {
		_ = c.reloadAutomations(ctx)
		return nil
	}
	if resp.StatusCode == http.StatusNotFound {
		return nil
	}
	return fmt.Errorf("home assistant delete automation returned HTTP %d", resp.StatusCode)
}

func (c *Client) reloadAutomations(ctx context.Context) error {
	endpoint := supervisorRESTBase + "/services/automation/reload"
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader([]byte("{}")))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+c.token)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.http.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 1024))
	return nil
}

func (c *Client) setAutomationEnabled(ctx context.Context, id string, enabled bool) error {
	service := "turn_on"
	if !enabled {
		service = "turn_off"
	}
	endpoint := fmt.Sprintf("%s/services/automation/%s", supervisorRESTBase, service)
	body, err := json.Marshal(map[string]string{"entity_id": "automation." + id})
	if err != nil {
		return err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Authorization", "Bearer "+c.token)
	req.Header.Set("Content-Type", "application/json")

	resp, err := c.http.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 1024))
	return nil
}

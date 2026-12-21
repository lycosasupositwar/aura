package security

import (
	"errors"
	"fmt"
	"regexp"
	"strings"
)

var (
	entityIDRegex   = regexp.MustCompile(`^[a-z0-9_]+\.[a-z0-9_]+$`)
	areaIDRegex     = regexp.MustCompile(`^[a-z0-9_-]{1,64}$`)
	serviceRegex    = regexp.MustCompile(`^[a-z0-9_]{1,64}$`)
	alarmCodeRegex        = regexp.MustCompile(`^[a-zA-Z0-9]{1,16}$`)
	safeIngressPath       = regexp.MustCompile(`^/(?:[a-zA-Z0-9._\-/])*$`)
	auraAutomationIDRegex = regexp.MustCompile(`^aura_[a-z0-9_]{4,48}$`)
	triggerTimeRegex      = regexp.MustCompile(`^([01][0-9]|2[0-3]):[0-5][0-9]$`)
	suggestionKeyRegex    = regexp.MustCompile(`^[a-z0-9_.|:-]{1,160}$`)
	guestPINRegex         = regexp.MustCompile(`^[0-9]{4,8}$`)
)

var validWeekdays = map[string]struct{}{
	"mon": {}, "tue": {}, "wed": {}, "thu": {}, "fri": {}, "sat": {}, "sun": {},
}

var automationTargetDomains = map[string]struct{}{
	"light": {}, "switch": {}, "input_boolean": {}, "fan": {},
	"cover": {}, "climate": {}, "media_player": {}, "lock": {}, "vacuum": {},
}

// AllowedServices restricts service calls strictly to legitimate user control domains.
var AllowedServices = map[string]map[string]struct{}{
	"light": {
		"turn_on":  {},
		"turn_off": {},
		"toggle":   {},
	},
	"switch": {
		"turn_on":  {},
		"turn_off": {},
		"toggle":   {},
	},
	"climate": {
		"set_temperature": {},
		"set_hvac_mode":   {},
		"set_preset_mode": {},
		"turn_on":         {},
		"turn_off":        {},
	},
	"cover": {
		"open_cover":         {},
		"close_cover":        {},
		"stop_cover":         {},
		"set_cover_position": {},
		"toggle":             {},
	},
	"media_player": {
		"media_play":           {},
		"media_pause":          {},
		"media_play_pause":     {},
		"media_next_track":     {},
		"media_previous_track": {},
		"volume_set":           {},
		"volume_mute":          {},
		"turn_on":              {},
		"turn_off":             {},
	},
	"fan": {
		"turn_on":        {},
		"turn_off":       {},
		"toggle":         {},
		"set_percentage": {},
	},
	"lock": {
		"lock":   {},
		"unlock": {},
	},
	"vacuum": {
		"start":          {},
		"pause":          {},
		"stop":           {},
		"return_to_base": {},
		"locate":         {},
	},
	"lawn_mower": {
		"start_mowing": {},
		"pause":        {},
		"dock":         {},
	},
	"alarm_control_panel": {
		"alarm_arm_home":          {},
		"alarm_arm_away":          {},
		"alarm_arm_night":         {},
		"alarm_arm_vacation":      {},
		"alarm_arm_custom_bypass": {},
		"alarm_disarm":            {},
	},
	"button": {
		"press": {},
	},
	"input_boolean": {
		"turn_on":  {},
		"turn_off": {},
		"toggle":   {},
	},
	"input_select": {
		"select_option": {},
	},
	"select": {
		"select_option": {},
	},
	"number": {
		"set_value": {},
	},
	"humidifier": {
		"turn_on":      {},
		"turn_off":     {},
		"set_humidity": {},
	},
	"water_heater": {
		"turn_on":         {},
		"turn_off":        {},
		"set_temperature": {},
	},
	"valve": {
		"open_valve":         {},
		"close_valve":        {},
		"stop_valve":         {},
		"set_valve_position": {},
	},
	"siren": {
		"turn_on":  {},
		"turn_off": {},
	},
	"remote": {
		"turn_on":  {},
		"turn_off": {},
		"toggle":   {},
	},
	"scene": {
		"turn_on": {},
	},
	"script": {
		"turn_on": {},
		"toggle":  {},
	},
}

// AllowedServiceDataKeys limits forwarded payload keys per call to reduce attack surface.
// Note: "code" is validated strictly and must NEVER be written to logs.
var AllowedServiceDataKeys = map[string]struct{}{
	"entity_id":         {},
	"brightness":        {},
	"brightness_pct":    {},
	"rgb_color":         {},
	"color_temp":        {},
	"color_temp_kelvin": {},
	"temperature":       {},
	"hvac_mode":         {},
	"preset_mode":       {},
	"position":          {},
	"volume_level":      {},
	"is_volume_muted":   {},
	"percentage":        {},
	"transition":        {},
	"code":              {},
	"option":            {},
	"value":             {},
	"humidity":          {},
}

// SupportedDiscoveryDomains lists domains eligible for automatic discovery.
var SupportedDiscoveryDomains = map[string]struct{}{
	"light":               {},
	"switch":              {},
	"climate":             {},
	"cover":               {},
	"media_player":        {},
	"sensor":              {},
	"binary_sensor":       {},
	"lock":                {},
	"vacuum":              {},
	"fan":                 {},
	"scene":               {},
	"script":              {},
	"weather":             {},
	"alarm_control_panel": {},
	"person":              {},
	"camera":              {},
	"calendar":            {},
	"button":              {},
	"input_boolean":       {},
	"input_select":        {},
	"select":              {},
	"number":              {},
	"humidifier":          {},
	"water_heater":        {},
	"lawn_mower":          {},
	"valve":               {},
	"siren":               {},
	"remote":              {},
}

// ValidateEntityID checks format and length constraints.
func ValidateEntityID(entityID string) error {
	if len(entityID) == 0 || len(entityID) > 128 {
		return errors.New("invalid entity_id length")
	}
	if !entityIDRegex.MatchString(entityID) {
		return errors.New("invalid entity_id format")
	}
	return nil
}

// ValidateCameraEntityID ensures snapshot proxy requests only ever target camera entities.
func ValidateCameraEntityID(entityID string) error {
	if err := ValidateEntityID(entityID); err != nil {
		return err
	}
	if !strings.HasPrefix(entityID, "camera.") {
		return errors.New("entity_id must belong to camera domain")
	}
	return nil
}

// ValidateAreaID checks area identifier format.
func ValidateAreaID(areaID string) error {
	if areaID == "" {
		return nil
	}
	if !areaIDRegex.MatchString(areaID) {
		return errors.New("invalid area_id format")
	}
	return nil
}

// ValidateSafeIngressPath returns a clean relative path or empty string if unsafe.
func ValidateSafeIngressPath(p string) string {
	trimmed := strings.TrimSpace(p)
	if trimmed == "" || strings.HasPrefix(trimmed, "//") || strings.Contains(trimmed, ":") {
		return ""
	}
	if !safeIngressPath.MatchString(trimmed) {
		return ""
	}
	return trimmed
}

// ValidateServiceCall verifies domain, service allowlist, and matching entity_id domain.
func ValidateServiceCall(domain, service, entityID string) error {
	domain = strings.TrimSpace(domain)
	service = strings.TrimSpace(service)

	if !serviceRegex.MatchString(domain) || !serviceRegex.MatchString(service) {
		return errors.New("invalid domain or service format")
	}

	services, ok := AllowedServices[domain]
	if !ok {
		return fmt.Errorf("domain %q is not allowed", domain)
	}
	if _, ok := services[service]; !ok {
		return fmt.Errorf("service %q is not allowed for domain %q", service, domain)
	}

	if err := ValidateEntityID(entityID); err != nil {
		return err
	}

	parts := strings.SplitN(entityID, ".", 2)
	if len(parts) != 2 || parts[0] != domain {
		return fmt.Errorf("entity_id domain does not match requested domain %q", domain)
	}
	return nil
}

// FilterServiceData drops unknown keys and validates sensitive fields (such as alarm codes)
// before forwarding to Home Assistant Core.
func FilterServiceData(raw map[string]any, entityID string) map[string]any {
	clean := make(map[string]any, len(raw)+1)
	for k, v := range raw {
		if _, ok := AllowedServiceDataKeys[k]; !ok {
			continue
		}
		if k == "code" {
			codeStr, ok := v.(string)
			if !ok {
				continue
			}
			codeStr = strings.TrimSpace(codeStr)
			if codeStr == "" || !alarmCodeRegex.MatchString(codeStr) {
				continue
			}
			clean[k] = codeStr
			continue
		}
		clean[k] = v
	}
	clean["entity_id"] = entityID
	return clean
}

// IsDiagnosticEntity detects technical/config entities that must be quarantined silently.
func IsDiagnosticEntity(entityID, deviceClass, entityCategory string) bool {
	cat := strings.ToLower(strings.TrimSpace(entityCategory))
	if cat == "diagnostic" || cat == "config" {
		return true
	}

	dc := strings.ToLower(strings.TrimSpace(deviceClass))
	switch dc {
	case "signal_strength", "update", "enum", "timestamp", "restart", "identify":
		return true
	}

	lowerID := strings.ToLower(entityID)
	diagnosticTokens := []string{
		"linkquality",
		"signal_strength",
		"_rssi",
		"rssi_",
		"_lqi",
		"update.",
		"_firmware",
		"_uptime",
		"_ip_address",
		"_mac_address",
		"_zigbee",
		"_diagnostic",
		"child_lock",
		"frost_protection",
		"scale_protection",
		"window_detection",
		"open_window",
		"loudness",
		"crossfade",
		"bridge_restart",
		"_restart",
		"_reboot",
		"_identify",
		"_identifier",
		"led_mode",
		"_indicator",
		"backlight",
		"power_on_behavior",
		"_calibrate",
		"_calibration",
		"do_not_disturb",
	}
	for _, tok := range diagnosticTokens {
		if strings.Contains(lowerID, tok) {
			return true
		}
	}
	return false
}

// IsValidTheme validates theme preference strings.
func IsValidTheme(theme string) bool {
	switch theme {
	case "light", "dark", "auto":
		return true
	default:
		return false
	}
}

// IsValidHouseMode validates the selected house scenario mode.
func IsValidHouseMode(mode string) bool {
	switch mode {
	case "home", "away", "night", "vacation":
		return true
	default:
		return false
	}
}

// IsValidGuestPIN validates an optional 4 to 8 digit numeric PIN for Guest Mode exit.
func IsValidGuestPIN(pin string) bool {
	return guestPINRegex.MatchString(pin)
}

// IsValidCustomType validates user-assigned card natures (custom_type).
func IsValidCustomType(t string) bool {
	switch t {
	case "", "light", "appliance", "garage", "climate", "fan", "media", "coffee", "charger", "outlet", "console", "router":
		return true
	default:
		return false
	}
}

// ValidateAuraAutomationID ensures automation IDs stay strictly scoped to Aura-managed entries.
func ValidateAuraAutomationID(id string) error {
	if !auraAutomationIDRegex.MatchString(id) {
		return errors.New("invalid automation id")
	}
	return nil
}

// ValidateSuggestionKey validates a dismissal key for learned routine suggestions.
func ValidateSuggestionKey(key string) error {
	if !suggestionKeyRegex.MatchString(key) {
		return errors.New("invalid suggestion key")
	}
	return nil
}

// ValidateAuraAutomationInput strictly checks alias, entity, action, time, and weekdays
// before saving or syncing a native Home Assistant automation.
func ValidateAuraAutomationInput(alias, entityID, actionType, triggerTime string, weekdays []string) error {
	trimmedAlias := strings.TrimSpace(alias)
	if len(trimmedAlias) < 2 || len(trimmedAlias) > 80 {
		return errors.New("alias must be between 2 and 80 characters")
	}
	if err := ValidateEntityID(entityID); err != nil {
		return err
	}
	parts := strings.SplitN(entityID, ".", 2)
	if len(parts) != 2 {
		return errors.New("invalid entity_id format")
	}
	if _, ok := automationTargetDomains[parts[0]]; !ok {
		return fmt.Errorf("domain %q is not supported for automations", parts[0])
	}
	if actionType != "turn_on" && actionType != "turn_off" {
		return errors.New("invalid action_type")
	}
	if !triggerTimeRegex.MatchString(triggerTime) {
		return errors.New("invalid trigger_time format (expected HH:MM)")
	}
	if len(weekdays) == 0 || len(weekdays) > 7 {
		return errors.New("weekdays must contain between 1 and 7 days")
	}
	seen := make(map[string]struct{}, len(weekdays))
	for _, day := range weekdays {
		if _, ok := validWeekdays[day]; !ok {
			return fmt.Errorf("invalid weekday %q", day)
		}
		if _, dup := seen[day]; dup {
			return fmt.Errorf("duplicate weekday %q", day)
		}
		seen[day] = struct{}{}
	}
	return nil
}

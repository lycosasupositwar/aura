package ha

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"sort"
	"strings"
	"time"

	"aura-dashboard/internal/security"
)

const (
	supervisorAddonsURL   = "http://supervisor/addons"
	supervisorSelfInfoURL = "http://supervisor/addons/self/info"
)

// DetectedModule describes a community add-on or integration detected automatically.
type DetectedModule struct {
	ID              string `json:"id"`
	Name            string `json:"name"`
	Category        string `json:"category"` // security | protocols | network | media | energy | automation | system | home
	Source          string `json:"source"`   // addon | integration | both
	Status          string `json:"status"`   // started | stopped | active
	EntityCount     int    `json:"entity_count"`
	Summary         string `json:"summary,omitempty"`
	UpdateAvailable bool   `json:"update_available,omitempty"`
	IngressPath     string `json:"ingress_path,omitempty"`
}

// EcosystemCapabilities drives conditional adaptive widgets on the frontend.
type EcosystemCapabilities struct {
	HasAlarm             bool `json:"has_alarm"`
	HasCameras           bool `json:"has_cameras"`
	HasEnergy            bool `json:"has_energy"`
	HasSolar             bool `json:"has_solar"`
	HasEV                bool `json:"has_ev"`
	HasPresence          bool `json:"has_presence"`
	HasCalendar          bool `json:"has_calendar"`
	HasNetworkProtection bool `json:"has_network_protection"`
	HasMedia             bool `json:"has_media"`
	HasZigbee            bool `json:"has_zigbee"`
	HasZWave             bool `json:"has_zwave"`
	HasESPHome           bool `json:"has_esphome"`
	HasMatter            bool `json:"has_matter"`
	Has3DPrinter         bool `json:"has_3d_printer"`
	HasVacuumOrMower     bool `json:"has_vacuum_or_mower"`
	HasGaming            bool `json:"has_gaming"`
	HasRouter            bool `json:"has_router"`
	HasHomeBattery       bool `json:"has_home_battery"`
	HasSmartAppliances   bool `json:"has_smart_appliances"`
}

// EcosystemProfile is returned in /api/bootstrap and pushed via ecosystem_updated.
type EcosystemProfile struct {
	DetectedModules []DetectedModule      `json:"detected_modules"`
	Capabilities    EcosystemCapabilities `json:"capabilities"`
}

type supervisorAddon struct {
	Name            string `json:"name"`
	Slug            string `json:"slug"`
	State           string `json:"state"` // started | stopped | error | unknown
	UpdateAvailable bool   `json:"update_available"`
	Ingress         bool   `json:"ingress"`
	IngressPanel    bool   `json:"ingress_panel"`
	IngressURL      string `json:"ingress_url"`
	Version         string `json:"version"`
}

type catalogEntry struct {
	ID            string
	Name          string
	Category      string
	SlugTokens    []string
	EntityTokens  []string
	Domains       []string
	DeviceClasses []string
	DefaultSum    string
}

// Community catalog covering 30+ widely used Home Assistant add-ons & integrations.
var communityCatalog = []catalogEntry{
	// Sécurité
	{ID: "alarmo", Name: "Alarmo", Category: "security", SlugTokens: []string{"alarmo"}, EntityTokens: []string{"alarmo"}, Domains: []string{"alarm_control_panel"}, DefaultSum: "Système d’alarme intelligent"},
	{ID: "frigate", Name: "Frigate NVR", Category: "security", SlugTokens: []string{"frigate"}, EntityTokens: []string{"frigate"}, DefaultSum: "Détection vidéo locale"},
	{ID: "scrypted", Name: "Scrypted", Category: "security", SlugTokens: []string{"scrypted"}, EntityTokens: []string{"scrypted"}, DefaultSum: "Passerelle caméras"},
	{ID: "motioneye", Name: "MotionEye", Category: "security", SlugTokens: []string{"motioneye"}, EntityTokens: []string{"motioneye"}, DefaultSum: "Surveillance vidéo"},
	{ID: "cameras", Name: "Caméras", Category: "security", Domains: []string{"camera"}, DefaultSum: "Flux vidéo en direct"},

	// Protocoles domotiques
	{ID: "zigbee2mqtt", Name: "Zigbee2MQTT", Category: "protocols", SlugTokens: []string{"zigbee2mqtt", "z2m"}, EntityTokens: []string{"zigbee2mqtt", "bridge_state"}, DefaultSum: "Réseau maillé Zigbee"},
	{ID: "zwave_js", Name: "Z-Wave JS", Category: "protocols", SlugTokens: []string{"zwave_js", "zwavejs", "zwave"}, EntityTokens: []string{"zwave"}, DefaultSum: "Réseau maillé Z-Wave"},
	{ID: "esphome", Name: "ESPHome", Category: "protocols", SlugTokens: []string{"esphome"}, EntityTokens: []string{"esphome"}, DefaultSum: "Appareils DIY ESP"},
	{ID: "matter", Name: "Matter Server", Category: "protocols", SlugTokens: []string{"matter"}, EntityTokens: []string{"matter"}, DefaultSum: "Standard Matter"},
	{ID: "openthread", Name: "OpenThread", Category: "protocols", SlugTokens: []string{"openthread", "otbr"}, EntityTokens: []string{"thread"}, DefaultSum: "Routeur de bordure Thread"},
	{ID: "mosquitto", Name: "Mosquitto MQTT", Category: "protocols", SlugTokens: []string{"mosquitto", "mqtt"}, EntityTokens: []string{"mqtt"}, DefaultSum: "Broker MQTT local"},
	{ID: "deconz", Name: "deCONZ", Category: "protocols", SlugTokens: []string{"deconz"}, EntityTokens: []string{"deconz"}, DefaultSum: "Passerelle ConBee"},

	// Réseau & VPN
	{ID: "adguard", Name: "AdGuard Home", Category: "network", SlugTokens: []string{"adguard"}, EntityTokens: []string{"adguard"}, DefaultSum: "Filtrage DNS & pubs"},
	{ID: "pihole", Name: "Pi-hole", Category: "network", SlugTokens: []string{"pihole", "pi_hole"}, EntityTokens: []string{"pi_hole", "pihole"}, DefaultSum: "Bouclier DNS réseau"},
	{ID: "tailscale", Name: "Tailscale", Category: "network", SlugTokens: []string{"tailscale"}, EntityTokens: []string{"tailscale"}, DefaultSum: "Accès distant VPN mesh"},
	{ID: "wireguard", Name: "WireGuard", Category: "network", SlugTokens: []string{"wireguard"}, EntityTokens: []string{"wireguard"}, DefaultSum: "Tunnel VPN privé"},
	{ID: "cloudflared", Name: "Cloudflared", Category: "network", SlugTokens: []string{"cloudflared"}, EntityTokens: []string{"cloudflare"}, DefaultSum: "Tunnel sécurisé HTTPS"},
	{ID: "nginx_proxy", Name: "Nginx Proxy Manager", Category: "network", SlugTokens: []string{"nginxproxymanager", "nginx_proxy", "npm"}, DefaultSum: "Reverse proxy SSL"},
	{ID: "unifi", Name: "UniFi", Category: "network", SlugTokens: []string{"unifi"}, EntityTokens: []string{"unifi"}, DefaultSum: "Infrastructure réseau"},
	{ID: "freebox", Name: "Freebox", Category: "network", SlugTokens: []string{"freebox"}, EntityTokens: []string{"freebox"}, DefaultSum: "Box Internet Free"},
	{ID: "livebox", Name: "Orange / Sosh Livebox", Category: "network", SlugTokens: []string{"livebox", "orange", "sosh"}, EntityTokens: []string{"livebox", "sosh"}, DefaultSum: "Box Internet Orange / Sosh"},
	{ID: "bbox", Name: "Bouygues Bbox", Category: "network", SlugTokens: []string{"bbox", "bouygues"}, EntityTokens: []string{"bbox", "bouygues"}, DefaultSum: "Box Internet Bouygues"},
	{ID: "sfr_box", Name: "SFR Box", Category: "network", SlugTokens: []string{"sfr"}, EntityTokens: []string{"sfr_box", "sfrbox"}, DefaultSum: "Box Internet SFR"},
	{ID: "starlink", Name: "Starlink", Category: "network", SlugTokens: []string{"starlink"}, EntityTokens: []string{"starlink"}, DefaultSum: "Internet satellite Starlink"},
	{ID: "router", Name: "Routeur / Box", Category: "network", SlugTokens: []string{"openwrt", "fritz", "opnsense", "pfsense"}, EntityTokens: []string{"fritzbox", "asuswrt", "openwrt", "pfsense", "opnsense", "tplink_deco", "eero"}, DefaultSum: "Routeur & accès Internet"},

	// Média
	{ID: "music_assistant", Name: "Music Assistant", Category: "media", SlugTokens: []string{"music_assistant", "mass"}, EntityTokens: []string{"mass_", "music_assistant"}, DefaultSum: "Audio multi-pièces"},
	{ID: "plex", Name: "Plex", Category: "media", SlugTokens: []string{"plex"}, EntityTokens: []string{"plex"}, DefaultSum: "Serveur multimédia"},
	{ID: "jellyfin", Name: "Jellyfin", Category: "media", SlugTokens: []string{"jellyfin"}, EntityTokens: []string{"jellyfin"}, DefaultSum: "Serveur vidéo local"},
	{ID: "spotify", Name: "Spotify", Category: "media", EntityTokens: []string{"spotify"}, DefaultSum: "Streaming musical"},
	{ID: "sonos", Name: "Sonos", Category: "media", EntityTokens: []string{"sonos"}, DefaultSum: "Enceintes multi-pièces"},

	// Gaming & Consoles
	{ID: "xbox", Name: "Xbox", Category: "gaming", SlugTokens: []string{"xbox"}, EntityTokens: []string{"xbox", "xbl", "series_x", "series_s"}, DefaultSum: "Console Xbox & Xbox Live"},
	{ID: "playstation", Name: "PlayStation / PSN", Category: "gaming", SlugTokens: []string{"ps5", "ps4", "playstation", "psn"}, EntityTokens: []string{"playstation", "psn", "ps5", "ps4"}, DefaultSum: "Console PlayStation & PSN"},
	{ID: "nintendo", Name: "Nintendo Switch", Category: "gaming", EntityTokens: []string{"nintendo", "switch_oled", "switch_console"}, DefaultSum: "Console Nintendo"},
	{ID: "steam", Name: "Steam", Category: "gaming", EntityTokens: []string{"steam", "steam_deck"}, DefaultSum: "PC Gaming & Steam Deck"},

	// Énergie & Mobilité
	{ID: "linky", Name: "Linky / Enedis", Category: "energy", SlugTokens: []string{"linky", "enedis", "zlinky", "lixee"}, EntityTokens: []string{"linky", "enedis", "zlinky", "lixee", "papp", "sinsts", "tempo", "ptec"}, DefaultSum: "Compteur Linky & tarif Tempo/HC-HP"},
	{ID: "energy", Name: "Énergie & Puissance", Category: "energy", EntityTokens: []string{"tic_", "puissance", "consommation", "grid_power"}, DeviceClasses: []string{"power", "energy"}, DefaultSum: "Suivi énergétique temps réel"},
	{ID: "solar", Name: "Solaire / PV", Category: "energy", EntityTokens: []string{"solar", "solaire", "photovolt", "enphase", "solaredge", "fronius", "hoymiles", "opendtu", "huawei_solar", "sma", "apsystems", "pv_"}, DefaultSum: "Production photovoltaïque"},
	{ID: "home_battery", Name: "Batterie Solaire", Category: "energy", EntityTokens: []string{"powerwall", "victron", "luna2000", "zendure", "ecoflow", "marstek", "solix", "iq_battery", "home_battery", "batterie_solaire", "batterie_maison", "battery_power"}, DefaultSum: "Stockage batterie maison"},
	{ID: "ev_charger", Name: "Borne VE", Category: "energy", EntityTokens: []string{"wallbox", "ev_charger", "borne", "tesla", "zappi", "ocpp", "evcc"}, DefaultSum: "Recharge véhicule électrique"},

	// Automatisation & Système
	{ID: "node_red", Name: "Node-RED", Category: "automation", SlugTokens: []string{"nodered", "node_red"}, DefaultSum: "Flux visuels d’automatisation"},
	{ID: "appdaemon", Name: "AppDaemon", Category: "automation", SlugTokens: []string{"appdaemon"}, DefaultSum: "Automatisations Python"},
	{ID: "vscode", Name: "Studio Code Server", Category: "system", SlugTokens: []string{"vscode", "code_server"}, DefaultSum: "Éditeur de configuration"},
	{ID: "mariadb", Name: "MariaDB", Category: "system", SlugTokens: []string{"mariadb"}, DefaultSum: "Base de données recorder"},
	{ID: "influxdb", Name: "InfluxDB", Category: "system", SlugTokens: []string{"influxdb"}, DefaultSum: "Séries temporelles"},
	{ID: "grafana", Name: "Grafana", Category: "system", SlugTokens: []string{"grafana"}, DefaultSum: "Tableaux analytiques"},
	{ID: "backups", Name: "Sauvegardes", Category: "system", SlugTokens: []string{"samba_backup", "google_drive_backup", "hassio_google_drive_backup"}, EntityTokens: []string{"backup"}, DefaultSum: "Sauvegardes automatisées"},

	// Maison
	{ID: "presence", Name: "Présence", Category: "home", Domains: []string{"person"}, DefaultSum: "Membres à la maison"},
	{ID: "calendar", Name: "Calendrier", Category: "home", Domains: []string{"calendar"}, DefaultSum: "Agenda familial"},
	{ID: "robot_home", Name: "Aspirateurs & Tondeuses", Category: "home", Domains: []string{"vacuum", "lawn_mower"}, DefaultSum: "Entretien automatisé"},
	{ID: "connectlife", Name: "ConnectLife", Category: "home", SlugTokens: []string{"connectlife"}, EntityTokens: []string{"connectlife", "hisense", "gorenje", "asko"}, DefaultSum: "Électroménager Hisense / Gorenje / Asko"},
	{ID: "smart_appliances", Name: "Électroménager connecté", Category: "home", SlugTokens: []string{"home_connect", "smartthings", "miele", "thinq"}, EntityTokens: []string{"home_connect", "homeconnect", "thinq", "smartthings", "miele", "whirlpool", "hon_", "lave_linge", "lave_vaisselle", "seche_linge", "washing_machine", "dishwasher", "tumble_dryer", "dryer", "fridge", "refrigerator", "oven"}, DefaultSum: "Lave-linge, four, frigo & lave-vaisselle"},
	{ID: "printer_3d", Name: "Impression 3D", Category: "home", EntityTokens: []string{"bambu", "octoprint", "moonraker", "klipper", "prusa"}, DefaultSum: "Suivi imprimante 3D"},
}

// RefreshSupervisorAddons fetches installed add-ons from Supervisor API using SUPERVISOR_TOKEN server-side.
func (c *Client) RefreshSupervisorAddons(ctx context.Context) {
	if c.demoMode {
		return
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, supervisorAddonsURL, nil)
	if err != nil {
		return
	}
	req.Header.Set("Authorization", "Bearer "+c.token)

	resp, err := c.http.Do(req)
	if err != nil {
		c.logger.Debug("supervisor addons query failed", "err", err)
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 2048))
		c.logger.Debug("supervisor addons non-2xx", "status", resp.StatusCode)
		return
	}

	var parsed struct {
		Data struct {
			Addons []supervisorAddon `json:"addons"`
		} `json:"data"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 2*1024*1024)).Decode(&parsed); err != nil {
		c.logger.Debug("supervisor addons decode failed", "err", err)
		return
	}

	c.mu.Lock()
	c.addons = parsed.Data.Addons
	c.mu.Unlock()

	c.Broadcast(WSOutMessage{
		Type:    "ecosystem_updated",
		Payload: c.BuildEcosystemProfile(),
	})
}

// BuildEcosystemProfile combines Supervisor add-ons and live entities into an adaptive profile.
func (c *Client) BuildEcosystemProfile() EcosystemProfile {
	c.mu.RLock()
	addons := make([]supervisorAddon, len(c.addons))
	copy(addons, c.addons)
	entities := make([]HAEntity, 0, len(c.entities))
	for _, e := range c.entities {
		entities = append(entities, e)
	}
	c.mu.RUnlock()

	modules := make([]DetectedModule, 0)
	matchedAddons := make(map[string]bool)

	for _, entry := range communityCatalog {
		var matchedAddon *supervisorAddon
		for i := range addons {
			a := &addons[i]
			slugLower := strings.ToLower(a.Slug)
			nameLower := strings.ToLower(a.Name)
			for _, tok := range entry.SlugTokens {
				if strings.Contains(slugLower, tok) || strings.Contains(nameLower, tok) {
					matchedAddon = a
					matchedAddons[a.Slug] = true
					break
				}
			}
			if matchedAddon != nil {
				break
			}
		}

		entityCount := countMatchingEntities(entities, entry)
		if matchedAddon == nil && entityCount == 0 {
			continue
		}

		source := "integration"
		status := "active"
		updateAvail := false
		ingressPath := ""

		if matchedAddon != nil && entityCount > 0 {
			source = "both"
		} else if matchedAddon != nil {
			source = "addon"
		}

		if matchedAddon != nil {
			if matchedAddon.State == "started" {
				status = "started"
			} else {
				status = "stopped"
			}
			updateAvail = matchedAddon.UpdateAvailable
			if matchedAddon.Ingress && matchedAddon.IngressURL != "" {
				ingressPath = security.ValidateSafeIngressPath(matchedAddon.IngressURL)
			}
		}

		summary := entry.DefaultSum
		if entityCount > 0 {
			summary = fmt.Sprintf("%s · %d entité%s", entry.DefaultSum, entityCount, pluralS(entityCount))
		}

		modules = append(modules, DetectedModule{
			ID:              entry.ID,
			Name:            entry.Name,
			Category:        entry.Category,
			Source:          source,
			Status:          status,
			EntityCount:     entityCount,
			Summary:         summary,
			UpdateAvailable: updateAvail,
			IngressPath:     ingressPath,
		})
	}

	// Include any other installed Supervisor add-on not explicitly listed in catalog
	for _, a := range addons {
		if matchedAddons[a.Slug] || a.Slug == "aura_dashboard" || strings.Contains(strings.ToLower(a.Slug), "aura") {
			continue
		}
		ingressPath := ""
		if a.Ingress && a.IngressURL != "" {
			ingressPath = security.ValidateSafeIngressPath(a.IngressURL)
		}
		status := "stopped"
		if a.State == "started" {
			status = "started"
		}
		modules = append(modules, DetectedModule{
			ID:              "addon_" + sanitizeSlugID(a.Slug),
			Name:            a.Name,
			Category:        "system",
			Source:          "addon",
			Status:          status,
			Summary:         "Add-on installé",
			UpdateAvailable: a.UpdateAvailable,
			IngressPath:     ingressPath,
		})
	}

	// Deterministic order for visual stability.
	sort.Slice(modules, func(i, j int) bool {
		if modules[i].Category != modules[j].Category {
			return modules[i].Category < modules[j].Category
		}
		return modules[i].Name < modules[j].Name
	})

	caps := EcosystemCapabilities{}
	for _, m := range modules {
		switch m.ID {
		case "alarmo":
			caps.HasAlarm = true
		case "cameras", "frigate", "scrypted", "motioneye":
			if m.EntityCount > 0 || m.ID == "frigate" {
				caps.HasCameras = true
			}
		case "energy", "linky":
			caps.HasEnergy = true
		case "solar":
			caps.HasSolar = true
			caps.HasEnergy = true
		case "home_battery":
			caps.HasHomeBattery = true
			caps.HasEnergy = true
		case "ev_charger":
			caps.HasEV = true
		case "presence":
			caps.HasPresence = true
		case "calendar":
			caps.HasCalendar = true
		case "adguard", "pihole":
			caps.HasNetworkProtection = true
		case "music_assistant", "plex", "jellyfin", "spotify", "sonos":
			caps.HasMedia = true
		case "zigbee2mqtt", "deconz":
			caps.HasZigbee = true
		case "zwave_js":
			caps.HasZWave = true
		case "esphome":
			caps.HasESPHome = true
		case "matter", "openthread":
			caps.HasMatter = true
		case "printer_3d":
			caps.Has3DPrinter = true
		case "robot_home":
			caps.HasVacuumOrMower = true
		case "connectlife", "smart_appliances":
			caps.HasSmartAppliances = true
		case "xbox", "playstation", "nintendo", "steam":
			caps.HasGaming = true
		case "unifi", "freebox", "livebox", "bbox", "sfr_box", "starlink", "router":
			caps.HasRouter = true
		}
	}

	// Direct domain checks guarantee capabilities even without catalog tokens.
	for _, e := range entities {
		switch e.Domain {
		case "alarm_control_panel":
			caps.HasAlarm = true
		case "camera":
			caps.HasCameras = true
		case "person":
			caps.HasPresence = true
		case "calendar":
			caps.HasCalendar = true
		case "media_player":
			caps.HasMedia = true
		case "vacuum", "lawn_mower":
			caps.HasVacuumOrMower = true
		}
		if e.DeviceClass == "power" || e.DeviceClass == "energy" {
			caps.HasEnergy = true
		}
	}

	return EcosystemProfile{
		DetectedModules: modules,
		Capabilities:    caps,
	}
}

func countMatchingEntities(entities []HAEntity, entry catalogEntry) int {
	count := 0
	for _, e := range entities {
		matched := false
		for _, d := range entry.Domains {
			if e.Domain == d {
				matched = true
				break
			}
		}
		if !matched {
			for _, dc := range entry.DeviceClasses {
				if e.DeviceClass == dc {
					matched = true
					break
				}
			}
		}
		if !matched {
			idLower := strings.ToLower(e.EntityID)
			nameLower := strings.ToLower(e.FriendlyName)
			for _, tok := range entry.EntityTokens {
				if strings.Contains(idLower, tok) || strings.Contains(nameLower, tok) {
					matched = true
					break
				}
			}
		}
		if matched {
			count++
		}
	}
	return count
}

func sanitizeSlugID(slug string) string {
	var b strings.Builder
	for _, r := range strings.ToLower(slug) {
		if (r >= 'a' && r <= 'z') || (r >= '0' && r <= '9') || r == '_' || r == '-' {
			b.WriteRune(r)
		} else {
			b.WriteByte('_')
		}
	}
	return b.String()
}

func pluralS(n int) string {
	if n > 1 {
		return "s"
	}
	return ""
}

// FetchSelfInfo retrieves the exact Supervisor slug (e.g. "a1b2c3d4_aura_dashboard")
// so the frontend can offer the stable direct Ingress panel path for HA Companion.
func (c *Client) FetchSelfInfo(ctx context.Context) {
	if c.demoMode {
		return
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, supervisorSelfInfoURL, nil)
	if err != nil {
		return
	}
	req.Header.Set("Authorization", "Bearer "+c.token)

	resp, err := c.http.Do(req)
	if err != nil {
		c.logger.Debug("supervisor self info query failed", "err", err)
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		_, _ = io.Copy(io.Discard, io.LimitReader(resp.Body, 2048))
		return
	}

	var parsed struct {
		Data struct {
			Slug string `json:"slug"`
		} `json:"data"`
	}
	if err := json.NewDecoder(io.LimitReader(resp.Body, 256*1024)).Decode(&parsed); err != nil {
		return
	}

	slug := strings.TrimSpace(parsed.Data.Slug)
	if slug == "" {
		return
	}
	if safe := security.ValidateSafeIngressPath("/" + slug); safe != "" {
		c.mu.Lock()
		c.panelPath = safe
		c.mu.Unlock()
		c.logger.Info("resolved ingress panel path", "panel_path", safe)
	}
}

// StartAddonDiscoveryPoller polls Supervisor add-ons at startup and periodically.
func (c *Client) StartAddonDiscoveryPoller(ctx context.Context) {
	if c.demoMode {
		return
	}
	c.FetchSelfInfo(ctx)
	c.RefreshSupervisorAddons(ctx)
	ticker := time.NewTicker(5 * time.Minute)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			c.RefreshSupervisorAddons(ctx)
		}
	}
}

package storage

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"strings"
	"time"

	_ "modernc.org/sqlite"
)

// Store wraps a pure-Go SQLite database using 100% parameterized queries.
type Store struct {
	db *sql.DB
}

type EntityPreference struct {
	EntityID   string `json:"entity_id"`
	Pinned     bool   `json:"pinned"`
	Hidden     bool   `json:"hidden"`
	SortOrder  int    `json:"sort_order"`
	CustomType string `json:"custom_type,omitempty"`
	UpdatedAt  string `json:"updated_at"`
}

type ContextualScore struct {
	EntityID string  `json:"entity_id"`
	Score    float64 `json:"score"`
	Uses     int     `json:"uses"`
}

type LearningStatus struct {
	FirstEventAt       string `json:"first_event_at"`
	DaysElapsed        int    `json:"days_elapsed"`
	TargetDays         int    `json:"target_days"`
	ActiveDays         int    `json:"active_days"`
	TotalEvents        int    `json:"total_events"`
	ProgressPct        int    `json:"progress_pct"`
	Phase              string `json:"phase"` // "discovery" | "adapting" | "stabilized"
	EquilibriumReached bool   `json:"equilibrium_reached"`
}

type AuraAutomation struct {
	ID          string   `json:"id"`
	Alias       string   `json:"alias"`
	EntityID    string   `json:"entity_id"`
	ActionType  string   `json:"action_type"` // "turn_on" | "turn_off"
	TriggerTime string   `json:"trigger_time"` // "HH:MM"
	Weekdays    []string `json:"weekdays"`
	OnlyIfHome  bool     `json:"only_if_home"`
	Enabled     bool     `json:"enabled"`
	SourceKey   string   `json:"source_key,omitempty"`
	SyncedToHA  bool     `json:"synced_to_ha"`
	CreatedAt   string   `json:"created_at"`
	UpdatedAt   string   `json:"updated_at"`
}

type AutomationSuggestion struct {
	SuggestionKey string   `json:"suggestion_key"`
	EntityID      string   `json:"entity_id"`
	ActionType    string   `json:"action_type"` // "turn_on" | "turn_off"
	TriggerTime   string   `json:"trigger_time"`
	Weekdays      []string `json:"weekdays"`
	Occurrences   int      `json:"occurrences"`
	Confidence    int      `json:"confidence"`
}

type InboxItem struct {
	EntityID       string `json:"entity_id"`
	FriendlyName   string `json:"friendly_name"`
	Domain         string `json:"domain"`
	DeviceClass    string `json:"device_class"`
	AreaID         string `json:"area_id"`
	EntityCategory string `json:"entity_category"`
	Status         string `json:"status"` // pending | accepted | dismissed | quarantined
	DetectedAt     string `json:"detected_at"`
}

// Open initializes the SQLite database at <dataDir>/aura.db and applies schema migrations.
func Open(dataDir string) (*Store, error) {
	if err := os.MkdirAll(dataDir, 0o700); err != nil {
		return nil, fmt.Errorf("create data dir: %w", err)
	}

	dbPath := filepath.Join(dataDir, "aura.db")
	db, err := sql.Open("sqlite", dbPath)
	if err != nil {
		return nil, fmt.Errorf("open sqlite: %w", err)
	}
	db.SetMaxOpenConns(1)
	db.SetMaxIdleConns(1)

	ctx := context.Background()
	pragmas := []string{
		`PRAGMA journal_mode=WAL;`,
		`PRAGMA busy_timeout=5000;`,
		`PRAGMA foreign_keys=ON;`,
	}
	for _, p := range pragmas {
		if _, err := db.ExecContext(ctx, p); err != nil {
			_ = db.Close()
			return nil, fmt.Errorf("sqlite pragma %q: %w", p, err)
		}
	}

	s := &Store{db: db}
	if err := s.migrate(ctx); err != nil {
		_ = db.Close()
		return nil, err
	}
	return s, nil
}

func (s *Store) Close() error {
	return s.db.Close()
}

func (s *Store) migrate(ctx context.Context) error {
	stmts := []string{
		`CREATE TABLE IF NOT EXISTS entity_preferences (
			entity_id  TEXT PRIMARY KEY,
			pinned     INTEGER NOT NULL DEFAULT 0,
			hidden     INTEGER NOT NULL DEFAULT 0,
			sort_order INTEGER NOT NULL DEFAULT 0,
			updated_at TEXT NOT NULL
		);`,
		`CREATE TABLE IF NOT EXISTS app_settings (
			key        TEXT PRIMARY KEY,
			value      TEXT NOT NULL,
			updated_at TEXT NOT NULL
		);`,
		`CREATE TABLE IF NOT EXISTS usage_events (
			id         INTEGER PRIMARY KEY AUTOINCREMENT,
			entity_id  TEXT NOT NULL,
			action     TEXT NOT NULL,
			hour_of_day INTEGER NOT NULL,
			day_of_week INTEGER NOT NULL,
			created_at TEXT NOT NULL
		);`,
		`CREATE INDEX IF NOT EXISTS idx_usage_entity_time ON usage_events(entity_id, hour_of_day, day_of_week);`,
		`CREATE TABLE IF NOT EXISTS inbox_entities (
			entity_id       TEXT PRIMARY KEY,
			friendly_name   TEXT NOT NULL,
			domain          TEXT NOT NULL,
			device_class    TEXT NOT NULL DEFAULT '',
			area_id         TEXT NOT NULL DEFAULT '',
			entity_category TEXT NOT NULL DEFAULT '',
			status          TEXT NOT NULL,
			detected_at     TEXT NOT NULL
		);`,
		`CREATE INDEX IF NOT EXISTS idx_inbox_status ON inbox_entities(status);`,
		`CREATE TABLE IF NOT EXISTS aura_automations (
			id           TEXT PRIMARY KEY,
			alias        TEXT NOT NULL,
			entity_id    TEXT NOT NULL,
			action_type  TEXT NOT NULL,
			trigger_time TEXT NOT NULL,
			weekdays     TEXT NOT NULL,
			only_if_home INTEGER NOT NULL DEFAULT 0,
			enabled      INTEGER NOT NULL DEFAULT 1,
			source_key   TEXT NOT NULL DEFAULT '',
			synced_to_ha INTEGER NOT NULL DEFAULT 0,
			created_at   TEXT NOT NULL,
			updated_at   TEXT NOT NULL
		);`,
		`CREATE TABLE IF NOT EXISTS dismissed_suggestions (
			suggestion_key TEXT PRIMARY KEY,
			dismissed_at   TEXT NOT NULL
		);`,
	}

	for _, stmt := range stmts {
		if _, err := s.db.ExecContext(ctx, stmt); err != nil {
			return fmt.Errorf("migrate sqlite: %w", err)
		}
	}

	// Non-destructive column migration for existing databases.
	if err := s.ensurePreferenceColumn(ctx, "custom_type", "TEXT NOT NULL DEFAULT ''"); err != nil {
		return err
	}
	return nil
}

func (s *Store) ensurePreferenceColumn(ctx context.Context, colName, colDef string) error {
	rows, err := s.db.QueryContext(ctx, `PRAGMA table_info(entity_preferences)`)
	if err != nil {
		return fmt.Errorf("inspect entity_preferences: %w", err)
	}
	defer rows.Close()

	found := false
	for rows.Next() {
		var cid int
		var name, ctype string
		var notnull, pk int
		var dflt sql.NullString
		if err := rows.Scan(&cid, &name, &ctype, &notnull, &dflt, &pk); err != nil {
			return err
		}
		if name == colName {
			found = true
		}
	}
	if err := rows.Err(); err != nil {
		return err
	}
	if found {
		return nil
	}
	// colName and colDef are strictly hardcoded constants in migrate().
	_, err = s.db.ExecContext(ctx, fmt.Sprintf("ALTER TABLE entity_preferences ADD COLUMN %s %s", colName, colDef))
	if err != nil {
		return fmt.Errorf("add column %s: %w", colName, err)
	}
	return nil
}

func (s *Store) GetPreferences(ctx context.Context) ([]EntityPreference, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT entity_id, pinned, hidden, sort_order, custom_type, updated_at
		 FROM entity_preferences
		 ORDER BY sort_order ASC, entity_id ASC`,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	prefs := make([]EntityPreference, 0)
	for rows.Next() {
		var p EntityPreference
		var pinned, hidden int
		if err := rows.Scan(&p.EntityID, &pinned, &hidden, &p.SortOrder, &p.CustomType, &p.UpdatedAt); err != nil {
			return nil, err
		}
		p.Pinned = pinned != 0
		p.Hidden = hidden != 0
		prefs = append(prefs, p)
	}
	return prefs, rows.Err()
}

func (s *Store) UpsertEntityPreference(ctx context.Context, entityID string, pinned, hidden bool, sortOrder int, customType string) error {
	now := time.Now().UTC().Format(time.RFC3339)
	pVal, hVal := 0, 0
	if pinned {
		pVal = 1
	}
	if hidden {
		hVal = 1
	}
	_, err := s.db.ExecContext(ctx,
		`INSERT INTO entity_preferences (entity_id, pinned, hidden, sort_order, custom_type, updated_at)
		 VALUES (?, ?, ?, ?, ?, ?)
		 ON CONFLICT(entity_id) DO UPDATE SET
			pinned = excluded.pinned,
			hidden = excluded.hidden,
			sort_order = excluded.sort_order,
			custom_type = excluded.custom_type,
			updated_at = excluded.updated_at`,
		entityID, pVal, hVal, sortOrder, customType, now,
	)
	return err
}

func (s *Store) GetSettings(ctx context.Context) (map[string]string, error) {
	rows, err := s.db.QueryContext(ctx, `SELECT key, value FROM app_settings`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	res := make(map[string]string)
	for rows.Next() {
		var k, v string
		if err := rows.Scan(&k, &v); err != nil {
			return nil, err
		}
		res[k] = v
	}
	return res, rows.Err()
}

func (s *Store) SetSetting(ctx context.Context, key, value string) error {
	now := time.Now().UTC().Format(time.RFC3339)
	_, err := s.db.ExecContext(ctx,
		`INSERT INTO app_settings (key, value, updated_at)
		 VALUES (?, ?, ?)
		 ON CONFLICT(key) DO UPDATE SET
			value = excluded.value,
			updated_at = excluded.updated_at`,
		key, value, now,
	)
	return err
}

func (s *Store) RecordUsage(ctx context.Context, entityID, action string, at time.Time) error {
	_, err := s.db.ExecContext(ctx,
		`INSERT INTO usage_events (entity_id, action, hour_of_day, day_of_week, created_at)
		 VALUES (?, ?, ?, ?, ?)`,
		entityID, action, at.Hour(), int(at.Weekday()), at.UTC().Format(time.RFC3339),
	)
	return err
}

// GetContextualScores computes contextual relevance around the current hour (±1h circular),
// day of week, and recency decay over a rolling 60-day window, excluding hidden entities.
func (s *Store) GetContextualScores(ctx context.Context, now time.Time, limit int) ([]ContextualScore, error) {
	if limit <= 0 || limit > 50 {
		limit = 12
	}

	curHour := now.Hour()
	prevHour := (curHour + 23) % 24
	nextHour := (curHour + 1) % 24
	dow := int(now.Weekday())
	nowUTC := now.UTC().Format(time.RFC3339)
	cutoff := now.AddDate(0, 0, -60).UTC().Format(time.RFC3339)

	rows, err := s.db.QueryContext(ctx,
		`SELECT
			u.entity_id,
			SUM(
				CASE
					WHEN u.hour_of_day = ? THEN 3.0
					WHEN u.hour_of_day = ? OR u.hour_of_day = ? THEN 1.8
					ELSE 0.35
				END
				* CASE WHEN u.day_of_week = ? THEN 1.4 ELSE 1.0 END
				* CASE
					WHEN (julianday(?) - julianday(u.created_at)) <= 3.0 THEN 1.6
					WHEN (julianday(?) - julianday(u.created_at)) <= 14.0 THEN 1.2
					WHEN (julianday(?) - julianday(u.created_at)) <= 30.0 THEN 1.0
					ELSE 0.6
				END
			) AS score,
			COUNT(*) AS uses
		 FROM usage_events u
		 LEFT JOIN entity_preferences p ON p.entity_id = u.entity_id
		 WHERE u.created_at >= ?
		   AND COALESCE(p.hidden, 0) = 0
		 GROUP BY u.entity_id
		 ORDER BY score DESC, uses DESC
		 LIMIT ?`,
		curHour, prevHour, nextHour, dow, nowUTC, nowUTC, nowUTC, cutoff, limit,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	scores := make([]ContextualScore, 0)
	for rows.Next() {
		var cs ContextualScore
		if err := rows.Scan(&cs.EntityID, &cs.Score, &cs.Uses); err != nil {
			return nil, err
		}
		scores = append(scores, cs)
	}
	return scores, rows.Err()
}

// GetLearningStatus calculates the 30-day progressive calibration state from usage_events.
func (s *Store) GetLearningStatus(ctx context.Context, now time.Time) (LearningStatus, error) {
	status := LearningStatus{
		TargetDays: 30,
		Phase:      "discovery",
	}

	var firstEventAt string
	var totalEvents, activeDays int
	err := s.db.QueryRowContext(ctx,
		`SELECT COALESCE(MIN(created_at), ''), COUNT(*), COUNT(DISTINCT substr(created_at, 1, 10))
		 FROM usage_events`,
	).Scan(&firstEventAt, &totalEvents, &activeDays)
	if err != nil {
		return status, err
	}

	status.FirstEventAt = firstEventAt
	status.TotalEvents = totalEvents
	status.ActiveDays = activeDays

	if totalEvents == 0 || firstEventAt == "" {
		return status, nil
	}

	daysElapsed := 1
	if firstTime, perr := time.Parse(time.RFC3339, firstEventAt); perr == nil {
		diff := int(now.UTC().Sub(firstTime.UTC()).Hours()/24) + 1
		if diff > 1 {
			daysElapsed = diff
		}
	}
	status.DaysElapsed = daysElapsed

	timeRatio := math.Min(1.0, float64(daysElapsed)/30.0)
	dataRatio := math.Min(1.0, float64(totalEvents)/120.0)
	progressPct := int(math.Round((timeRatio*0.7 + dataRatio*0.3) * 100))
	if progressPct < 0 {
		progressPct = 0
	} else if progressPct > 100 {
		progressPct = 100
	}

	status.EquilibriumReached = daysElapsed >= 30 && totalEvents >= 40
	if status.EquilibriumReached {
		status.ProgressPct = 100
		status.Phase = "stabilized"
	} else {
		status.ProgressPct = progressPct
		if daysElapsed <= 7 || totalEvents < 20 {
			status.Phase = "discovery"
		} else {
			status.Phase = "adapting"
		}
	}
	return status, nil
}

func (s *Store) ResetUsage(ctx context.Context) error {
	_, err := s.db.ExecContext(ctx, `DELETE FROM usage_events`)
	return err
}

func (s *Store) UpsertInboxEntity(ctx context.Context, item InboxItem) (isNew bool, err error) {
	var existingStatus string
	err = s.db.QueryRowContext(ctx,
		`SELECT status FROM inbox_entities WHERE entity_id = ?`,
		item.EntityID,
	).Scan(&existingStatus)

	if err == nil {
		// Already tracked; refresh metadata without overriding user decision.
		_, uerr := s.db.ExecContext(ctx,
			`UPDATE inbox_entities
			 SET friendly_name = ?, device_class = ?, area_id = ?, entity_category = ?
			 WHERE entity_id = ?`,
			item.FriendlyName, item.DeviceClass, item.AreaID, item.EntityCategory, item.EntityID,
		)
		return false, uerr
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return false, err
	}

	if item.DetectedAt == "" {
		item.DetectedAt = time.Now().UTC().Format(time.RFC3339)
	}
	_, err = s.db.ExecContext(ctx,
		`INSERT INTO inbox_entities
			(entity_id, friendly_name, domain, device_class, area_id, entity_category, status, detected_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		item.EntityID, item.FriendlyName, item.Domain, item.DeviceClass,
		item.AreaID, item.EntityCategory, item.Status, item.DetectedAt,
	)
	return err == nil, err
}

func (s *Store) GetPendingInbox(ctx context.Context) ([]InboxItem, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT entity_id, friendly_name, domain, device_class, area_id, entity_category, status, detected_at
		 FROM inbox_entities
		 WHERE status = ?
		 ORDER BY detected_at DESC`,
		"pending",
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	items := make([]InboxItem, 0)
	for rows.Next() {
		var it InboxItem
		if err := rows.Scan(
			&it.EntityID, &it.FriendlyName, &it.Domain, &it.DeviceClass,
			&it.AreaID, &it.EntityCategory, &it.Status, &it.DetectedAt,
		); err != nil {
			return nil, err
		}
		items = append(items, it)
	}
	return items, rows.Err()
}

func (s *Store) UpdateInboxStatus(ctx context.Context, entityID, status string) error {
	if status != "accepted" && status != "dismissed" && status != "pending" && status != "quarantined" {
		return errors.New("invalid inbox status")
	}
	_, err := s.db.ExecContext(ctx,
		`UPDATE inbox_entities SET status = ? WHERE entity_id = ?`,
		status, entityID,
	)
	return err
}

func (s *Store) GetQuarantinedCount(ctx context.Context) (int, error) {
	var count int
	err := s.db.QueryRowContext(ctx,
		`SELECT COUNT(*) FROM inbox_entities WHERE status = ?`,
		"quarantined",
	).Scan(&count)
	return count, err
}

func (s *Store) ListAuraAutomations(ctx context.Context) ([]AuraAutomation, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT id, alias, entity_id, action_type, trigger_time, weekdays,
		        only_if_home, enabled, source_key, synced_to_ha, created_at, updated_at
		 FROM aura_automations
		 ORDER BY trigger_time ASC, alias ASC`,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	list := make([]AuraAutomation, 0)
	for rows.Next() {
		var a AuraAutomation
		var weekdaysJSON string
		var onlyIfHome, enabled, synced int
		if err := rows.Scan(
			&a.ID, &a.Alias, &a.EntityID, &a.ActionType, &a.TriggerTime, &weekdaysJSON,
			&onlyIfHome, &enabled, &a.SourceKey, &synced, &a.CreatedAt, &a.UpdatedAt,
		); err != nil {
			return nil, err
		}
		a.OnlyIfHome = onlyIfHome != 0
		a.Enabled = enabled != 0
		a.SyncedToHA = synced != 0
		if err := json.Unmarshal([]byte(weekdaysJSON), &a.Weekdays); err != nil || len(a.Weekdays) == 0 {
			a.Weekdays = []string{"mon", "tue", "wed", "thu", "fri", "sat", "sun"}
		}
		list = append(list, a)
	}
	return list, rows.Err()
}

func (s *Store) UpsertAuraAutomation(ctx context.Context, auto AuraAutomation) error {
	now := time.Now().UTC().Format(time.RFC3339)
	if auto.CreatedAt == "" {
		auto.CreatedAt = now
	}
	auto.UpdatedAt = now

	wdBytes, err := json.Marshal(auto.Weekdays)
	if err != nil {
		return err
	}
	oVal, eVal, sVal := 0, 0, 0
	if auto.OnlyIfHome {
		oVal = 1
	}
	if auto.Enabled {
		eVal = 1
	}
	if auto.SyncedToHA {
		sVal = 1
	}

	_, err = s.db.ExecContext(ctx,
		`INSERT INTO aura_automations
			(id, alias, entity_id, action_type, trigger_time, weekdays, only_if_home, enabled, source_key, synced_to_ha, created_at, updated_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
		 ON CONFLICT(id) DO UPDATE SET
			alias = excluded.alias,
			entity_id = excluded.entity_id,
			action_type = excluded.action_type,
			trigger_time = excluded.trigger_time,
			weekdays = excluded.weekdays,
			only_if_home = excluded.only_if_home,
			enabled = excluded.enabled,
			source_key = CASE WHEN excluded.source_key != '' THEN excluded.source_key ELSE aura_automations.source_key END,
			synced_to_ha = excluded.synced_to_ha,
			updated_at = excluded.updated_at`,
		auto.ID, auto.Alias, auto.EntityID, auto.ActionType, auto.TriggerTime,
		string(wdBytes), oVal, eVal, auto.SourceKey, sVal, auto.CreatedAt, auto.UpdatedAt,
	)
	return err
}

func (s *Store) DeleteAuraAutomation(ctx context.Context, id string) error {
	_, err := s.db.ExecContext(ctx, `DELETE FROM aura_automations WHERE id = ?`, id)
	return err
}

func (s *Store) DismissSuggestion(ctx context.Context, key string) error {
	now := time.Now().UTC().Format(time.RFC3339)
	_, err := s.db.ExecContext(ctx,
		`INSERT INTO dismissed_suggestions (suggestion_key, dismissed_at)
		 VALUES (?, ?)
		 ON CONFLICT(suggestion_key) DO UPDATE SET dismissed_at = excluded.dismissed_at`,
		key, now,
	)
	return err
}

var sqlWeekdayToHA = map[string]string{
	"0": "sun",
	"1": "mon",
	"2": "tue",
	"3": "wed",
	"4": "thu",
	"5": "fri",
	"6": "sat",
}

var orderedHAWeekdays = []string{"mon", "tue", "wed", "thu", "fri", "sat", "sun"}

// GetAutomationSuggestions mines recurring entity/action/hour routines over the last 45 days.
func (s *Store) GetAutomationSuggestions(ctx context.Context, now time.Time, limit int) ([]AutomationSuggestion, error) {
	if limit <= 0 || limit > 20 {
		limit = 6
	}

	// IMPORTANT: db.SetMaxOpenConns(1) is used for SQLite — all auxiliary queries
	// MUST run and close completely before opening the main rows cursor to avoid deadlocks.
	dismissed := make(map[string]struct{})
	dRows, err := s.db.QueryContext(ctx, `SELECT suggestion_key FROM dismissed_suggestions`)
	if err == nil {
		for dRows.Next() {
			var k string
			if scanErr := dRows.Scan(&k); scanErr == nil {
				dismissed[k] = struct{}{}
			}
		}
		_ = dRows.Close()
	}

	existingSources := make(map[string]struct{})
	aRows, err := s.db.QueryContext(ctx, `SELECT source_key FROM aura_automations WHERE source_key != ''`)
	if err == nil {
		for aRows.Next() {
			var k string
			if scanErr := aRows.Scan(&k); scanErr == nil {
				existingSources[k] = struct{}{}
			}
		}
		_ = aRows.Close()
	}

	cutoff := now.AddDate(0, 0, -45).UTC().Format(time.RFC3339)

	rows, err := s.db.QueryContext(ctx,
		`SELECT
			u.entity_id,
			CASE
				WHEN u.action LIKE '%.turn_off' OR u.action LIKE '%.close_cover' OR u.action LIKE '%.lock' THEN 'turn_off'
				ELSE 'turn_on'
			END AS norm_action,
			u.hour_of_day,
			COUNT(*) AS occ,
			COALESCE(AVG(CAST(strftime('%M', u.created_at) AS INTEGER)), 0) AS avg_min,
			COALESCE(GROUP_CONCAT(DISTINCT u.day_of_week), '') AS dows
		 FROM usage_events u
		 LEFT JOIN entity_preferences p ON p.entity_id = u.entity_id
		 WHERE u.created_at >= ?
		   AND COALESCE(p.hidden, 0) = 0
		   AND (
				u.entity_id LIKE 'light.%' OR
				u.entity_id LIKE 'switch.%' OR
				u.entity_id LIKE 'input_boolean.%' OR
				u.entity_id LIKE 'fan.%' OR
				u.entity_id LIKE 'cover.%' OR
				u.entity_id LIKE 'climate.%' OR
				u.entity_id LIKE 'media_player.%' OR
				u.entity_id LIKE 'lock.%' OR
				u.entity_id LIKE 'vacuum.%'
		   )
		 GROUP BY u.entity_id, norm_action, u.hour_of_day
		 HAVING COUNT(*) >= 3 AND COUNT(DISTINCT substr(u.created_at, 1, 10)) >= 2
		 ORDER BY occ DESC
		 LIMIT ?`,
		cutoff, limit*2,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	suggestions := make([]AutomationSuggestion, 0)
	for rows.Next() {
		var entityID, actionType, dowsRaw string
		var hourOfDay, occ int
		var avgMin float64
		if err := rows.Scan(&entityID, &actionType, &hourOfDay, &occ, &avgMin, &dowsRaw); err != nil {
			return nil, err
		}

		key := fmt.Sprintf("%s|%s|%02d", entityID, actionType, hourOfDay)
		if _, skip := dismissed[key]; skip {
			continue
		}
		if _, skip := existingSources[key]; skip {
			continue
		}

		roundedMin := int(math.Round(avgMin/5.0)) * 5
		if roundedMin >= 60 {
			roundedMin = 55
		} else if roundedMin < 0 {
			roundedMin = 0
		}

		present := make(map[string]struct{})
		for _, tok := range strings.Split(dowsRaw, ",") {
			if haDay, ok := sqlWeekdayToHA[strings.TrimSpace(tok)]; ok {
				present[haDay] = struct{}{}
			}
		}
		weekdays := make([]string, 0, 7)
		if len(present) >= 5 {
			weekdays = append(weekdays, orderedHAWeekdays...)
		} else {
			for _, d := range orderedHAWeekdays {
				if _, ok := present[d]; ok {
					weekdays = append(weekdays, d)
				}
			}
		}
		if len(weekdays) == 0 {
			weekdays = append(weekdays, orderedHAWeekdays...)
		}

		confidence := 45 + occ*8
		if confidence > 99 {
			confidence = 99
		}

		suggestions = append(suggestions, AutomationSuggestion{
			SuggestionKey: key,
			EntityID:      entityID,
			ActionType:    actionType,
			TriggerTime:   fmt.Sprintf("%02d:%02d", hourOfDay, roundedMin),
			Weekdays:      weekdays,
			Occurrences:   occ,
			Confidence:    confidence,
		})
		if len(suggestions) >= limit {
			break
		}
	}
	return suggestions, rows.Err()
}

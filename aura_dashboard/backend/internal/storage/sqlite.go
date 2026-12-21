package storage

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"os"
	"path/filepath"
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

// GetContextualScores computes contextual relevance around the current hour (±1h circular)
// and day of week, weighting recent events higher and excluding hidden entities.
func (s *Store) GetContextualScores(ctx context.Context, now time.Time, limit int) ([]ContextualScore, error) {
	if limit <= 0 || limit > 50 {
		limit = 12
	}

	curHour := now.Hour()
	prevHour := (curHour + 23) % 24
	nextHour := (curHour + 1) % 24
	dow := int(now.Weekday())
	cutoff := now.AddDate(0, 0, -45).UTC().Format(time.RFC3339)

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
			) AS score,
			COUNT(*) AS uses
		 FROM usage_events u
		 LEFT JOIN entity_preferences p ON p.entity_id = u.entity_id
		 WHERE u.created_at >= ?
		   AND COALESCE(p.hidden, 0) = 0
		 GROUP BY u.entity_id
		 ORDER BY score DESC, uses DESC
		 LIMIT ?`,
		curHour, prevHour, nextHour, dow, cutoff, limit,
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

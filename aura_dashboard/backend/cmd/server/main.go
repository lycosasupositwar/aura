package main

import (
	"bytes"
	"context"
	"encoding/json"
	"io/fs"
	"log/slog"
	"mime"
	"net/http"
	"os"
	"os/signal"
	"path"
	"path/filepath"
	"strings"
	"syscall"
	"time"

	"aura-dashboard/internal/api"
	"aura-dashboard/internal/ha"
	"aura-dashboard/internal/security"
	"aura-dashboard/internal/storage"
	"aura-dashboard/web"
)

type addonOptions struct {
	DemoMode bool   `json:"demo_mode"`
	LogLevel string `json:"log_level"`
}

func main() {
	dataDir := envOrDefault("DATA_DIR", "/data")
	dbDir := envOrDefault("DB_DIR", dataDir)
	port := envOrDefault("PORT", "8099")
	supervisorToken := strings.TrimSpace(os.Getenv("SUPERVISOR_TOKEN"))

	opts := loadAddonOptions(filepath.Join(dataDir, "options.json"))
	demoMode := opts.DemoMode || strings.EqualFold(os.Getenv("DEMO_MODE"), "true") || supervisorToken == ""

	logger := slog.New(slog.NewJSONHandler(os.Stdout, &slog.HandlerOptions{
		Level: parseLogLevel(opts.LogLevel),
	}))

	// Never log SUPERVISOR_TOKEN itself; only log boolean presence.
	logger.Info("starting aura dashboard server",
		"port", port,
		"data_dir", dataDir,
		"db_dir", dbDir,
		"demo_mode", demoMode,
		"supervisor_token_present", supervisorToken != "",
	)

	store, err := storage.Open(dbDir)
	if err != nil {
		logger.Error("failed to initialize sqlite store", "err", err)
		os.Exit(1)
	}
	defer func() {
		if cerr := store.Close(); cerr != nil {
			logger.Warn("sqlite close error", "err", cerr)
		}
	}()

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	haClient := ha.NewClient(supervisorToken, demoMode, store, logger)
	haClient.Start(ctx)

	mux := http.NewServeMux()
	apiHandler := api.NewHandler(store, haClient, logger)
	apiHandler.RegisterRoutes(mux, demoMode)

	// Serve embedded React frontend with SPA index.html fallback.
	distFS, err := fs.Sub(web.DistFS, "dist")
	if err != nil {
		logger.Error("failed to mount embedded frontend", "err", err)
		os.Exit(1)
	}
	mux.Handle("/", spaHandler(distFS))

	srv := &http.Server{
		Addr:              ":" + port,
		Handler:           security.SecurityHeaders(mux),
		ReadHeaderTimeout: 10 * time.Second,
		ReadTimeout:       15 * time.Second,
		WriteTimeout:      30 * time.Second,
		IdleTimeout:       60 * time.Second,
	}

	go func() {
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			logger.Error("http server error", "err", err)
			os.Exit(1)
		}
	}()

	<-ctx.Done()
	logger.Info("shutting down gracefully")

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdownCtx)
}

func spaHandler(distFS fs.FS) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			http.NotFound(w, r)
			return
		}

		// Never delegate to http.FileServer: it issues 301 redirects for "/" and
		// "index.html", which breaks Home Assistant Ingress subpaths by redirecting
		// the iframe back to HA's root "/".
		cleanPath := strings.TrimPrefix(path.Clean("/"+r.URL.Path), "/")

		if cleanPath != "" && cleanPath != "index.html" {
			if info, err := fs.Stat(distFS, cleanPath); err == nil && !info.IsDir() {
				fileBytes, rerr := fs.ReadFile(distFS, cleanPath)
				if rerr == nil {
					if ct := mime.TypeByExtension(filepath.Ext(cleanPath)); ct != "" {
						w.Header().Set("Content-Type", ct)
					}
					if strings.HasPrefix(cleanPath, "assets/") {
						w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
					}
					http.ServeContent(w, r, path.Base(cleanPath), time.Time{}, bytes.NewReader(fileBytes))
					return
				}
			}
		}

		// Always serve index.html directly with 200 OK (no redirects).
		indexBytes, err := fs.ReadFile(distFS, "index.html")
		if err != nil {
			http.Error(w, "frontend bundle not found", http.StatusServiceUnavailable)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		w.WriteHeader(http.StatusOK)
		_, _ = w.Write(indexBytes)
	})
}

func loadAddonOptions(optionsPath string) addonOptions {
	data, err := os.ReadFile(optionsPath)
	if err != nil {
		return addonOptions{DemoMode: false, LogLevel: "info"}
	}
	var opts addonOptions
	if err := json.Unmarshal(data, &opts); err != nil {
		return addonOptions{DemoMode: false, LogLevel: "info"}
	}
	return opts
}

func envOrDefault(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func parseLogLevel(lvl string) slog.Level {
	switch strings.ToLower(strings.TrimSpace(lvl)) {
	case "debug":
		return slog.LevelDebug
	case "warn":
		return slog.LevelWarn
	case "error":
		return slog.LevelError
	default:
		return slog.LevelInfo
	}
}

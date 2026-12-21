#!/bin/sh
set -e

DB_DIR="${DB_DIR:-/data/db}"

# Home Assistant Supervisor bind-mounts /data owned by root:root (0755).
# Ensure the dedicated SQLite subdirectory is writable by the non-root user
# without touching /data/options.json, then drop privileges immediately.
mkdir -p "${DB_DIR}"
chown -R aura:aura "${DB_DIR}"
chmod 700 "${DB_DIR}"

exec su-exec aura:aura /usr/local/bin/aura-dashboard "$@"

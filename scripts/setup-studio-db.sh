#!/usr/bin/env bash
set -euo pipefail

# Fresh-machine setup: creates local_scheduler and applies every migration — only when the
# database does not exist yet. On an existing database it applies nothing (002/003 rewrite data);
# apply new files with `npm run db:apply-migrations -- 0NN` instead (ADR 014).
# Usage: ./scripts/setup-studio-db.sh   (usually via `npm run db:setup`, which then seeds insert-only)
# Requires: createdb, psql on PATH; optional .env with DATABASE_URL

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

if [[ -f "${REPO_ROOT}/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "${REPO_ROOT}/.env"
  set +a
fi

DB_NAME="${LOCAL_SCHEDULER_DB_NAME:-local_scheduler}"
OS_USER="$(whoami)"
DEFAULT_URL="postgresql://${OS_USER}@127.0.0.1:5432/${DB_NAME}"
DATABASE_URL="${DATABASE_URL:-$DEFAULT_URL}"

# .env.example placeholders — use the macOS Postgres role (same as Luckee Hub createdb steps)
case "${DATABASE_URL}" in
  *YOUR_USER*|*YOUR_MAC_USERNAME*|*REPLACE_WITH_WHOAMI*)
    echo "⚠️  DATABASE_URL still has a placeholder; using ${DEFAULT_URL}"
    DATABASE_URL="${DEFAULT_URL}"
    ;;
esac
export DATABASE_URL

if ! command -v createdb >/dev/null 2>&1 || ! command -v psql >/dev/null 2>&1; then
  echo "❌ createdb/psql not on PATH. Install PostgreSQL 16 clients (see Luckee Hub location_installation README)."
  exit 1
fi

if ! psql postgres -c "SELECT 1" >/dev/null 2>&1; then
  echo "❌ Postgres is not reachable. Start postgresql@16 (brew services start postgresql@16)."
  exit 1
fi

if psql "${DATABASE_URL}" -c "SELECT 1" >/dev/null 2>&1; then
  echo "ℹ️  Database already exists on ${DATABASE_URL}; no migrations applied."
  echo "   Apply new files with: npm run db:apply-migrations -- 0NN"
  exit 0
fi

echo "📦 Creating ${DB_NAME} and applying every migration…"
cd "${REPO_ROOT}"
npm run --silent db:apply-migrations

echo "✅ Schema ready on ${DATABASE_URL}"

#!/bin/zsh
# Watchdog for local-scheduler (com.localscheduler.watchdog, every 10 minutes).
# KeepAlive restarts the server when it exits; this restarts it when it is running but frozen:
# health request fails/times out, database not ok, or the cron engine has not ticked recently.
set -uo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
LABEL="com.localscheduler.express"
LOG_DIR="${HOME}/Library/Logs/local-scheduler"
LOG_FILE="${LOG_DIR}/watchdog.log"
STALE_AFTER_SECONDS="${SCHEDULER_STALE_AFTER_SECONDS:-1200}"

mkdir -p "$LOG_DIR"

PORT="$(sed -n 's/^PORT=\([0-9]*\).*/\1/p' "$REPO_ROOT/.env" 2>/dev/null | tail -1)"
PORT="${PORT:-3022}"
HEALTH_URL="http://127.0.0.1:${PORT}/api/health"
NOW="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

log() {
  echo "${NOW} $1" >> "$LOG_FILE"
}

restart() {
  if launchctl kickstart -k "gui/$(id -u)/${LABEL}" >/dev/null 2>&1; then
    log "RESTART reason=\"$1\""
  else
    log "RESTART-FAILED reason=\"$1\" (is ${LABEL} installed? run scripts/install-launchd.sh)"
  fi
}

BODY="$(curl -fsS --max-time 10 "$HEALTH_URL" 2>/dev/null)"
if [[ -z "$BODY" ]]; then
  restart "health request failed or timed out (${HEALTH_URL})"
  exit 0
fi

if ! print -r -- "$BODY" | grep -q '"database":"ok"'; then
  restart "database not ok"
  exit 0
fi

LAST_TICK="$(print -r -- "$BODY" | sed -n 's/.*"lastTickAt":"\([^"]*\)".*/\1/p')"
if [[ -z "$LAST_TICK" ]]; then
  restart "scheduler has never ticked"
  exit 0
fi

TICK_EPOCH="$(date -j -u -f '%Y-%m-%dT%H:%M:%S' "${LAST_TICK%%.*}" +%s 2>/dev/null)"
NOW_EPOCH="$(date -u +%s)"
if [[ -z "$TICK_EPOCH" ]] || (( NOW_EPOCH - TICK_EPOCH > STALE_AFTER_SECONDS )); then
  restart "scheduler stale (lastTickAt=${LAST_TICK})"
  exit 0
fi

log "OK lastTickAt=${LAST_TICK}"

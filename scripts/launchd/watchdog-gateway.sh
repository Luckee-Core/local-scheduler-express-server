#!/bin/zsh
# Watchdog for a gateway (every 5 minutes). Two launchd agents run it:
#   com.localscheduler.gateway-watchdog          main gateway :3010 (defaults below)
#   com.localscheduler.express-gateway-watchdog  express gateway :3115 (GATEWAY_DIR, WATCHDOG_NAME=express-gateway,
#                                                PAUSE_FILE, GATEWAY_WEB_ORIGIN set in its plist); scheduled project jobs
#                                                go through it (ADR 015)
#
# Scheduled tasks that go through the gateway (e.g. Feature List Manager analyze-due) and every
# project's storage calls need it on :3010. Luckee Hub normally starts it, but nothing brings it
# back after a reboot or crash. This script starts it ONLY when nothing answers on the port:
#   - gateway healthy                        → do nothing (Hub's copy, or one this script started)
#   - port in use but health failing         → do nothing but log (never start a second copy)
#   - port free, still down after a recheck  → start `npm run dev`, same as Luckee Hub does
#
# Pause it (e.g. while you stop the gateway on purpose):   touch ~/.luckee-gateway-watchdog-paused
# Resume:                                                   rm ~/.luckee-gateway-watchdog-paused
set -uo pipefail

GATEWAY_DIR="${GATEWAY_DIR:-$HOME/luckee/on-device-dispatcher/on-device-dispatcher-express-server}"
NVM_SH="${NVM_SH:-$HOME/.nvm/nvm.sh}"
PAUSE_FILE="${PAUSE_FILE:-${HOME}/.luckee-gateway-watchdog-paused}"
WATCHDOG_NAME="${WATCHDOG_NAME:-gateway}"
GATEWAY_WEB_ORIGIN="${GATEWAY_WEB_ORIGIN:-http://127.0.0.1:3075}"
LOG_DIR="${HOME}/Library/Logs/local-scheduler"
LOG_FILE="${LOG_DIR}/${WATCHDOG_NAME}-watchdog.log"
GATEWAY_LOG="${LOG_DIR}/${WATCHDOG_NAME}.log"
RECHECK_SECONDS=20
BOOT_WAIT_SECONDS=120

mkdir -p "$LOG_DIR"

log() {
  echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) $1" >> "$LOG_FILE"
}

PORT="$(sed -n 's/^PORT=\([0-9]*\).*/\1/p' "$GATEWAY_DIR/.env" 2>/dev/null | tail -1)"
PORT="${PORT:-3010}"
HEALTH_URL="http://127.0.0.1:${PORT}/api/health"

healthy() {
  curl -fsS --max-time 10 -o /dev/null "$HEALTH_URL" 2>/dev/null
}

port_in_use() {
  lsof -nP -iTCP:"$PORT" -sTCP:LISTEN -t >/dev/null 2>&1
}

if [[ -f "$PAUSE_FILE" ]]; then
  exit 0
fi

if healthy; then
  exit 0
fi

if port_in_use; then
  log "UNHEALTHY port ${PORT} is in use but ${HEALTH_URL} fails; not starting a second copy"
  exit 0
fi

# nodemon restarts briefly free the port; recheck before starting anything.
sleep "$RECHECK_SECONDS"
if healthy || port_in_use; then
  exit 0
fi

if [[ ! -d "$GATEWAY_DIR" ]]; then
  log "START-FAILED gateway dir not found: ${GATEWAY_DIR}"
  exit 0
fi

log "START gateway down (nothing on :${PORT}); starting npm run dev in ${GATEWAY_DIR}"
# Detached from this script: the plist sets AbandonProcessGroup so launchd leaves it running.
nohup /bin/zsh -c "
  [[ -s '$NVM_SH' ]] && . '$NVM_SH'
  cd '$GATEWAY_DIR' || exit 1
  export PORT=$PORT WEB_APP_ORIGIN='$GATEWAY_WEB_ORIGIN' WEB_ORIGIN='$GATEWAY_WEB_ORIGIN'
  echo \"[${WATCHDOG_NAME}-watchdog] \$(date -u +%Y-%m-%dT%H:%M:%SZ) starting gateway (node \$(node -v 2>/dev/null || echo missing))\"
  exec npm run dev
" >> "$GATEWAY_LOG" 2>&1 < /dev/null &

waited=0
while (( waited < BOOT_WAIT_SECONDS )); do
  sleep 5
  waited=$(( waited + 5 ))
  if healthy; then
    log "STARTED gateway healthy after ${waited}s (log: ${GATEWAY_LOG})"
    exit 0
  fi
done

log "START-UNHEALTHY gateway not healthy after ${BOOT_WAIT_SECONDS}s (log: ${GATEWAY_LOG})"

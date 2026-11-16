#!/usr/bin/env bash
set -euo pipefail

# Keeps local-scheduler-express-server running on this Mac without Luckee Hub.
#
#   com.localscheduler.express   starts at login (RunAtLoad) and is restarted by macOS whenever it exits (KeepAlive)
#   com.localscheduler.watchdog  every 10 minutes checks /api/health and restarts the server if it is frozen
#                                (no RunAtLoad: the first check is 10 minutes after load, so it never races server boot)
#
# Usage:
#   ./scripts/install-launchd.sh             install (or reinstall) both agents
#   ./scripts/install-launchd.sh --uninstall remove both agents

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"
LAUNCHD_DIR="${SCRIPT_DIR}/launchd"
AGENTS_DIR="${HOME}/Library/LaunchAgents"
LOG_DIR="${HOME}/Library/Logs/local-scheduler"
DOMAIN="gui/$(id -u)"

SERVER_LABEL="com.localscheduler.express"
WATCHDOG_LABEL="com.localscheduler.watchdog"
SERVER_PLIST="${AGENTS_DIR}/${SERVER_LABEL}.plist"
WATCHDOG_PLIST="${AGENTS_DIR}/${WATCHDOG_LABEL}.plist"
WATCHDOG_INTERVAL_SECONDS=600

bootout_if_loaded() {
  local label="$1" plist="$2"
  if launchctl print "${DOMAIN}/${label}" >/dev/null 2>&1; then
    launchctl bootout "${DOMAIN}" "${plist}" 2>/dev/null || launchctl bootout "${DOMAIN}/${label}" 2>/dev/null || true
  fi
}

if [[ "${1:-}" == "--uninstall" ]]; then
  bootout_if_loaded "${WATCHDOG_LABEL}" "${WATCHDOG_PLIST}"
  bootout_if_loaded "${SERVER_LABEL}" "${SERVER_PLIST}"
  rm -f "${WATCHDOG_PLIST}" "${SERVER_PLIST}"
  echo "✅ Removed ${SERVER_LABEL} and ${WATCHDOG_LABEL}"
  exit 0
fi

PORT="$(sed -n 's/^PORT=\([0-9]*\).*/\1/p' "${REPO_ROOT}/.env" 2>/dev/null | tail -1)"
PORT="${PORT:-3022}"

# nvm path from scheduler.local.json (first worker's nvmSh), else the default.
NVM_SH="$(sed -n 's/.*"nvmSh": *"\([^"]*\)".*/\1/p' "${REPO_ROOT}/scheduler.local.json" 2>/dev/null | head -1)"
NVM_SH="${NVM_SH:-${HOME}/.nvm/nvm.sh}"

# Refuse to start a second instance next to one Luckee Hub (or a terminal) already started.
if ! launchctl print "${DOMAIN}/${SERVER_LABEL}" >/dev/null 2>&1 \
  && curl -fsS --max-time 3 "http://127.0.0.1:${PORT}/api/health" >/dev/null 2>&1; then
  echo "❌ local-scheduler is already running on :${PORT} outside launchd (likely started by Luckee Hub)."
  echo "   Stop that instance, then re-run this script."
  exit 1
fi

mkdir -p "${AGENTS_DIR}" "${LOG_DIR}"
chmod +x "${LAUNCHD_DIR}/run-local-scheduler.sh" "${LAUNCHD_DIR}/watchdog-local-scheduler.sh"

cat > "${SERVER_PLIST}" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${SERVER_LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/zsh</string>
    <string>${LAUNCHD_DIR}/run-local-scheduler.sh</string>
  </array>
  <key>WorkingDirectory</key>
  <string>${REPO_ROOT}</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>NVM_SH</key>
    <string>${NVM_SH}</string>
    <key>PATH</key>
    <string>/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>KeepAlive</key>
  <true/>
  <key>ThrottleInterval</key>
  <integer>30</integer>
  <key>ProcessType</key>
  <string>Background</string>
  <key>StandardOutPath</key>
  <string>${LOG_DIR}/express.out.log</string>
  <key>StandardErrorPath</key>
  <string>${LOG_DIR}/express.err.log</string>
</dict>
</plist>
EOF

cat > "${WATCHDOG_PLIST}" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${WATCHDOG_LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/zsh</string>
    <string>${LAUNCHD_DIR}/watchdog-local-scheduler.sh</string>
  </array>
  <key>StartInterval</key>
  <integer>${WATCHDOG_INTERVAL_SECONDS}</integer>
  <key>ProcessType</key>
  <string>Background</string>
  <key>StandardOutPath</key>
  <string>${LOG_DIR}/watchdog.out.log</string>
  <key>StandardErrorPath</key>
  <string>${LOG_DIR}/watchdog.err.log</string>
</dict>
</plist>
EOF

plutil -lint "${SERVER_PLIST}" "${WATCHDOG_PLIST}" >/dev/null

bootout_if_loaded "${WATCHDOG_LABEL}" "${WATCHDOG_PLIST}"
bootout_if_loaded "${SERVER_LABEL}" "${SERVER_PLIST}"
launchctl bootstrap "${DOMAIN}" "${SERVER_PLIST}"
launchctl bootstrap "${DOMAIN}" "${WATCHDOG_PLIST}"

ROTATE_CONF="${LOG_DIR}/newsyslog-local-scheduler.conf"
sed -e "s#__LOG_DIR__#${LOG_DIR}#" -e "s#__OWNER__#$(id -un):$(id -gn)#" \
  "${LAUNCHD_DIR}/newsyslog-local-scheduler.conf" > "${ROTATE_CONF}"

echo "✅ Installed ${SERVER_LABEL} (always running) and ${WATCHDOG_LABEL} (health check every 10 min)"
echo "   Health:  http://127.0.0.1:${PORT}/api/health"
echo "   Logs:    ${LOG_DIR}/express.out.log, ${LOG_DIR}/watchdog.log"
echo "   Status:  launchctl print ${DOMAIN}/${SERVER_LABEL}"
echo "   Optional log rotation: sudo cp '${ROTATE_CONF}' /etc/newsyslog.d/local-scheduler.conf"

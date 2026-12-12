#!/usr/bin/env bash
set -euo pipefail

# Installs com.localscheduler.gateway-watchdog: every 5 minutes (and at login) it starts the main
# on-device gateway on :3010 if nothing is answering there. It never touches a running gateway,
# so it coexists with Luckee Hub. See scripts/launchd/watchdog-gateway.sh.
#
# Usage:
#   ./scripts/install-gateway-watchdog.sh                    install (or reinstall)
#   GATEWAY_DIR=/path/to/gateway ./scripts/install-gateway-watchdog.sh
#   ./scripts/install-gateway-watchdog.sh --uninstall        remove

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LAUNCHD_DIR="${SCRIPT_DIR}/launchd"
AGENTS_DIR="${HOME}/Library/LaunchAgents"
LOG_DIR="${HOME}/Library/Logs/local-scheduler"
DOMAIN="gui/$(id -u)"

LABEL="com.localscheduler.gateway-watchdog"
PLIST="${AGENTS_DIR}/${LABEL}.plist"
INTERVAL_SECONDS=300
GATEWAY_DIR="${GATEWAY_DIR:-${HOME}/luckee/on-device-dispatcher/on-device-dispatcher-express-server}"
NVM_SH="${NVM_SH:-${HOME}/.nvm/nvm.sh}"

bootout_if_loaded() {
  if launchctl print "${DOMAIN}/${LABEL}" >/dev/null 2>&1; then
    launchctl bootout "${DOMAIN}" "${PLIST}" 2>/dev/null || launchctl bootout "${DOMAIN}/${LABEL}" 2>/dev/null || true
  fi
}

if [[ "${1:-}" == "--uninstall" ]]; then
  bootout_if_loaded
  rm -f "${PLIST}"
  echo "✅ Removed ${LABEL}"
  exit 0
fi

if [[ ! -f "${GATEWAY_DIR}/package.json" ]]; then
  echo "❌ Gateway not found at ${GATEWAY_DIR} (set GATEWAY_DIR=...)"
  exit 1
fi

mkdir -p "${AGENTS_DIR}" "${LOG_DIR}"
chmod +x "${LAUNCHD_DIR}/watchdog-gateway.sh"

cat > "${PLIST}" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>${LABEL}</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/zsh</string>
    <string>${LAUNCHD_DIR}/watchdog-gateway.sh</string>
  </array>
  <key>EnvironmentVariables</key>
  <dict>
    <key>GATEWAY_DIR</key>
    <string>${GATEWAY_DIR}</string>
    <key>NVM_SH</key>
    <string>${NVM_SH}</string>
    <key>PATH</key>
    <string>/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin</string>
  </dict>
  <key>RunAtLoad</key>
  <true/>
  <key>StartInterval</key>
  <integer>${INTERVAL_SECONDS}</integer>
  <key>AbandonProcessGroup</key>
  <true/>
  <key>ProcessType</key>
  <string>Background</string>
  <key>StandardOutPath</key>
  <string>${LOG_DIR}/gateway-watchdog.out.log</string>
  <key>StandardErrorPath</key>
  <string>${LOG_DIR}/gateway-watchdog.err.log</string>
</dict>
</plist>
EOF

plutil -lint "${PLIST}" >/dev/null
bootout_if_loaded
launchctl bootstrap "${DOMAIN}" "${PLIST}"

echo "✅ Installed ${LABEL} (starts the gateway on login and checks every 5 min; never touches a running one)"
echo "   Gateway: ${GATEWAY_DIR}"
echo "   Logs:    ${LOG_DIR}/gateway-watchdog.log (actions), ${LOG_DIR}/gateway.log (gateway output when it started it)"
echo "   Pause:   touch ~/.luckee-gateway-watchdog-paused   (resume: rm the file)"

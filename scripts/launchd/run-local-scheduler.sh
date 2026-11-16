#!/bin/zsh
# launchd entrypoint for local-scheduler-express-server (com.localscheduler.express).
# launchd does not load ~/.zshrc, so nvm is sourced explicitly before `npm start`.
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
NVM_SH="${NVM_SH:-$HOME/.nvm/nvm.sh}"

if [[ -s "$NVM_SH" ]]; then
  # shellcheck disable=SC1090
  . "$NVM_SH"
  [[ -f "$REPO_ROOT/.nvmrc" ]] && nvm use --silent >/dev/null 2>&1 || true
fi

cd "$REPO_ROOT"
set -a
[[ -f .env ]] && . ./.env
set +a

echo "[launchd] $(date -u +%Y-%m-%dT%H:%M:%SZ) starting local-scheduler (node $(node -v 2>/dev/null || echo missing))"
exec npm start

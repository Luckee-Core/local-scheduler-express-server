# 015 – Project jobs go through the express gateway

## Status

Accepted

## Context

The scheduler spawned project APIs and called them directly, or called them through the main gateway. App-to-app calls belong on the express gateway (:3115): it asks the project's dispatcher, which starts the API and forwards the call.

## Decision

- A project job targets the express gateway: repo `execution_type = production`, `production_base_url = http://127.0.0.1:3115`, lifecycle `call_only`, path `/{projectId}/api/...`.
- `gateSecretEnvKey` is `EXPRESS_GATEWAY_GATE_SECRET`. `authEnvKey` still carries the project's own cron secret.
- The project's storage must list the route in `dispatcher_exposed_endpoints` with `express_gateway_exposed = true`.
- Never add a job that calls a project's API directly or through the main gateway.
- Migration 006 moves existing rows and keeps each task's `enabled` and `schedule`.

- The express gateway must be up when a job fires. Launchd agent `com.localscheduler.express-gateway-watchdog` runs `scripts/launchd/watchdog-gateway.sh` every 5 minutes with `GATEWAY_DIR` set to the express gateway (`WATCHDOG_NAME=express-gateway`; logs `~/Library/Logs/local-scheduler/express-gateway*.log`; pause with `~/.luckee-express-gateway-watchdog-paused`). It starts the gateway only when nothing listens on :3115, the same rules as the main gateway's watchdog.

## Exceptions

- `philly-ai-consulting` and `city-nonprofits` have no project dispatcher, so the gateway cannot reach them. They stay `local` until they have one.
- `on-device-dispatcher-shutdown-idle-workers` calls the main gateway's own job route. No project API is involved.

## Consequences

- A job must finish within about 4.5 minutes, including the time to start a stopped project.
- Worker logs for these projects are the dispatcher's, not the scheduler's.

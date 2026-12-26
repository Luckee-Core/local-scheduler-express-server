-- 006 Project jobs go through the express gateway (:3115, app-to-app), never straight to an API or through the
-- main gateway (ADR 015). The gateway starts a stopped project, so the scheduler no longer spawns these workers.
-- Only the target changes: each task keeps its enabled flag and schedule. Idempotent.

UPDATE scheduler_project_repo
SET execution_type = 'production',
    production_base_url = 'http://127.0.0.1:3115',
    health_path = '/api/health',
    updated_at = now()
WHERE id IN ('my-gmail-manager', 'code-commit-summaries', 'twitterx-manager', 'feature-list-manager-gateway');

UPDATE scheduler_project_repo
SET express_repo_name = 'on-device-express-dispatcher-express-server',
    default_port = 3115,
    updated_at = now()
WHERE id = 'feature-list-manager-gateway';

-- The gateway routes by project id: /{projectId}/api/...
UPDATE scheduled_tasks
SET request = jsonb_set(request, '{path}', to_jsonb('/my-gmail-manager' || (request->>'path')))
WHERE scheduler_project_repo_id = 'my-gmail-manager' AND request->>'path' LIKE '/api/%';

UPDATE scheduled_tasks
SET request = jsonb_set(request, '{path}', to_jsonb('/code-commit-summaries' || (request->>'path')))
WHERE scheduler_project_repo_id = 'code-commit-summaries' AND request->>'path' LIKE '/api/%';

UPDATE scheduled_tasks
SET request = jsonb_set(request, '{path}', to_jsonb('/twitter-x-manager' || (request->>'path')))
WHERE scheduler_project_repo_id = 'twitterx-manager' AND request->>'path' LIKE '/api/%';

UPDATE scheduled_tasks
SET request = jsonb_set(request, '{gateSecretEnvKey}', '"EXPRESS_GATEWAY_GATE_SECRET"'),
    lifecycle = 'call_only',
    updated_at = now()
WHERE scheduler_project_repo_id IN
  ('my-gmail-manager', 'code-commit-summaries', 'twitterx-manager', 'feature-list-manager-gateway');

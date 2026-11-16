-- Allow `production` (call_only, never spawned) targets on this machine's loopback over plain HTTP,
-- e.g. the always-running on-device-dispatcher gateway at http://127.0.0.1:3010.
-- Remote production targets must still use https:// (ADR 012).

ALTER TABLE scheduler_project_repo
  DROP CONSTRAINT IF EXISTS scheduler_project_repo_production_url_chk;

ALTER TABLE scheduler_project_repo
  ADD CONSTRAINT scheduler_project_repo_production_url_chk CHECK (
    (
      execution_type = 'production'
      AND production_base_url IS NOT NULL
      AND (
        production_base_url ~ '^https://'
        OR production_base_url ~ '^http://(127\.0\.0\.1|localhost)(:[0-9]+)?(/|$)'
      )
    )
    OR (execution_type = 'local' AND production_base_url IS NULL)
  );

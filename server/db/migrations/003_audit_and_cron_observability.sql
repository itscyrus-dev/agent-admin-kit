CREATE TABLE admin_audit_logs (
  id UUID PRIMARY KEY,
  actor_id TEXT NOT NULL,
  actor_username TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  outcome TEXT NOT NULL CHECK (outcome IN ('succeeded', 'denied', 'failed')),
  status_code INTEGER NOT NULL CHECK (status_code BETWEEN 100 AND 599),
  request_id TEXT NOT NULL,
  changes JSONB NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(changes) = 'object'),
  created_at BIGINT NOT NULL
);

CREATE INDEX admin_audit_logs_time_idx ON admin_audit_logs (created_at DESC, id DESC);
CREATE INDEX admin_audit_logs_actor_idx ON admin_audit_logs (actor_id, created_at DESC, id DESC);
CREATE INDEX admin_audit_logs_target_idx ON admin_audit_logs (target_id, created_at DESC, id DESC);
CREATE INDEX admin_audit_logs_request_idx ON admin_audit_logs (request_id);

CREATE TABLE worker_cron_runs (
  driver TEXT NOT NULL CHECK (driver IN ('redis', 'postgres')),
  queue_namespace TEXT NOT NULL,
  schedule_id TEXT NOT NULL,
  cron TEXT NOT NULL,
  timezone TEXT NOT NULL,
  registered_at BIGINT NOT NULL,
  last_success_at BIGINT,
  last_success_for BIGINT,
  PRIMARY KEY (driver, queue_namespace, schedule_id)
);

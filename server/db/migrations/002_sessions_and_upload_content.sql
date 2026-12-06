CREATE TABLE auth_sessions (
  id UUID PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at BIGINT NOT NULL
);

CREATE INDEX idx_auth_sessions_user_id ON auth_sessions(user_id);
CREATE INDEX idx_auth_sessions_expires_at ON auth_sessions(expires_at);

CREATE TABLE auth_login_limits (
  bucket TEXT PRIMARY KEY,
  window_start BIGINT NOT NULL,
  attempts INTEGER NOT NULL CHECK (attempts > 0)
);

CREATE INDEX idx_auth_login_limits_window_start ON auth_login_limits(window_start);

CREATE TABLE upload_contents (
  upload_id TEXT PRIMARY KEY REFERENCES uploads(id) ON DELETE CASCADE,
  content BYTEA NOT NULL
);

CREATE TABLE app_store_revision (
  singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
  revision BIGINT NOT NULL DEFAULT 0
);

INSERT INTO app_store_revision DEFAULT VALUES;

CREATE FUNCTION advance_app_store_revision() RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path FROM CURRENT
AS $$
BEGIN
  UPDATE app_store_revision SET revision = revision + 1 WHERE singleton;
  RETURN NULL;
END;
$$;

CREATE TRIGGER departments_store_revision AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON departments
  FOR EACH STATEMENT EXECUTE FUNCTION advance_app_store_revision();
CREATE TRIGGER roles_store_revision AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON roles
  FOR EACH STATEMENT EXECUTE FUNCTION advance_app_store_revision();
CREATE TRIGGER users_store_revision AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON users
  FOR EACH STATEMENT EXECUTE FUNCTION advance_app_store_revision();
CREATE TRIGGER menus_store_revision AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON menus
  FOR EACH STATEMENT EXECUTE FUNCTION advance_app_store_revision();
CREATE TRIGGER dict_types_store_revision AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON dict_types
  FOR EACH STATEMENT EXECUTE FUNCTION advance_app_store_revision();
CREATE TRIGGER dict_items_store_revision AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON dict_items
  FOR EACH STATEMENT EXECUTE FUNCTION advance_app_store_revision();
CREATE TRIGGER uploads_store_revision AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON uploads
  FOR EACH STATEMENT EXECUTE FUNCTION advance_app_store_revision();

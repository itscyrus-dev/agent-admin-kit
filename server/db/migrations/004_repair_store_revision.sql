-- Some databases recorded 002 before it included the store revision objects.
CREATE TABLE IF NOT EXISTS app_store_revision (
  singleton BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (singleton),
  revision BIGINT NOT NULL DEFAULT 0
);

INSERT INTO app_store_revision (singleton) VALUES (TRUE)
ON CONFLICT (singleton) DO NOTHING;

CREATE OR REPLACE FUNCTION advance_app_store_revision() RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path FROM CURRENT
AS $$
BEGIN
  UPDATE app_store_revision SET revision = revision + 1 WHERE singleton;
  RETURN NULL;
END;
$$;

CREATE OR REPLACE TRIGGER departments_store_revision AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON departments
  FOR EACH STATEMENT EXECUTE FUNCTION advance_app_store_revision();
CREATE OR REPLACE TRIGGER roles_store_revision AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON roles
  FOR EACH STATEMENT EXECUTE FUNCTION advance_app_store_revision();
CREATE OR REPLACE TRIGGER users_store_revision AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON users
  FOR EACH STATEMENT EXECUTE FUNCTION advance_app_store_revision();
CREATE OR REPLACE TRIGGER menus_store_revision AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON menus
  FOR EACH STATEMENT EXECUTE FUNCTION advance_app_store_revision();
DO $$
BEGIN
  IF to_regclass('dict_types') IS NOT NULL THEN
    CREATE OR REPLACE TRIGGER dict_types_store_revision AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON dict_types
      FOR EACH STATEMENT EXECUTE FUNCTION advance_app_store_revision();
  END IF;
  IF to_regclass('dict_items') IS NOT NULL THEN
    CREATE OR REPLACE TRIGGER dict_items_store_revision AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON dict_items
      FOR EACH STATEMENT EXECUTE FUNCTION advance_app_store_revision();
  END IF;
END
$$;
CREATE OR REPLACE TRIGGER uploads_store_revision AFTER INSERT OR UPDATE OR DELETE OR TRUNCATE ON uploads
  FOR EACH STATEMENT EXECUTE FUNCTION advance_app_store_revision();

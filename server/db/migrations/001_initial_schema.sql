-- 001_initial_schema.sql
-- Initial PostgreSQL relational schema for React Admin (HonoJS + JWT + Casbin RBAC)

CREATE TABLE IF NOT EXISTS departments (
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES departments(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  code TEXT NOT NULL UNIQUE,
  leader TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  created_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_departments_parent_id ON departments(parent_id);

CREATE TABLE IF NOT EXISTS roles (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  built_in BOOLEAN NOT NULL DEFAULT FALSE,
  permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT NOT NULL DEFAULT '',
  password_hash TEXT NOT NULL,
  department_id TEXT NOT NULL,
  role_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  remark TEXT NOT NULL DEFAULT '',
  last_login_at BIGINT,
  created_at BIGINT NOT NULL,
  updated_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_department_id ON users(department_id);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);

CREATE TABLE IF NOT EXISTS menus (
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES menus(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('directory', 'menu', 'button')),
  title TEXT NOT NULL,
  title_zh TEXT NOT NULL DEFAULT '',
  path TEXT NOT NULL DEFAULT '',
  view_id TEXT,
  permission TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  visible BOOLEAN NOT NULL DEFAULT TRUE,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled'))
);

CREATE INDEX IF NOT EXISTS idx_menus_parent_id ON menus(parent_id);

CREATE TABLE IF NOT EXISTS dict_types (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  name_zh TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  remark TEXT NOT NULL DEFAULT '',
  created_at BIGINT NOT NULL
);

CREATE TABLE IF NOT EXISTS dict_items (
  id TEXT PRIMARY KEY,
  type_code TEXT NOT NULL REFERENCES dict_types(code) ON DELETE CASCADE ON UPDATE CASCADE,
  label TEXT NOT NULL,
  label_zh TEXT NOT NULL DEFAULT '',
  value TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT 'default' CHECK (color IN ('default', 'success', 'warning', 'danger', 'accent')),
  sort_order INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  remark TEXT NOT NULL DEFAULT '',
  UNIQUE (type_code, value)
);

CREATE INDEX IF NOT EXISTS idx_dict_items_type_code ON dict_items(type_code);

CREATE TABLE IF NOT EXISTS uploads (
  id TEXT PRIMARY KEY,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size INTEGER NOT NULL,
  url TEXT NOT NULL,
  preview_data_url TEXT,
  uploaded_by TEXT NOT NULL,
  uploaded_at BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_uploads_uploaded_at ON uploads(uploaded_at DESC);

CREATE TABLE IF NOT EXISTS casbin_rule (
  id SERIAL PRIMARY KEY,
  ptype VARCHAR(16) NOT NULL,
  v0 VARCHAR(256) NOT NULL DEFAULT '',
  v1 VARCHAR(256) NOT NULL DEFAULT '',
  v2 VARCHAR(256) NOT NULL DEFAULT '',
  v3 VARCHAR(256) NOT NULL DEFAULT '',
  v4 VARCHAR(256) NOT NULL DEFAULT '',
  v5 VARCHAR(256) NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_casbin_rule_ptype ON casbin_rule(ptype);

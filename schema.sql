-- Gust platform database schema (D1)

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  cloudflare_account_id TEXT NOT NULL,
  email TEXT NOT NULL,
  name TEXT,
  encrypted_access_token TEXT NOT NULL,
  encrypted_refresh_token TEXT,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_cloudflare_account
  ON users (cloudflare_account_id);

CREATE TABLE IF NOT EXISTS projects (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  github_repo TEXT NOT NULL,
  github_branch TEXT NOT NULL DEFAULT 'main',
  build_command TEXT NOT NULL DEFAULT 'npm run build',
  output_dir TEXT NOT NULL DEFAULT 'dist',
  worker_name TEXT NOT NULL,
  custom_domain TEXT,
  env_vars TEXT,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_projects_user ON projects (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_projects_worker_name ON projects (worker_name);

CREATE TABLE IF NOT EXISTS deployments (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('queued', 'building', 'success', 'failed')),
  commit_sha TEXT,
  commit_message TEXT,
  deploy_url TEXT,
  build_log TEXT,
  created_at INTEGER NOT NULL DEFAULT (strftime('%s', 'now')),
  finished_at INTEGER
);

CREATE INDEX IF NOT EXISTS idx_deployments_project ON deployments (project_id, created_at DESC);

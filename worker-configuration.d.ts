// Hand-maintained Env shape for Gust. Regenerate with `wrangler types` once
// `wrangler.toml` is fully populated; until then this stays the source of truth.

interface Env {
  // Bindings
  DB: D1Database;
  SESSIONS: KVNamespace;

  // Vars / secrets
  APP_URL: string;

  // GitHub OAuth (identity) — Client ID + Secret from the GitHub App.
  GITHUB_OAUTH_CLIENT_ID: string;
  GITHUB_OAUTH_CLIENT_SECRET: string;

  // GitHub App (server-to-server actions: webhooks, installation tokens).
  GITHUB_APP_ID: string;
  GITHUB_APP_PRIVATE_KEY: string;
  GITHUB_WEBHOOK_SECRET: string;

  // Session signing + at-rest encryption for project env vars.
  SESSION_SECRET: string;
  ENCRYPTION_KEY: string;
}

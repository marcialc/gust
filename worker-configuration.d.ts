// Hand-maintained Env shape for Gust. Regenerate with `wrangler types` once
// `wrangler.toml` is fully populated; until then this stays the source of truth.

interface Env {
  // Bindings
  DB: D1Database;
  SESSIONS: KVNamespace;

  // Vars / secrets
  APP_URL: string;
  CLOUDFLARE_CLIENT_ID: string;
  CLOUDFLARE_CLIENT_SECRET: string;
  GITHUB_APP_ID: string;
  GITHUB_APP_PRIVATE_KEY: string;
  GITHUB_WEBHOOK_SECRET: string;
  SESSION_SECRET: string;
  ENCRYPTION_KEY: string;
}

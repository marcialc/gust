# Claude guide

> Kept in sync with `AGENTS.md` — if you edit one, mirror the change to the other.

## What is Gust

A Vercel-style deployment platform built on Cloudflare. Users sign in with
GitHub, connect a repo, and every push to the watched branch gets built and
shipped. Gust itself is also a Worker (dogfooded).

The product is aimed at non-technical users and "vibe coders," so the UI never
exposes infra jargon. Workers are called **"your app"**, D1 is **"your
database"**, R2 is **"your files"**.

**Important pivot from the original spec:** identity is GitHub OAuth (not
Cloudflare — Cloudflare does not expose a public OAuth identity provider for
third-party apps as of May 2026), and user code is deployed onto **Gust's
own** Cloudflare account via Workers for Platforms, not the user's account.
Users never hand us a Cloudflare token.

## Stack

- **Remix** (Vite plugin) with `@remix-run/cloudflare`
- **Cloudflare Workers** runtime — `compatibility_flags = ["nodejs_compat"]`
- **D1** for the platform DB (users / projects / deployments); see `schema.sql`
- **KV** (`SESSIONS` binding) for session storage
- **Tailwind** + a hand-rolled shadcn-style `Button` in `app/components/ui`
- **TypeScript** strict mode, `~/*` alias maps to `app/*`
- **GitHub App** does double duty: OAuth user-authorization for sign-in,
  webhook + installation-token auth for the deploy pipeline.

## Layout

```
app/
  routes/
    _index.tsx              Landing — "Continue with GitHub" CTA
    auth.login.tsx          POST → starts GitHub OAuth, saves CSRF `state`
    auth.callback.tsx       Exchanges code, upserts user in D1, sets cookie
    auth.logout.tsx         Destroys session
    dashboard.tsx           Lists user's projects (protected)
    projects.new.tsx        Connect a GitHub repo (protected; install flow stub)
    projects.$id.tsx        Project detail + deploy history (protected)
    api.webhook.github.tsx  Verifies HMAC, finds project, inserts deployment row
  lib/
    auth.server.ts          KV-backed sessions + requireUser()
    crypto.server.ts        AES-GCM helpers — used for project env vars at rest
    cloudflare.server.ts    CF API client used against *Gust's* account for deploys
    github.server.ts        OAuth (sign-in) + webhook HMAC + REST stubs
    build.server.ts         Build orchestration interface (not implemented)
    utils.ts                cn() classname helper
  components/
    Navbar.tsx, ProjectCard.tsx, DeployStatus.tsx
    ui/Button.tsx           shadcn-style cva variants
load-context.ts             Augments Remix AppLoadContext with `cloudflare`
server.ts                   Worker entry — imports ./build/server (static, not virtual:)
wrangler.toml               D1 + KV bindings with real IDs
schema.sql                  D1 schema
.dev.vars / .dev.vars.example
```

## Commands

```bash
npm run dev          # remix vite:dev — http://localhost:5173
npm run build        # remix vite:build
npm run typecheck    # tsc --noEmit
npm run preview      # build + wrangler dev (real Workers runtime)
npm run deploy       # build + wrangler deploy
```

## Conventions

- **`.server.ts` suffix** on any file that must not ship to the browser
  (uses `D1Database`, `KVNamespace`, secrets, etc.).
- **Bindings & secrets are typed in `worker-configuration.d.ts`.** Regenerate
  with `wrangler types` if you change `wrangler.toml`.
- **Route loaders that require a user** call `requireUser(request, context)`
  from `~/lib/auth.server` — it redirects to `/` on miss.
- **OAuth `state`** is generated on `auth.login`, stored in the session, and
  verified in `auth.callback` to prevent CSRF.
- **DB IDs** are UUIDs generated via `crypto.randomUUID()` in the route, not in
  SQL — keeps it portable.
- **`server.ts` imports `./build/server` statically**, not the Vite virtual
  module — wrangler's esbuild can't see Vite virtuals at deploy time.

## UX rules (enforced in copy)

- No mention of "Worker", "D1", "R2", "KV", or "edge" in user-facing strings.
- Error messages are written for non-technical users — describe the problem in
  plain language, then offer a next step.
- Deploy statuses use friendly names: `queued → "Waiting in line"`,
  `building → "Building"`, `success → "Live"`, `failed → "Failed"`.

## What's implemented vs stubbed

**Working end-to-end:**

- GitHub OAuth (login → callback → user upsert keyed by `github_user_id` →
  session cookie → dashboard).
- Session storage via Workers KV with `__gust_session` cookie.
- AES-GCM helpers in `crypto.server.ts` (used by project env-var storage when
  that lands; not currently called by the auth path).
- GitHub webhook signature verification + deployment-row insertion.
- All routes, protected loaders, and the UI shell.

**Stubbed — must be implemented next:**

- The **deploy pipeline**: user code needs to land in a Workers for Platforms
  **dispatch namespace** owned by Gust. `cloudflare.server.ts` keeps stub
  deploy helpers; rename them to `uploadUserScript` / etc. when wiring it up.
- A **dispatch Worker** that routes incoming requests by Host to the right
  user script.
- `build.server.ts` — building user code can't happen inside a Worker; needs
  a Cloudflare Container, sidecar build runner, or queue + external builder.
- `projects.new.tsx` GitHub App installation flow.
- The actual deploy invocation from `api.webhook.github.tsx` (the webhook
  currently inserts a `building` deployment row and stops).

## Security & secrets

- `.dev.vars` is gitignored. Real secrets in prod go via `wrangler secret put`,
  never into `wrangler.toml`.
- `SESSION_SECRET` and `ENCRYPTION_KEY` must each be 64 hex chars (32 bytes);
  generate with `openssl rand -hex 32`. Prod values should differ from local.
- `GITHUB_OAUTH_CLIENT_ID` / `_SECRET` are the OAuth credentials on the GitHub
  App (separate from `GITHUB_APP_ID` / `_PRIVATE_KEY`, which authorize the App
  acting as itself for webhook + repo operations).

## Working in this repo

- Prefer **editing** existing files; new files only when the structure demands
  it.
- Make changes scoped to what's asked — no opportunistic refactors, comment
  cleanups, or speculative abstractions.
- After non-trivial edits, run `npm run typecheck` and (if UI changed)
  `npm run dev` to verify the page still renders.
- This project is **AGPL-3.0**. Any code we add stays under the same license.

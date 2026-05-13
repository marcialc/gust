# Claude guide

> Kept in sync with `AGENTS.md` — if you edit one, mirror the change to the other.

## What is Gust

A Vercel-style deployment platform that runs on Cloudflare and deploys apps
**into the user's own Cloudflare account**. The user logs in with Cloudflare,
connects a GitHub repo, and every push to the watched branch gets built and
shipped as a Worker with static assets on their account — using their OAuth
token, not ours. Gust itself is also a Worker (dogfooded).

The product is aimed at non-technical users and "vibe coders," so the UI never
exposes Cloudflare jargon. Workers are called **"your app"**, D1 is **"your
database"**, R2 is **"your files"**.

## Stack

- **Remix** (Vite plugin) with `@remix-run/cloudflare`
- **Cloudflare Workers** runtime — `compatibility_flags = ["nodejs_compat"]`
- **D1** for the platform DB (users / projects / deployments); see `schema.sql`
- **KV** (`SESSIONS` binding) for session storage
- **Tailwind** + a hand-rolled shadcn-style `Button` in `app/components/ui`
- **TypeScript** strict mode, `~/*` alias maps to `app/*`

## Layout

```
app/
  routes/
    _index.tsx              Landing — "Login with Cloudflare" CTA
    auth.login.tsx          POST → starts OAuth, saves CSRF `state` in session
    auth.callback.tsx       Exchanges code, upserts user in D1, sets cookie
    auth.logout.tsx         Destroys session
    dashboard.tsx           Lists user's projects (protected)
    projects.new.tsx        Connect a GitHub repo (protected; install flow stub)
    projects.$id.tsx        Project detail + deploy history (protected)
    api.webhook.github.tsx  Verifies HMAC, finds project, inserts deployment row
  lib/
    auth.server.ts          KV-backed sessions + requireUser()
    crypto.server.ts        AES-GCM helpers for token storage at rest
    cloudflare.server.ts    OAuth + CF API client (deploy helpers are stubs)
    github.server.ts        Webhook HMAC verification + REST stubs
    build.server.ts         Build orchestration interface (not implemented)
    utils.ts                cn() classname helper
  components/
    Navbar.tsx, ProjectCard.tsx, DeployStatus.tsx
    ui/Button.tsx           shadcn-style cva variants
load-context.ts             Augments Remix AppLoadContext with `cloudflare`
server.ts                   Worker entry — imports virtual remix build
wrangler.toml               D1 + KV bindings; placeholder IDs for local dev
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
  (uses `D1Database`, `KVNamespace`, secrets, decrypted tokens, etc.).
- **Never log or return decrypted OAuth tokens** to a loader's JSON response.
  Decrypt only at the point of an outbound API call.
- **Bindings & secrets are typed in `worker-configuration.d.ts`.** Regenerate
  with `wrangler types` once real D1/KV IDs are filled into `wrangler.toml`.
- **Route loaders that require a user** call `requireUser(request, context)`
  from `~/lib/auth.server` — it redirects to `/` on miss.
- **Tailwind tokens** live in `tailwind.config.ts` (primary is orange, matching
  Cloudflare brand color). Reuse the existing tokens; don't introduce arbitrary
  colors.
- **OAuth `state`** is generated on `auth.login`, stored in the session, and
  verified in `auth.callback` to prevent CSRF.
- **DB IDs** are UUIDs generated via `crypto.randomUUID()` in the route, not in
  SQL — keeps it portable.

## UX rules (enforced in copy)

- No mention of "Worker", "D1", "R2", "KV", or "edge" in user-facing strings.
- Error messages are written for non-technical users — describe the problem in
  plain language, then offer a next step.
- Deploy statuses use friendly names: `queued → "Waiting in line"`,
  `building → "Building"`, `success → "Live"`, `failed → "Failed"`.

## What's implemented vs stubbed

**Working end-to-end:**

- Cloudflare OAuth (login → callback → encrypted tokens persisted → session
  cookie → dashboard).
- Session storage via Workers KV with `__gust_session` cookie.
- AES-GCM encryption for tokens at rest in D1.
- GitHub webhook signature verification + deployment-row insertion.
- All routes, protected loaders, and the UI shell.

**Stubbed — must be implemented next:**

- `cloudflare.server.ts` deploy helpers: `uploadWorker`, `createD1Database`,
  `createR2Bucket`, `setWorkerSecret` (all throw `not implemented yet`).
- `build.server.ts` — building user code can't happen inside a Worker; needs a
  Cloudflare Container, sidecar build runner, or queue + external builder.
- `projects.new.tsx` GitHub App installation flow.
- The actual deploy pipeline triggered from `api.webhook.github.tsx` (the
  webhook currently inserts a `building` deployment row and stops).

## Security & secrets

- `.dev.vars` is gitignored. Real secrets in prod go via `wrangler secret put`,
  never into `wrangler.toml`.
- `SESSION_SECRET` and `ENCRYPTION_KEY` must each be 64 hex chars (32 bytes);
  generate with `openssl rand -hex 32`.
- The values currently in `.dev.vars` are local-dev only and unique to this
  checkout — they are safe to leak (the file isn't committed), but rotate
  before pointing the dev server at a real Cloudflare account.

## Cloudflare OAuth caveat

The spec assumes a Cloudflare OAuth 2.0 authorization-code flow. The endpoints
in `cloudflare.server.ts` (`dash.cloudflare.com/oauth2/{auth,token}`) follow
that pattern, but Cloudflare's public OAuth surface for end-user apps is
limited — depending on the rollout plan we may need to switch to API tokens
with a manual paste flow, or a private OAuth registration. Treat the OAuth
client as a swappable provider.

## Working in this repo

- Prefer **editing** existing files; new files only when the structure demands
  it.
- Make changes scoped to what's asked — no opportunistic refactors, comment
  cleanups, or speculative abstractions.
- After non-trivial edits, run `npm run typecheck` and (if UI changed)
  `npm run dev` to verify the page still renders.
- This project is **AGPL-3.0**. Any code we add stays under the same license.

/**
 * GitHub helpers: OAuth (user sign-in), webhook verification, and REST stubs.
 *
 * Identity uses GitHub's OAuth user-authorization flow on a single GitHub App
 * that also handles webhooks. Webhook signatures are HMAC-SHA256 over the raw
 * request body, prefixed with "sha256=":
 * https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries
 */

export const GITHUB_AUTHORIZE_URL = "https://github.com/login/oauth/authorize";
export const GITHUB_TOKEN_URL = "https://github.com/login/oauth/access_token";
export const GITHUB_API_BASE = "https://api.github.com";
export const GITHUB_OAUTH_SCOPES = ["read:user", "user:email"];

const USER_AGENT = "gust-platform";

export interface GitHubPushEvent {
  ref: string; // e.g. "refs/heads/main"
  repository: { full_name: string; default_branch: string };
  head_commit: { id: string; message: string; url: string } | null;
  pusher: { name: string; email: string };
}

export interface GitHubViewer {
  id: number;
  login: string;
  name: string | null;
  email: string;
}

interface GitHubUserResponse {
  id: number;
  login: string;
  name: string | null;
  email: string | null;
}

interface GitHubEmailEntry {
  email: string;
  primary: boolean;
  verified: boolean;
}

interface GitHubTokenResponse {
  access_token?: string;
  token_type?: string;
  scope?: string;
  error?: string;
  error_description?: string;
}

// --- OAuth (identity) ---

export function buildAuthorizeUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const url = new URL(GITHUB_AUTHORIZE_URL);
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("scope", GITHUB_OAUTH_SCOPES.join(" "));
  url.searchParams.set("state", params.state);
  url.searchParams.set("allow_signup", "true");
  return url.toString();
}

export async function exchangeCode(params: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}): Promise<string> {
  const res = await fetch(GITHUB_TOKEN_URL, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/x-www-form-urlencoded",
      "user-agent": USER_AGENT,
    },
    body: new URLSearchParams({
      client_id: params.clientId,
      client_secret: params.clientSecret,
      code: params.code,
      redirect_uri: params.redirectUri,
    }),
  });
  if (!res.ok) {
    throw new Error(`GitHub token exchange failed (${res.status})`);
  }
  const json = (await res.json()) as GitHubTokenResponse;
  if (!json.access_token) {
    throw new Error(
      `GitHub token exchange returned no access_token: ${json.error_description ?? json.error ?? "unknown"}`,
    );
  }
  return json.access_token;
}

export async function getViewer(accessToken: string): Promise<GitHubViewer> {
  const headers = {
    accept: "application/vnd.github+json",
    authorization: `Bearer ${accessToken}`,
    "user-agent": USER_AGENT,
    "x-github-api-version": "2022-11-28",
  };

  const userRes = await fetch(`${GITHUB_API_BASE}/user`, { headers });
  if (!userRes.ok) {
    throw new Error(`GitHub /user failed (${userRes.status})`);
  }
  const user = (await userRes.json()) as GitHubUserResponse;

  let email = user.email;
  if (!email) {
    const emailsRes = await fetch(`${GITHUB_API_BASE}/user/emails`, { headers });
    if (emailsRes.ok) {
      const emails = (await emailsRes.json()) as GitHubEmailEntry[];
      email =
        emails.find((e) => e.primary && e.verified)?.email ??
        emails.find((e) => e.verified)?.email ??
        null;
    }
  }
  if (!email) {
    throw new Error("No verified email available on GitHub account");
  }

  return { id: user.id, login: user.login, name: user.name, email };
}

// --- Webhook verification (unchanged) ---

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  secret: string,
): Promise<boolean> {
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false;
  const provided = signatureHeader.slice("sha256=".length);

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody)),
  );
  return timingSafeEqual(bytesToHex(sig), provided);
}

export function isPushToBranch(
  event: GitHubPushEvent,
  branch: string,
): boolean {
  return event.ref === `refs/heads/${branch}`;
}

// --- REST stubs (used by the deploy pipeline later) ---

export async function downloadRepoTarball(_params: {
  repo: string;
  ref: string;
  installationToken: string;
}): Promise<ArrayBuffer> {
  throw new Error("downloadRepoTarball not implemented yet");
}

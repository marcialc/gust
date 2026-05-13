/**
 * Cloudflare API client.
 *
 * OAuth flow:
 *   1. Redirect user to CLOUDFLARE_AUTH_URL with our client_id, scopes, and state.
 *   2. Cloudflare redirects back to /auth/callback with `code`.
 *   3. Exchange the code for an access + refresh token at CLOUDFLARE_TOKEN_URL.
 *
 * The OAuth-token-bearer client below is also used at deploy time to upload
 * worker scripts and create D1/R2 resources in the user's account.
 */

export const CLOUDFLARE_AUTH_URL = "https://dash.cloudflare.com/oauth2/auth";
export const CLOUDFLARE_TOKEN_URL = "https://dash.cloudflare.com/oauth2/token";
export const CLOUDFLARE_API_BASE = "https://api.cloudflare.com/client/v4";

export const OAUTH_SCOPES = [
  "account:read",
  "user:read",
  "workers:write",
  "d1:write",
  "r2:write",
  "offline_access",
];

export interface OAuthTokenResponse {
  access_token: string;
  refresh_token?: string;
  token_type: string;
  expires_in: number;
  scope: string;
}

export interface CloudflareUser {
  id: string;
  email: string;
  first_name?: string;
  last_name?: string;
}

export interface CloudflareAccount {
  id: string;
  name: string;
}

export function buildAuthorizationUrl(params: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const url = new URL(CLOUDFLARE_AUTH_URL);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("scope", OAUTH_SCOPES.join(" "));
  url.searchParams.set("state", params.state);
  return url.toString();
}

export async function exchangeCodeForToken(params: {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}): Promise<OAuthTokenResponse> {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: params.code,
    client_id: params.clientId,
    client_secret: params.clientSecret,
    redirect_uri: params.redirectUri,
  });
  const res = await fetch(CLOUDFLARE_TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Cloudflare token exchange failed (${res.status}): ${text}`);
  }
  return (await res.json()) as OAuthTokenResponse;
}

export async function refreshAccessToken(params: {
  refreshToken: string;
  clientId: string;
  clientSecret: string;
}): Promise<OAuthTokenResponse> {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: params.refreshToken,
    client_id: params.clientId,
    client_secret: params.clientSecret,
  });
  const res = await fetch(CLOUDFLARE_TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`Cloudflare token refresh failed (${res.status}): ${text}`);
  }
  return (await res.json()) as OAuthTokenResponse;
}

async function cfFetch<T>(
  path: string,
  accessToken: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(`${CLOUDFLARE_API_BASE}${path}`, {
    ...init,
    headers: {
      authorization: `Bearer ${accessToken}`,
      "content-type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const json = (await res.json()) as { success: boolean; result?: T; errors?: unknown };
  if (!res.ok || !json.success) {
    throw new Error(
      `Cloudflare API ${res.status}: ${JSON.stringify(json.errors ?? json)}`,
    );
  }
  return json.result as T;
}

export async function getCurrentUser(accessToken: string): Promise<CloudflareUser> {
  return cfFetch<CloudflareUser>("/user", accessToken);
}

export async function listAccounts(accessToken: string): Promise<CloudflareAccount[]> {
  return cfFetch<CloudflareAccount[]>("/accounts", accessToken);
}

// --- Deployment helpers (stubs, wired up after auth flow is verified) ---

export interface UploadWorkerParams {
  accountId: string;
  workerName: string;
  scriptBody: string;
  assetsManifest?: Record<string, string>;
}

export async function uploadWorker(
  _accessToken: string,
  _params: UploadWorkerParams,
): Promise<{ id: string }> {
  throw new Error("uploadWorker not implemented yet");
}

export async function createD1Database(
  _accessToken: string,
  _params: { accountId: string; name: string },
): Promise<{ uuid: string; name: string }> {
  throw new Error("createD1Database not implemented yet");
}

export async function createR2Bucket(
  _accessToken: string,
  _params: { accountId: string; name: string },
): Promise<{ name: string }> {
  throw new Error("createR2Bucket not implemented yet");
}

export async function setWorkerSecret(
  _accessToken: string,
  _params: {
    accountId: string;
    workerName: string;
    name: string;
    text: string;
  },
): Promise<void> {
  throw new Error("setWorkerSecret not implemented yet");
}

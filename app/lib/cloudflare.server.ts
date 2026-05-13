/**
 * Cloudflare API client.
 *
 * Identity no longer uses Cloudflare OAuth (Cloudflare doesn't offer a public
 * OAuth identity provider for third-party apps). User sign-in is GitHub OAuth;
 * see app/lib/github.server.ts.
 *
 * The helpers below talk to the Cloudflare API on behalf of *Gust's own*
 * account — they'll be wired up when the deploy pipeline lands, dispatching
 * user code into a Workers for Platforms namespace owned by Gust rather than
 * the end-user's account.
 */

export const CLOUDFLARE_API_BASE = "https://api.cloudflare.com/client/v4";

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
  const json = (await res.json()) as {
    success: boolean;
    result?: T;
    errors?: unknown;
  };
  if (!res.ok || !json.success) {
    throw new Error(
      `Cloudflare API ${res.status}: ${JSON.stringify(json.errors ?? json)}`,
    );
  }
  return json.result as T;
}

// --- Deployment helpers (stubs; wired up alongside Workers for Platforms) ---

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
  // Reserved against the cfFetch helper to keep it referenced until the
  // deploy pipeline lands.
  void cfFetch;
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

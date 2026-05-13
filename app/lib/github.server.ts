/**
 * GitHub helpers: webhook verification + light REST wrappers.
 *
 * Webhook signatures are HMAC-SHA256 over the raw request body, prefixed with
 * "sha256=". See https://docs.github.com/en/webhooks/using-webhooks/validating-webhook-deliveries
 */

export interface GitHubPushEvent {
  ref: string; // e.g. "refs/heads/main"
  repository: { full_name: string; default_branch: string };
  head_commit: { id: string; message: string; url: string } | null;
  pusher: { name: string; email: string };
}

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

// --- REST stubs ---

export async function downloadRepoTarball(_params: {
  repo: string;
  ref: string;
  installationToken: string;
}): Promise<ArrayBuffer> {
  throw new Error("downloadRepoTarball not implemented yet");
}

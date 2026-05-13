import {
  createWorkersKVSessionStorage,
  createCookie,
  redirect,
  type AppLoadContext,
} from "@remix-run/cloudflare";

import { decryptToken, encryptToken } from "~/lib/crypto.server";

export interface SessionData {
  userId: string;
  oauthState?: string;
}

export interface AppUser {
  id: string;
  cloudflare_account_id: string;
  email: string;
  name: string | null;
  encrypted_access_token: string;
  encrypted_refresh_token: string | null;
  created_at: number;
}

function getSessionStorage(context: AppLoadContext) {
  const env = context.cloudflare.env;
  if (!env.SESSION_SECRET) {
    throw new Error("SESSION_SECRET is not configured");
  }
  if (!env.SESSIONS) {
    throw new Error("SESSIONS KV namespace is not bound");
  }

  const cookie = createCookie("__gust_session", {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secrets: [env.SESSION_SECRET],
    secure: env.APP_URL?.startsWith("https://") ?? false,
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });

  return createWorkersKVSessionStorage<SessionData, SessionData>({
    kv: env.SESSIONS,
    cookie,
  });
}

export async function getSession(request: Request, context: AppLoadContext) {
  const storage = getSessionStorage(context);
  return storage.getSession(request.headers.get("Cookie"));
}

export async function commitSession(
  context: AppLoadContext,
  session: Awaited<ReturnType<typeof getSession>>,
) {
  const storage = getSessionStorage(context);
  return storage.commitSession(session);
}

export async function destroySession(
  context: AppLoadContext,
  session: Awaited<ReturnType<typeof getSession>>,
) {
  const storage = getSessionStorage(context);
  return storage.destroySession(session);
}

/**
 * Loader/action helper: returns the signed-in user or redirects to "/".
 */
export async function requireUser(
  request: Request,
  context: AppLoadContext,
): Promise<AppUser> {
  const session = await getSession(request, context);
  const userId = session.get("userId");
  if (!userId) {
    throw redirect("/");
  }

  const env = context.cloudflare.env;
  const user = await env.DB.prepare(
    "SELECT id, cloudflare_account_id, email, name, encrypted_access_token, encrypted_refresh_token, created_at FROM users WHERE id = ?",
  )
    .bind(userId)
    .first<AppUser>();

  if (!user) {
    throw redirect("/");
  }

  return user;
}

/**
 * Returns the decrypted Cloudflare access token for the given user. Use only
 * server-side and never leak this value to the client.
 */
export async function getCloudflareAccessToken(
  context: AppLoadContext,
  user: AppUser,
): Promise<string> {
  const key = context.cloudflare.env.ENCRYPTION_KEY;
  if (!key) throw new Error("ENCRYPTION_KEY is not configured");
  return decryptToken(user.encrypted_access_token, key);
}

export { encryptToken, decryptToken };

import {
  createWorkersKVSessionStorage,
  createCookie,
  redirect,
  type AppLoadContext,
} from "@remix-run/cloudflare";

export interface SessionData {
  userId: string;
  oauthState?: string;
}

export interface AppUser {
  id: string;
  github_user_id: string;
  github_username: string | null;
  email: string;
  name: string | null;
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
    "SELECT id, github_user_id, github_username, email, name, created_at FROM users WHERE id = ?",
  )
    .bind(userId)
    .first<AppUser>();

  if (!user) {
    throw redirect("/");
  }

  return user;
}

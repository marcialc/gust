import { redirect, type LoaderFunctionArgs } from "@remix-run/cloudflare";

import {
  commitSession,
  destroySession,
  encryptToken,
  getSession,
} from "~/lib/auth.server";
import {
  exchangeCodeForToken,
  getCurrentUser,
  listAccounts,
} from "~/lib/cloudflare.server";

export async function loader({ request, context }: LoaderFunctionArgs) {
  const env = context.cloudflare.env;
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const error = url.searchParams.get("error");

  if (error) {
    return redirect(`/?error=${encodeURIComponent(error)}`);
  }
  if (!code || !state) {
    return redirect("/?error=missing_code");
  }

  const session = await getSession(request, context);
  const expectedState = session.get("oauthState");
  if (!expectedState || expectedState !== state) {
    return redirect("/?error=state_mismatch", {
      headers: { "Set-Cookie": await destroySession(context, session) },
    });
  }
  session.unset("oauthState");

  if (!env.CLOUDFLARE_CLIENT_ID || !env.CLOUDFLARE_CLIENT_SECRET) {
    throw new Response("Cloudflare OAuth is not configured", { status: 500 });
  }
  if (!env.ENCRYPTION_KEY) {
    throw new Response("ENCRYPTION_KEY is not configured", { status: 500 });
  }

  const appUrl = env.APP_URL ?? url.origin;
  const tokens = await exchangeCodeForToken({
    code,
    clientId: env.CLOUDFLARE_CLIENT_ID,
    clientSecret: env.CLOUDFLARE_CLIENT_SECRET,
    redirectUri: `${appUrl}/auth/callback`,
  });

  const [cfUser, accounts] = await Promise.all([
    getCurrentUser(tokens.access_token),
    listAccounts(tokens.access_token),
  ]);
  const primaryAccount = accounts[0];
  if (!primaryAccount) {
    return redirect("/?error=no_account");
  }

  const encryptedAccess = await encryptToken(tokens.access_token, env.ENCRYPTION_KEY);
  const encryptedRefresh = tokens.refresh_token
    ? await encryptToken(tokens.refresh_token, env.ENCRYPTION_KEY)
    : null;

  const fullName = [cfUser.first_name, cfUser.last_name]
    .filter(Boolean)
    .join(" ")
    .trim() || null;

  // Upsert user row keyed by cloudflare_account_id.
  const existing = await env.DB.prepare(
    "SELECT id FROM users WHERE cloudflare_account_id = ?",
  )
    .bind(primaryAccount.id)
    .first<{ id: string }>();

  let userId: string;
  if (existing) {
    userId = existing.id;
    await env.DB.prepare(
      "UPDATE users SET email = ?, name = ?, encrypted_access_token = ?, encrypted_refresh_token = ? WHERE id = ?",
    )
      .bind(cfUser.email, fullName, encryptedAccess, encryptedRefresh, userId)
      .run();
  } else {
    userId = crypto.randomUUID();
    await env.DB.prepare(
      `INSERT INTO users (id, cloudflare_account_id, email, name, encrypted_access_token, encrypted_refresh_token)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
      .bind(
        userId,
        primaryAccount.id,
        cfUser.email,
        fullName,
        encryptedAccess,
        encryptedRefresh,
      )
      .run();
  }

  session.set("userId", userId);
  return redirect("/dashboard", {
    headers: { "Set-Cookie": await commitSession(context, session) },
  });
}

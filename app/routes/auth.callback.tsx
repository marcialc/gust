import { redirect, type LoaderFunctionArgs } from "@remix-run/cloudflare";

import {
  commitSession,
  destroySession,
  getSession,
} from "~/lib/auth.server";
import { exchangeCode, getViewer } from "~/lib/github.server";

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

  if (!env.GITHUB_OAUTH_CLIENT_ID || !env.GITHUB_OAUTH_CLIENT_SECRET) {
    throw new Response("GitHub OAuth is not configured", { status: 500 });
  }

  const appUrl = env.APP_URL ?? url.origin;
  const accessToken = await exchangeCode({
    code,
    clientId: env.GITHUB_OAUTH_CLIENT_ID,
    clientSecret: env.GITHUB_OAUTH_CLIENT_SECRET,
    redirectUri: `${appUrl}/auth/callback`,
  });

  const viewer = await getViewer(accessToken);
  const githubUserId = String(viewer.id);

  const existing = await env.DB.prepare(
    "SELECT id FROM users WHERE github_user_id = ?",
  )
    .bind(githubUserId)
    .first<{ id: string }>();

  let userId: string;
  if (existing) {
    userId = existing.id;
    await env.DB.prepare(
      "UPDATE users SET email = ?, name = ?, github_username = ? WHERE id = ?",
    )
      .bind(viewer.email, viewer.name, viewer.login, userId)
      .run();
  } else {
    userId = crypto.randomUUID();
    await env.DB.prepare(
      `INSERT INTO users (id, github_user_id, github_username, email, name)
       VALUES (?, ?, ?, ?, ?)`,
    )
      .bind(userId, githubUserId, viewer.login, viewer.email, viewer.name)
      .run();
  }

  session.set("userId", userId);
  return redirect("/dashboard", {
    headers: { "Set-Cookie": await commitSession(context, session) },
  });
}

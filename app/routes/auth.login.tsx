import { redirect, type ActionFunctionArgs } from "@remix-run/cloudflare";

import { commitSession, getSession } from "~/lib/auth.server";
import { buildAuthorizationUrl } from "~/lib/cloudflare.server";

function randomState(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function action({ request, context }: ActionFunctionArgs) {
  const env = context.cloudflare.env;
  if (!env.CLOUDFLARE_CLIENT_ID) {
    throw new Response("Cloudflare OAuth is not configured", { status: 500 });
  }

  const appUrl = env.APP_URL ?? new URL(request.url).origin;
  const redirectUri = `${appUrl}/auth/callback`;
  const state = randomState();

  const session = await getSession(request, context);
  session.set("oauthState", state);

  const authorizeUrl = buildAuthorizationUrl({
    clientId: env.CLOUDFLARE_CLIENT_ID,
    redirectUri,
    state,
  });

  return redirect(authorizeUrl, {
    headers: {
      "Set-Cookie": await commitSession(context, session),
    },
  });
}

export async function loader() {
  throw redirect("/");
}

import { redirect, type ActionFunctionArgs } from "@remix-run/cloudflare";

import { destroySession, getSession } from "~/lib/auth.server";

export async function action({ request, context }: ActionFunctionArgs) {
  const session = await getSession(request, context);
  return redirect("/", {
    headers: { "Set-Cookie": await destroySession(context, session) },
  });
}

export async function loader() {
  throw redirect("/");
}

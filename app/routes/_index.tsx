import { redirect, type LoaderFunctionArgs, type MetaFunction } from "@remix-run/cloudflare";
import { Form, useLoaderData } from "@remix-run/react";

import { Button } from "~/components/ui/Button";
import { getSession } from "~/lib/auth.server";

export const meta: MetaFunction = () => [
  { title: "Gust — deploy your app in one click" },
  {
    name: "description",
    content:
      "Push to GitHub, get a live URL on your own Cloudflare account. No DevOps required.",
  },
];

export async function loader({ request, context }: LoaderFunctionArgs) {
  const session = await getSession(request, context);
  if (session.get("userId")) {
    throw redirect("/dashboard");
  }
  return { ready: true };
}

export default function Landing() {
  useLoaderData<typeof loader>();
  return (
    <main className="flex min-h-screen flex-col">
      <header className="container flex items-center justify-between py-6">
        <div className="flex items-center gap-2 text-lg font-semibold tracking-tight">
          <span
            aria-hidden
            className="inline-block h-6 w-6 rounded-md bg-primary"
          />
          Gust
        </div>
        <Form action="/auth/login" method="post">
          <Button variant="ghost" size="sm">
            Sign in
          </Button>
        </Form>
      </header>

      <section className="container flex flex-1 flex-col items-center justify-center gap-8 py-24 text-center">
        <h1 className="max-w-2xl text-balance text-5xl font-bold tracking-tight sm:text-6xl">
          Deploy your app in one click.
        </h1>
        <p className="max-w-xl text-balance text-lg text-muted-foreground">
          Push to GitHub, and Gust takes care of the rest. Your app lives on
          your own infrastructure — you stay in control, we handle the messy
          parts.
        </p>
        <Form action="/auth/login" method="post">
          <Button size="lg" type="submit">
            Login with Cloudflare
          </Button>
        </Form>
        <p className="text-xs text-muted-foreground">
          We&rsquo;ll never deploy anything without your permission.
        </p>
      </section>
    </main>
  );
}

import { type LoaderFunctionArgs, type MetaFunction } from "@remix-run/cloudflare";
import { useLoaderData } from "@remix-run/react";

import { Navbar } from "~/components/Navbar";
import { Button } from "~/components/ui/Button";
import { requireUser } from "~/lib/auth.server";

export const meta: MetaFunction = () => [{ title: "Connect a repo · Gust" }];

export async function loader({ request, context }: LoaderFunctionArgs) {
  const user = await requireUser(request, context);
  return { user: { email: user.email, name: user.name } };
}

export default function NewProject() {
  const { user } = useLoaderData<typeof loader>();
  return (
    <div className="min-h-screen bg-muted/40">
      <Navbar user={user} />
      <main className="container max-w-2xl py-10">
        <h1 className="text-2xl font-semibold tracking-tight">
          Connect a GitHub repo
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          We&rsquo;ll watch the repo for pushes and deploy each commit to your
          Cloudflare account.
        </p>
        <div className="mt-8 rounded-lg border border-dashed border-border bg-background p-10 text-center">
          <p className="text-sm text-muted-foreground">
            GitHub App installation flow will go here.
          </p>
          <Button className="mt-6" disabled>
            Install GitHub App
          </Button>
        </div>
      </main>
    </div>
  );
}

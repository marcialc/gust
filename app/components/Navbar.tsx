import { Form, Link } from "@remix-run/react";

import { Button } from "~/components/ui/Button";

interface NavbarProps {
  user: { email: string; name: string | null };
}

export function Navbar({ user }: NavbarProps) {
  return (
    <header className="border-b border-border bg-background">
      <div className="container flex h-14 items-center justify-between">
        <Link
          to="/dashboard"
          className="flex items-center gap-2 text-base font-semibold tracking-tight"
        >
          <span
            aria-hidden
            className="inline-block h-5 w-5 rounded-md bg-primary"
          />
          Gust
        </Link>
        <div className="flex items-center gap-3 text-sm">
          <span className="text-muted-foreground">
            {user.name ?? user.email}
          </span>
          <Form action="/auth/logout" method="post">
            <Button variant="ghost" size="sm" type="submit">
              Sign out
            </Button>
          </Form>
        </div>
      </div>
    </header>
  );
}

import { type LoaderFunctionArgs, type MetaFunction } from "@remix-run/cloudflare";
import { Link, useLoaderData } from "@remix-run/react";

import { Navbar } from "~/components/Navbar";
import { ProjectCard, type ProjectCardData } from "~/components/ProjectCard";
import { Button } from "~/components/ui/Button";
import { requireUser } from "~/lib/auth.server";

export const meta: MetaFunction = () => [{ title: "Your apps · Gust" }];

interface ProjectRow {
  id: string;
  name: string;
  github_repo: string;
  worker_name: string;
  custom_domain: string | null;
  last_deployed_at: number | null;
  last_deploy_url: string | null;
}

export async function loader({ request, context }: LoaderFunctionArgs) {
  const user = await requireUser(request, context);
  const env = context.cloudflare.env;

  const result = await env.DB.prepare(
    `SELECT
       p.id, p.name, p.github_repo, p.worker_name, p.custom_domain,
       (SELECT MAX(d.finished_at) FROM deployments d
          WHERE d.project_id = p.id AND d.status = 'success') AS last_deployed_at,
       (SELECT d.deploy_url FROM deployments d
          WHERE d.project_id = p.id AND d.status = 'success'
          ORDER BY d.finished_at DESC LIMIT 1) AS last_deploy_url
     FROM projects p
     WHERE p.user_id = ?
     ORDER BY p.created_at DESC`,
  )
    .bind(user.id)
    .all<ProjectRow>();

  const projects: ProjectCardData[] = (result.results ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    github_repo: row.github_repo,
    last_deployed_at: row.last_deployed_at,
    live_url:
      row.custom_domain != null
        ? `https://${row.custom_domain}`
        : row.last_deploy_url,
  }));

  return {
    user: { email: user.email, name: user.name },
    projects,
  };
}

export default function Dashboard() {
  const { user, projects } = useLoaderData<typeof loader>();
  return (
    <div className="min-h-screen bg-muted/40">
      <Navbar user={user} />
      <main className="container py-10">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Your apps</h1>
            <p className="text-sm text-muted-foreground">
              Push to GitHub, get a live URL.
            </p>
          </div>
          <Link to="/projects/new">
            <Button>Connect a repo</Button>
          </Link>
        </div>
        {projects.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border bg-background p-12 text-center">
            <h2 className="text-lg font-medium">No apps yet</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Connect a GitHub repo and Gust will deploy it on every push.
            </p>
            <Link to="/projects/new" className="mt-6 inline-block">
              <Button>Connect a repo</Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

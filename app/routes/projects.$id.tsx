import {
  type LoaderFunctionArgs,
  type MetaFunction,
  redirect,
} from "@remix-run/cloudflare";
import { useLoaderData } from "@remix-run/react";

import { Navbar } from "~/components/Navbar";
import {
  DeployStatus,
  type DeployStatusValue,
} from "~/components/DeployStatus";
import { requireUser } from "~/lib/auth.server";

export const meta: MetaFunction<typeof loader> = ({ data }) => [
  { title: data ? `${data.project.name} · Gust` : "Project · Gust" },
];

interface ProjectRow {
  id: string;
  name: string;
  github_repo: string;
  github_branch: string;
  worker_name: string;
  custom_domain: string | null;
  created_at: number;
}

interface DeploymentRow {
  id: string;
  status: DeployStatusValue;
  commit_sha: string | null;
  commit_message: string | null;
  deploy_url: string | null;
  created_at: number;
  finished_at: number | null;
}

export async function loader({ request, context, params }: LoaderFunctionArgs) {
  const user = await requireUser(request, context);
  const env = context.cloudflare.env;
  const id = params.id;
  if (!id) throw redirect("/dashboard");

  const project = await env.DB.prepare(
    `SELECT id, name, github_repo, github_branch, worker_name, custom_domain, created_at
     FROM projects WHERE id = ? AND user_id = ?`,
  )
    .bind(id, user.id)
    .first<ProjectRow>();

  if (!project) throw redirect("/dashboard");

  const deployments = await env.DB.prepare(
    `SELECT id, status, commit_sha, commit_message, deploy_url, created_at, finished_at
     FROM deployments
     WHERE project_id = ?
     ORDER BY created_at DESC
     LIMIT 50`,
  )
    .bind(id)
    .all<DeploymentRow>();

  return {
    user: { email: user.email, name: user.name },
    project,
    deployments: deployments.results ?? [],
  };
}

function formatTime(seconds: number | null): string {
  if (!seconds) return "—";
  return new Date(seconds * 1000).toLocaleString();
}

export default function ProjectDetail() {
  const { user, project, deployments } = useLoaderData<typeof loader>();
  return (
    <div className="min-h-screen bg-muted/40">
      <Navbar user={user} />
      <main className="container max-w-4xl py-10">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              {project.name}
            </h1>
            <p className="text-sm text-muted-foreground">
              {project.github_repo} · {project.github_branch}
            </p>
          </div>
        </div>

        <section className="mt-8">
          <h2 className="text-sm font-medium text-muted-foreground">
            Deploy history
          </h2>
          {deployments.length === 0 ? (
            <p className="mt-4 rounded-lg border border-dashed border-border bg-background p-8 text-center text-sm text-muted-foreground">
              No deploys yet. Push to {project.github_branch} to start one.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-border rounded-lg border border-border bg-background">
              {deployments.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-4 p-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-3">
                      <DeployStatus status={d.status} />
                      <span className="truncate text-sm font-medium">
                        {d.commit_message ?? "(no commit message)"}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {d.commit_sha?.slice(0, 7) ?? "—"} · {formatTime(d.created_at)}
                    </p>
                  </div>
                  {d.deploy_url ? (
                    <a
                      href={d.deploy_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      View
                    </a>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}

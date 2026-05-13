import { Link } from "@remix-run/react";

import { Button } from "~/components/ui/Button";

export interface ProjectCardData {
  id: string;
  name: string;
  github_repo: string;
  last_deployed_at: number | null;
  live_url: string | null;
}

function formatRelative(seconds: number | null): string {
  if (!seconds) return "Never deployed";
  const diff = Math.floor(Date.now() / 1000) - seconds;
  if (diff < 60) return "Just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}

export function ProjectCard({ project }: { project: ProjectCardData }) {
  return (
    <article className="flex flex-col gap-4 rounded-lg border border-border bg-background p-5 shadow-sm transition hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Link
            to={`/projects/${project.id}`}
            className="text-base font-semibold hover:underline"
          >
            {project.name}
          </Link>
          <p className="text-xs text-muted-foreground">{project.github_repo}</p>
        </div>
        {project.live_url ? (
          <a href={project.live_url} target="_blank" rel="noreferrer">
            <Button size="sm">Visit</Button>
          </a>
        ) : (
          <Button size="sm" disabled>
            Not deployed
          </Button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        Last deploy {formatRelative(project.last_deployed_at)}
      </p>
    </article>
  );
}

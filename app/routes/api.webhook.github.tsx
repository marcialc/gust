import { json, type ActionFunctionArgs } from "@remix-run/cloudflare";

import {
  type GitHubPushEvent,
  isPushToBranch,
  verifyWebhookSignature,
} from "~/lib/github.server";

interface ProjectRow {
  id: string;
  github_branch: string;
}

export async function action({ request, context }: ActionFunctionArgs) {
  const env = context.cloudflare.env;
  if (!env.GITHUB_WEBHOOK_SECRET) {
    return json({ error: "Webhook secret not configured" }, { status: 500 });
  }

  const eventType = request.headers.get("X-GitHub-Event");
  const signature = request.headers.get("X-Hub-Signature-256");
  const rawBody = await request.text();

  const valid = await verifyWebhookSignature(
    rawBody,
    signature,
    env.GITHUB_WEBHOOK_SECRET,
  );
  if (!valid) {
    return json({ error: "invalid signature" }, { status: 401 });
  }

  if (eventType === "ping") return json({ ok: true });
  if (eventType !== "push") return json({ ok: true, ignored: eventType });

  const payload = JSON.parse(rawBody) as GitHubPushEvent;

  const project = await env.DB.prepare(
    "SELECT id, github_branch FROM projects WHERE github_repo = ?",
  )
    .bind(payload.repository.full_name)
    .first<ProjectRow>();

  if (!project) return json({ ok: true, ignored: "unknown_repo" });
  if (!isPushToBranch(payload, project.github_branch)) {
    return json({ ok: true, ignored: "branch_mismatch" });
  }

  const deploymentId = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO deployments (id, project_id, status, commit_sha, commit_message)
     VALUES (?, ?, 'building', ?, ?)`,
  )
    .bind(
      deploymentId,
      project.id,
      payload.head_commit?.id ?? null,
      payload.head_commit?.message ?? null,
    )
    .run();

  // TODO: kick off the build pipeline (build.server.ts) here.
  // Either use ctx.waitUntil(...) or hand off to a queue/durable object.

  return json({ ok: true, deploymentId });
}

export async function loader() {
  return new Response("Method not allowed", { status: 405 });
}

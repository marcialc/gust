/**
 * Build orchestration: runs the project's build command on a fetched tarball
 * and produces a worker script + static assets manifest ready to upload.
 *
 * Concrete implementation will live on a Container-backed Worker or a
 * separate build runner — leaving an interface for now.
 */

export interface BuildInput {
  projectId: string;
  deploymentId: string;
  buildCommand: string;
  outputDir: string;
  envVars: Record<string, string>;
  tarball: ArrayBuffer;
}

export interface BuildResult {
  workerScript: string;
  assets: Record<string, string>;
  log: string;
}

export async function runBuild(_input: BuildInput): Promise<BuildResult> {
  throw new Error("runBuild not implemented yet — wiring this up next");
}

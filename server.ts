import { createRequestHandler, type ServerBuild } from "@remix-run/cloudflare";

export default {
  async fetch(request, env, ctx) {
    // @ts-expect-error — virtual module provided by remix vite:build at build time
    const build = (await import("virtual:remix/server-build")) as ServerBuild;
    const handler = createRequestHandler(build, import.meta.env.MODE);
    return handler(request, {
      // The Workers global types ship slightly different shapes than the
      // PlatformProxy-derived AppLoadContext — cast at the boundary.
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      cloudflare: { env, ctx, cf: request.cf, caches } as any,
    });
  },
} satisfies ExportedHandler<Env>;

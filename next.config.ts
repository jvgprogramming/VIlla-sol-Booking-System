import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    ...(process.env.VILLA_THREADED_BUILD === "1" ? { turbopackPluginRuntimeStrategy: "forceWorkerThreads" as const } : {}),
    serverActions: { bodySizeLimit: "3mb" },
    agentFeedback: true,
  },
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

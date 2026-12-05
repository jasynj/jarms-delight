import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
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
  // The homepage (deals, services, events) isn't built yet, so "/" sends
  // visitors to the menu. permanent: false = a temporary (307) redirect, so
  // browsers don't remember it once the real homepage exists.
  async redirects() {
    return [{ source: "/", destination: "/menu", permanent: false }];
  },
};

export default nextConfig;

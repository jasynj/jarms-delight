import type { NextConfig } from "next";

// Menu photos live in our Supabase Storage bucket "menu-photos" (public read).
const supabaseHost = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname : null;

const nextConfig: NextConfig = {
  /* config options here */
  experimental: {
    agentFeedback: true,
    // Owner photo uploads. The browser shrinks photos first, so real uploads
    // are well under 1 MB; this only lets the server give a clear "too big"
    // message instead of a generic error. (Vercel itself caps requests at 4.5 MB.)
    serverActions: { bodySizeLimit: "6mb" },
  },
  images: {
    remotePatterns: supabaseHost
      ? [{ protocol: "https", hostname: supabaseHost, pathname: "/storage/v1/object/public/menu-photos/**" }]
      : [],
  },
  // Test site (anything but Vercel production): also say "don't index" in a
  // header, which covers files and API responses that have no <meta> tag.
  async headers() {
    if (process.env.VERCEL_ENV === "production") return [];
    return [{ source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] }];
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

import type { NextConfig } from "next";

// GitHub Pages build: static export, served under /pqc-web.
// Set GH_PAGES=true to build the static demo (API routes are excluded
// by scripts/export-pages.sh since Pages cannot run server code).
const isPages = process.env.GH_PAGES === "true";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  ...(isPages
    ? {
        output: "export" as const,
        basePath: "/pqc-web",
        images: { unoptimized: true },
      }
    : {}),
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

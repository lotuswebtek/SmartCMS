import type { NextConfig } from "next";
import { loadEnv } from "./src/lib/env";
import { NOINDEX_HEADERS, SECURITY_HEADERS } from "./src/lib/security-headers";

loadEnv();

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    serverActions: {
      bodySizeLimit: "7mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [...SECURITY_HEADERS],
      },
      {
        source: "/dashboard/:path*",
        headers: [...NOINDEX_HEADERS],
      },
      {
        source: "/preview/:path*",
        headers: [...NOINDEX_HEADERS],
      },
      {
        source: "/admin/:path*",
        headers: [...NOINDEX_HEADERS],
      },
      {
        source: "/api/:path*",
        headers: [...NOINDEX_HEADERS],
      },
    ];
  },
};

export default nextConfig;

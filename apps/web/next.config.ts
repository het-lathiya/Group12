import type { NextConfig } from "next";

import { securityHeaders } from "./lib/security-headers";

const nextConfig: NextConfig = {
  /* config options here */
  // The production image runs .next/standalone (IMP-218, A1 §4.3).
  output: "standalone",
  // Responses do not name the framework (OWASP ASVS 14.3.3).
  poweredByHeader: false,
  async headers() {
    const dev = process.env.NODE_ENV !== "production";
    const headers = securityHeaders(
      process.env.NEXT_PUBLIC_SUPABASE_URL,
      process.env.NEXT_PUBLIC_API_BASE_URL,
      dev,
    );
    return [{ source: "/:path*", headers }];
  },
  // The root CLAUDE.md is the only instruction file; stop `next dev` from writing AGENTS.md.
  agentRules: false,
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

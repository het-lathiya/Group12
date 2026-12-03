import type { NextConfig } from "next";

import { securityHeaders } from "./lib/security-headers";

// The browser always calls same-origin /api/v1, so the API's CORS list is untouched:
// `next dev` proxies it with the rewrite below; on AWS, Amplify routes /api/* to API_ORIGIN.
const API_ORIGIN = process.env.API_ORIGIN || "http://localhost:8000";
const isStatic = process.env.STATIC_EXPORT === "1";

const nextConfig: NextConfig = isStatic
  ? { output: "export", trailingSlash: true, images: { unoptimized: true } }
  : {
      trailingSlash: true,
      images: { unoptimized: true },
      skipTrailingSlashRedirect: true,
      // Responses do not name the framework (OWASP ASVS 14.3.3).
      poweredByHeader: false,
      async headers() {
        const dev = process.env.NODE_ENV !== "production";
        return [{ source: "/:path*", headers: securityHeaders(process.env.NEXT_PUBLIC_SUPABASE_URL, dev) }];
      },
      async rewrites() {
        return [
          { source: "/api/:path*", destination: `${API_ORIGIN}/api/:path*` },
          // The deploy smoke reads <web origin>/health/ready, so the API's health routes pass through too.
          { source: "/health/:path*", destination: `${API_ORIGIN}/health/:path*` },
        ];
      },
    };

export default nextConfig;

import { describe, expect, it } from "vitest";

import {
  contentSecurityPolicy,
  originOf,
  securityHeaders,
} from "@/lib/security-headers";
import nextConfig from "@/next.config";

const SUPABASE = "https://abcd.supabase.co";
const API = "https://api.example.test/api/v1";

function directives(csp: string): Map<string, string> {
  return new Map(
    csp.split("; ").map((part) => {
      const [name, ...rest] = part.split(" ");
      return [name, rest.join(" ")];
    }),
  );
}

describe("security headers (OWASP ASVS 14.4)", () => {
  it("sends every header, with framing forbidden", () => {
    const byName = Object.fromEntries(
      securityHeaders(SUPABASE, API, false).map((h) => [h.key, h.value]),
    );
    expect(Object.keys(byName)).toEqual([
      "Content-Security-Policy",
      "Strict-Transport-Security",
      "X-Content-Type-Options",
      "X-Frame-Options",
      "Referrer-Policy",
      "Permissions-Policy",
      "Cross-Origin-Opener-Policy",
    ]);
    expect(byName["X-Frame-Options"]).toBe("DENY");
    expect(
      directives(byName["Content-Security-Policy"]).get("frame-ancestors"),
    ).toBe("'none'");
  });

  it("lets the browser reach the API origin, Supabase Auth and the map tiles only", () => {
    const csp = directives(contentSecurityPolicy(SUPABASE, API, false));
    expect(csp.get("connect-src")).toBe(
      `'self' https://api.example.test ${SUPABASE} https://tiles.openfreemap.org`,
    );
    expect(csp.get("script-src")).not.toContain("unsafe-eval");
    expect(csp.get("object-src")).toBe("'none'");
  });

  it("adds a relative API path as same origin and drops placeholders", () => {
    expect(originOf("/api/v1")).toBeNull();
    expect(originOf("<ANON_KEY from supabase status -o env>")).toBeNull();
    const csp = directives(contentSecurityPolicy("", "/api/v1", true));
    expect(csp.get("connect-src")).toBe("'self' https://tiles.openfreemap.org");
    expect(csp.get("script-src")).toContain("'unsafe-eval'");
  });

  it("is applied to every route by next.config and hides the framework name", async () => {
    expect(nextConfig.poweredByHeader).toBe(false);
    const rules = await nextConfig.headers!();
    expect(rules).toHaveLength(1);
    expect(rules[0].source).toBe("/:path*");
  });
});

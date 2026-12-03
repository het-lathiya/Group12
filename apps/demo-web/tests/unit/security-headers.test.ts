import { describe, expect, it } from "vitest";

import nextConfig from "@/next.config";
import { contentSecurityPolicy, originOf, securityHeaders } from "@/lib/security-headers";

const SUPABASE = "https://abcd.supabase.co";

function directives(csp: string): Map<string, string> {
  return new Map(csp.split("; ").map((part) => {
    const [name, ...rest] = part.split(" ");
    return [name, rest.join(" ")];
  }));
}

describe("security headers (OWASP ASVS 14.4)", () => {
  it("sends every header, with framing forbidden", () => {
    const names = securityHeaders(SUPABASE, false).map((h) => h.key);
    expect(names).toEqual([
      "Content-Security-Policy",
      "Strict-Transport-Security",
      "X-Content-Type-Options",
      "X-Frame-Options",
      "Referrer-Policy",
      "Permissions-Policy",
      "Cross-Origin-Opener-Policy",
    ]);
    const byName = Object.fromEntries(securityHeaders(SUPABASE, false).map((h) => [h.key, h.value]));
    expect(byName["X-Frame-Options"]).toBe("DENY");
    expect(byName["X-Content-Type-Options"]).toBe("nosniff");
    expect(byName["Strict-Transport-Security"]).toContain("max-age=31536000");
  });

  it("allows only what the app loads: same origin, Supabase Auth and the map tiles", () => {
    const csp = directives(contentSecurityPolicy(`${SUPABASE}/auth/v1`, false));
    expect(csp.get("connect-src")).toBe(`'self' ${SUPABASE} https://tiles.openfreemap.org`);
    expect(csp.get("frame-ancestors")).toBe("'none'");
    expect(csp.get("object-src")).toBe("'none'");
    expect(csp.get("base-uri")).toBe("'self'");
    expect(csp.get("font-src")).toContain("https://fonts.gstatic.com");
    expect(csp.get("img-src")).toContain("https:");
  });

  it("allows eval only under next dev", () => {
    expect(directives(contentSecurityPolicy(SUPABASE, false)).get("script-src")).not.toContain("unsafe-eval");
    expect(directives(contentSecurityPolicy(SUPABASE, true)).get("script-src")).toContain("'unsafe-eval'");
  });

  it("leaves a missing, placeholder or non-http Supabase URL out of connect-src", () => {
    for (const url of [undefined, "", "<project url>", "javascript:alert(1)", "not a url"]) {
      expect(originOf(url)).toBeNull();
      expect(directives(contentSecurityPolicy(url, false)).get("connect-src")).toBe("'self' https://tiles.openfreemap.org");
    }
  });

  it("is applied to every route by next.config and hides the framework name", async () => {
    expect(nextConfig.poweredByHeader).toBe(false);
    const rules = await nextConfig.headers!();
    expect(rules).toHaveLength(1);
    expect(rules[0].source).toBe("/:path*");
    expect(rules[0].headers.map((h) => h.key)).toContain("Content-Security-Policy");
  });
});

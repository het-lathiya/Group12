import { afterEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_AFTER_SIGN_IN, safeNextPath } from "@/lib/auth/redirect";

// The `next` parameter is never an open redirect (§7.2).
describe("safeNextPath", () => {
  it.each([
    ["/dashboard", "/dashboard"],
    ["/trips/abc/itinerary?day=2", "/trips/abc/itinerary?day=2"],
    ["/trips/abc#costs", "/trips/abc#costs"],
    ["/trips/abc//", "/trips/abc//"],
    ["/trips/../dashboard", "/dashboard"],
  ])("keeps the same-site path %s", (next, expected) => {
    expect(safeNextPath(next)).toBe(expected);
  });

  it.each([
    null,
    undefined,
    "",
    "dashboard",
    "trips/abc",
    "//same-site.invalid/trips",
    "//evil.example/path",
    "/\\evil.example",
    "/\\/evil.example",
    "https://evil.example/dashboard",
    "javascript:alert(1)",
    "/\tevil",
    " /dashboard",
  ])("falls back to /dashboard for %j", (next) => {
    expect(safeNextPath(next)).toBe(DEFAULT_AFTER_SIGN_IN);
  });
});

// Backstops behind the string checks: if URL parsing ever throws or lands off-site, fall back.
describe("safeNextPath URL backstops", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("falls back when URL parsing throws", () => {
    vi.stubGlobal(
      "URL",
      class {
        constructor() {
          throw new TypeError("bad url");
        }
      },
    );
    expect(safeNextPath("/trips")).toBe(DEFAULT_AFTER_SIGN_IN);
  });

  it("falls back when the parsed URL is on another origin", () => {
    vi.stubGlobal(
      "URL",
      class {
        origin = "https://evil.example";
      },
    );
    expect(safeNextPath("/trips")).toBe(DEFAULT_AFTER_SIGN_IN);
  });
});

import type { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const cookieJar = vi.hoisted(() => ({
  getAll: vi.fn(),
  set: vi.fn(),
}));
const exchangeCodeForSession = vi.hoisted(() => vi.fn());
const createServerClient = vi.hoisted(() =>
  vi.fn(
    (
      _url: string,
      _key: string,
      options: {
        cookies: {
          getAll: () => unknown;
          setAll: (
            cookies: { name: string; value: string; options: unknown }[],
          ) => void;
        };
      },
    ) => {
      options.cookies.getAll();
      options.cookies.setAll([
        { name: "sb", value: "tok", options: { path: "/" } },
      ]);
      return { auth: { exchangeCodeForSession } };
    },
  ),
);

vi.mock("next/headers", () => ({
  cookies: async () => cookieJar,
}));
vi.mock("@supabase/ssr", () => ({ createServerClient }));
vi.mock("@/lib/auth/supabase", () => ({
  supabaseConfig: () => ({
    url: "https://example.supabase.co",
    anonKey: "anon",
  }),
}));

import { GET } from "@/app/auth/callback/route";

function makeRequest(url: string): NextRequest {
  return { nextUrl: new URL(url) } as unknown as NextRequest;
}

describe("GET /auth/callback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cookieJar.getAll.mockReturnValue([]);
  });

  it("exchanges code, sets cookies, and redirects to safe next path", async () => {
    exchangeCodeForSession.mockResolvedValueOnce({ error: null });
    const res = await GET(
      makeRequest(
        "https://app.example.test/auth/callback?code=abc&next=%2Ftrips%2F1",
      ),
    );
    expect(exchangeCodeForSession).toHaveBeenCalledWith("abc");
    expect(cookieJar.getAll).toHaveBeenCalled();
    expect(cookieJar.set).toHaveBeenCalledWith("sb", "tok", { path: "/" });
    expect(res.headers.get("location")).toBe(
      "https://app.example.test/trips/1",
    );
  });

  it("redirects to /sign-in?error=confirmation when code exchange fails", async () => {
    exchangeCodeForSession.mockResolvedValueOnce({
      error: new Error("expired"),
    });
    const res = await GET(
      makeRequest("https://app.example.test/auth/callback?code=bad"),
    );
    expect(res.headers.get("location")).toBe(
      "https://app.example.test/sign-in?error=confirmation",
    );
  });

  it("redirects to /sign-in?error=confirmation when code is missing", async () => {
    const res = await GET(
      makeRequest("https://app.example.test/auth/callback"),
    );
    expect(createServerClient).not.toHaveBeenCalled();
    expect(res.headers.get("location")).toBe(
      "https://app.example.test/sign-in?error=confirmation",
    );
  });
});

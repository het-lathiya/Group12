import { afterEach, describe, expect, it, vi } from "vitest";

const createBrowserClient = vi.fn(() => ({ auth: {} }));
vi.mock("@supabase/ssr", () => ({ createBrowserClient }));

describe("supabase client helper", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    createBrowserClient.mockClear();
  });

  it("throws when NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY is missing", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    const { supabaseConfig, getSupabase } = await import("@/lib/auth/supabase");
    expect(() => supabaseConfig()).toThrow(
      /NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set/,
    );

    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    expect(() => getSupabase()).toThrow(
      /NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY must be set/,
    );
  });

  it("creates and caches the browser client once env vars are set", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
    const { getSupabase, supabaseConfig } = await import("@/lib/auth/supabase");

    expect(supabaseConfig()).toEqual({
      url: "https://example.supabase.co",
      anonKey: "anon-key",
    });

    const first = getSupabase();
    const second = getSupabase();
    expect(first).toBe(second);
    expect(createBrowserClient).toHaveBeenCalledTimes(1);
    expect(createBrowserClient).toHaveBeenCalledWith(
      "https://example.supabase.co",
      "anon-key",
    );
  });
});

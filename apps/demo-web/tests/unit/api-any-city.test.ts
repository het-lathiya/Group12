import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// The client reads the Supabase session for the bearer token; a stub session stands in.
vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      getSession: async () => ({ data: { session: { access_token: "test-token" } } }),
      refreshSession: async () => ({ data: { session: null } }),
      signOut: async () => ({}),
    },
  }),
}));

type Api = typeof import("@/lib/api");
let mod: Api;
const fetchMock = vi.fn();

function reply(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const liveBody = {
  destination_id: "11111111-1111-1111-1111-111111111111", slug: "liveton", name: "Liveton", region: null, country_code: "IN",
  timezone: "Asia/Kolkata", currency: "INR", data_tier: "live",
  import: { status: "queued", failure_reason: null, places_found: null, places_usable: null, nearby_city: null, started_at: null, imported_at: null, expires_at: null },
};

beforeAll(async () => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:54321");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "/api/v1");
  mod = await import("@/lib/api");
});
beforeEach(() => { fetchMock.mockReset(); vi.stubGlobal("fetch", fetchMock); });
afterEach(() => { vi.unstubAllGlobals(); });

const lastCall = () => {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit];
  return { url, method: init.method, headers: init.headers as Record<string, string>, body: init.body ? JSON.parse(init.body as string) : undefined };
};

describe("any-city API client (API-76 to API-79)", () => {
  it("API-76 searches with the trimmed, encoded term and the bearer token", async () => {
    fetchMock.mockResolvedValue(reply(200, { results: [] }));
    await expect(mod.api.searchCities("  São Paulo ")).resolves.toEqual({ results: [] });
    const c = lastCall();
    expect(c.method).toBe("GET");
    expect(c.url).toBe("/api/v1/destinations/search?q=S%C3%A3o+Paulo");
    expect(c.headers.Authorization).toBe("Bearer test-token");
  });

  it("API-77 posts the osm_ref and returns the live destination", async () => {
    fetchMock.mockResolvedValue(reply(202, liveBody));
    await expect(mod.api.resolveCity("R123")).resolves.toEqual(liveBody);
    const c = lastCall();
    expect([c.method, c.url, c.body]).toEqual(["POST", "/api/v1/destinations/resolve", { osm_ref: "R123" }]);
    expect(c.headers["Content-Type"]).toBe("application/json");
  });

  it("API-78 and API-79 read by destination id", async () => {
    fetchMock.mockResolvedValue(reply(200, liveBody));
    await mod.api.importStatus(liveBody.destination_id);
    expect(lastCall()).toMatchObject({ method: "GET", url: `/api/v1/destinations/${liveBody.destination_id}/import` });
    await mod.api.destination(liveBody.destination_id);
    expect(lastCall()).toMatchObject({ method: "GET", url: `/api/v1/destinations/${liveBody.destination_id}` });
  });

  it("maps the error envelope to ApiError (422 and 503)", async () => {
    fetchMock.mockResolvedValueOnce(reply(422, { error: { code: "VALIDATION_ERROR", message: "Not a settlement.", details: [{ field: "osm_ref", message: "bad" }] } }));
    const err = await mod.api.resolveCity("N1").catch((e: unknown) => e);
    expect(err).toBeInstanceOf(mod.ApiError);
    expect(err).toMatchObject({ status: 422, code: "VALIDATION_ERROR", message: "Not a settlement." });
    expect(mod.formatApiError(err)).toBe("Not a settlement. (osm_ref: bad)");

    fetchMock.mockResolvedValueOnce(reply(503, { error: { code: "SERVICE_UNAVAILABLE", message: "The map service is down." } }));
    await expect(mod.api.searchCities("Pune")).rejects.toMatchObject({ status: 503, code: "SERVICE_UNAVAILABLE" });
  });

  it("an unreachable server is OFFLINE", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("network"));
    await expect(mod.api.importStatus("x")).rejects.toMatchObject({ status: 0, code: "OFFLINE" });
  });
});

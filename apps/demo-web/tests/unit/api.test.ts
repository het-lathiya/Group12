import { beforeEach, describe, expect, it, vi } from "vitest";
import { auth, createClient, observeNavigation, session } from "../helpers/auth";

type Client = typeof import("@/lib/api");
let client: Client;
const fetchMock = vi.fn<typeof fetch>();
const response = (body: unknown = { ok: true }, status = 200) => new Response(status === 204 ? null : JSON.stringify(body), { status });

beforeEach(async () => {
  vi.resetModules();
  vi.doMock("@supabase/supabase-js", () => ({ createClient }));
  fetchMock.mockReset().mockImplementation(async () => response());
  vi.stubGlobal("fetch", fetchMock);
  auth.getSession.mockResolvedValue({ data: { session } });
  client = await import("@/lib/api");
});

const cases: { name: string; method: string; path: string; call: () => Promise<unknown>; body?: unknown; query?: Record<string, string> }[] = [
  { name: "profile", method: "GET", path: "/me", call: () => client.api.me() },
  { name: "update profile", method: "PATCH", path: "/me", body: { display_name: "A", ai_notice_acknowledged: true }, call: () => client.api.updateMe({ display_name: "A", ai_notice_acknowledged: true }) },
  { name: "destinations", method: "GET", path: "/destinations", call: () => client.api.destinations() },
  { name: "places", method: "GET", path: "/places", query: { limit: "30", destination_id: "city-1", q: "a & b" }, call: () => client.api.places({ destination_id: "city-1", q: "a & b" }) },
  { name: "filtered places", method: "GET", path: "/places", query: { limit: "30", destination_id: "city-1", price_max: "99.50", near_lat: "0", near_lon: "72.5", max_distance_m: "2000" }, call: () => client.api.places({ destination_id: "city-1", price_max: "99.50", near_lat: 0, near_lon: 72.5, max_distance_m: 2000 }) },
  { name: "place", method: "GET", path: "/places/p", call: () => client.api.place("p") },
  { name: "update trip", method: "PATCH", path: "/trips/t", body: { status: "archived" }, call: () => client.api.updateTrip("t", { status: "archived" }) },
  { name: "read preferences", method: "GET", path: "/trips/t/preferences", call: () => client.api.preferences("t") },
  { name: "latest itinerary", method: "GET", path: "/itineraries/latest", call: () => client.api.latestItinerary() },
  { name: "trips", method: "GET", path: "/trips", query: { limit: "50", include_archived: "true" }, call: () => client.api.trips() },
  { name: "trip", method: "GET", path: "/trips/t", call: () => client.api.trip("t") },
  { name: "create trip", method: "POST", path: "/trips", body: { title: "Visit", destination_id: "city-1", start_date: "2027-01-01", end_date: "2027-01-02", adults: 1, children: 0 }, call: () => client.api.createTrip({ title: "Visit", destination_id: "city-1", start_date: "2027-01-01", end_date: "2027-01-02", adults: 1, children: 0 }) },
  { name: "delete trip", method: "DELETE", path: "/trips/t", call: () => client.api.deleteTrip("t") },
  { name: "preferences", method: "PUT", path: "/trips/t/preferences", body: { interests: ["sight"], pace: "relaxed", budget_priority: "saving" }, call: () => client.api.savePreferences("t", { interests: ["sight"], pace: "relaxed", budget_priority: "saving" }) },
  { name: "generate", method: "POST", path: "/trips/t/generations", body: { mode: "ai" }, call: () => client.api.startGeneration("t") },
  { name: "rule-based generation", method: "POST", path: "/trips/t/generations", body: { mode: "rule_based" }, call: () => client.api.startGeneration("t", "rule_based") },
  { name: "regenerate", method: "POST", path: "/trips/t/itinerary/regenerate", body: { plan_revision: 4, mode: "ai" }, call: () => client.api.regenerateItinerary("t", 4) },
  { name: "rule-based regeneration", method: "POST", path: "/trips/t/itinerary/regenerate", body: { plan_revision: 4, mode: "rule_based" }, call: () => client.api.regenerateItinerary("t", 4, "rule_based") },
  { name: "generation status", method: "GET", path: "/generations/g", call: () => client.api.generation("g") },
  { name: "regenerate day", method: "POST", path: "/trips/t/itinerary/days/2/regenerate", body: { plan_revision: 4, mode: "ai" }, call: () => client.api.regenerateDay("t", 2, 4) },
  { name: "itinerary", method: "GET", path: "/trips/t/itinerary", call: () => client.api.itinerary("t") },
  { name: "move/lock", method: "PATCH", path: "/itinerary/items/i", body: { plan_revision: 4, position: 2, is_locked: true }, call: () => client.api.moveItem("i", { plan_revision: 4, position: 2, is_locked: true }) },
  { name: "delete stop", method: "DELETE", path: "/itinerary/items/i", query: { plan_revision: "4" }, call: () => client.api.deleteItem("i", 4) },
  { name: "add stop", method: "POST", path: "/trips/t/itinerary/items", body: { day_number: 2, place_id: "p", plan_revision: 4 }, call: () => client.api.addItem("t", { day_number: 2, place_id: "p", plan_revision: 4 }) },
  { name: "validate", method: "POST", path: "/trips/t/itinerary/validate", body: { plan_revision: 4 }, call: () => client.api.validate("t", 4) },
  { name: "costs", method: "GET", path: "/trips/t/costs", call: () => client.api.costs("t") },
  { name: "budget", method: "PATCH", path: "/trips/t/budget-settings", body: { contingency_pct: 20, stay_budget_per_night: null }, call: () => client.api.updateBudget("t", { contingency_pct: 20, stay_budget_per_night: null }) },
  { name: "versions", method: "GET", path: "/trips/t/versions", call: () => client.api.versions("t") },
  { name: "save version", method: "POST", path: "/trips/t/versions", body: { name: "Before edits", plan_revision: 4 }, call: () => client.api.saveVersion("t", "Before edits", 4) },
  { name: "restore version", method: "POST", path: "/trips/t/versions/v/restore", body: { plan_revision: 4 }, call: () => client.api.restoreVersion("t", "v", 4) },
  { name: "summary", method: "GET", path: "/trips/t/summary", call: () => client.api.summary("t") },
  { name: "duplicate", method: "POST", path: "/trips/t/duplicate", call: () => client.api.duplicate("t") },
  { name: "city search", method: "GET", path: "/destinations/search", query: { q: "São Paulo" }, call: () => client.api.searchCities("  São Paulo  ") },
  { name: "resolve city", method: "POST", path: "/destinations/resolve", body: { osm_ref: "R42" }, call: () => client.api.resolveCity("R42") },
  { name: "import progress", method: "GET", path: "/destinations/city-1/import", call: () => client.api.importStatus("city-1") },
  { name: "destination detail", method: "GET", path: "/destinations/city-1", call: () => client.api.destination("city-1") },
  { name: "saved places", method: "GET", path: "/trips/t/saved-places", call: () => client.api.savedPlaces("t") },
  { name: "save place", method: "PUT", path: "/trips/t/saved-places/p", call: () => client.api.savePlace("t", "p") },
  { name: "unsave place", method: "DELETE", path: "/trips/t/saved-places/p", call: () => client.api.unsavePlace("t", "p") },
];

describe("authenticated API contracts", () => {
  it.each(cases)("$name uses the contract route, verb, payload and bearer token", async ({ method, path, call, body, query }) => {
    await expect(call()).resolves.toEqual({ ok: true });
    const [input, init] = fetchMock.mock.calls[0];
    const url = new URL(String(input), "https://web.example.test");
    expect(url.pathname).toBe("/api/v1" + path);
    expect(Object.fromEntries(url.searchParams)).toEqual(query ?? {});
    expect(init?.method).toBe(method);
    expect(init?.body ? JSON.parse(String(init.body)) : undefined).toEqual(body);
    expect(init?.headers).toMatchObject({ Authorization: "Bearer unit-access-token", "X-Request-ID": expect.any(String) });
  });
  it("keeps zero offsets/limits and omits empty and undefined filters", async () => {
    await client.api.places({ destination_id: "c", q: "", limit: 0, offset: 0 });
    const url = new URL(String(fetchMock.mock.calls[0][0]), "https://web.example.test");
    expect(Object.fromEntries(url.searchParams)).toEqual({ destination_id: "c", limit: "0", offset: "0" });
  });
  it("accepts an empty successful response", async () => {
    fetchMock.mockResolvedValue(response(undefined, 204));
    await expect(client.api.deleteTrip("t")).resolves.toBeUndefined();
  });
  it("makes requests without inventing a bearer token when signed out", async () => {
    auth.getSession.mockResolvedValue({ data: { session: null } });
    await client.api.destinations();
    expect(fetchMock.mock.calls[0][1]?.headers).not.toHaveProperty("Authorization");
  });
  it("maps network failures and structured or unreadable server errors", async () => {
    fetchMock.mockRejectedValueOnce(new TypeError("disconnected"));
    await expect(client.api.me()).rejects.toMatchObject({ status: 0, code: "OFFLINE" });
    fetchMock.mockResolvedValueOnce(response({ error: { code: "STALE_PLAN", message: "Refresh", details: [{ field: "revision", message: "old" }, { message: "retry" }] } }, 409));
    const error = await client.api.me().catch((value: unknown) => value);
    expect(error).toBeInstanceOf(client.ApiError);
    expect(client.formatApiError(error)).toBe("Refresh (revision: old; retry)");
    fetchMock.mockResolvedValueOnce(new Response("not JSON", { status: 503 }));
    await expect(client.api.me()).rejects.toMatchObject({ status: 503, code: "INTERNAL" });
    expect(client.formatApiError(new Error("Oops"))).toBe("Oops");
    expect(client.formatApiError(null)).toBe("Something went wrong. Please try again.");
  });
  it("retries once with a refreshed session", async () => {
    auth.refreshSession.mockResolvedValue({ data: { session: { ...session, access_token: "refreshed-token" } } });
    fetchMock.mockResolvedValueOnce(response({}, 401)).mockResolvedValueOnce(response({ recovered: true }));
    await expect(client.api.me()).resolves.toEqual({ recovered: true });
    expect(auth.refreshSession).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[1][1]?.headers).toMatchObject({ Authorization: "Bearer refreshed-token" });
  });
  it.each(["missing", "failed", "rejected retry"])("ends a %s refresh by clearing the local session and preserving the return path", async (kind) => {
    window.history.replaceState({}, "", "/trips/t/costs/?view=all");
    const assign = observeNavigation();
    if (kind === "failed") auth.refreshSession.mockRejectedValue(new Error("expired"));
    if (kind === "rejected retry") auth.refreshSession.mockResolvedValue({ data: { session } });
    fetchMock.mockImplementation(async () => response({}, 401));
    await expect(client.api.me()).rejects.toMatchObject({ code: "UNAUTHENTICATED", status: 401 });
    expect(auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(assign).toHaveBeenCalledWith("/sign-in/?next=%2Ftrips%2Ft%2Fcosts%2F%3Fview%3Dall");
    expect(fetchMock).toHaveBeenCalledTimes(kind === "rejected retry" ? 2 : 1);
  });
  it("shares one refresh across concurrent expired requests", async () => {
    let resolve!: (value: { data: { session: typeof session } }) => void;
    auth.refreshSession.mockReturnValue(new Promise((done) => { resolve = done; }));
    fetchMock.mockImplementation(async (_input, init) => response({}, (init?.headers as Record<string, string>).Authorization.includes("refreshed") ? 200 : 401));
    const requests = Promise.allSettled([client.api.me(), client.api.trips()]);
    await vi.waitFor(() => expect(auth.refreshSession).toHaveBeenCalledTimes(1));
    resolve({ data: { session: { ...session, access_token: "refreshed-token" } } });
    expect(await requests).toEqual([{ status: "fulfilled", value: {} }, { status: "fulfilled", value: {} }]);
    expect(auth.refreshSession).toHaveBeenCalledTimes(1);
    expect(auth.signOut).not.toHaveBeenCalled();
  });
});

describe("public configuration and presentation helpers", () => {
  it.each([
    ["", "key"], ["https://auth.example.test", ""], ["https://<project>.supabase.co", "key"],
    ["ftp://example.test", "key"], ["not a URL", "key"],
  ])("refuses unusable auth configuration %s", (url, key) => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url); vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", key);
    expect(client.isSupabaseConfigured()).toBe(false);
    expect(() => client.supabase()).toThrow();
  });
  it("creates and reuses the configured browser client", () => {
    expect(client.supabaseConfigError()).toBeNull();
    expect(client.supabase()).toBe(client.supabase());
    expect(createClient).toHaveBeenCalledTimes(1);
  });
  it("formats known/unknown costs and local calendar boundaries", () => {
    expect(client.localIsoDate(new Date(2026, 11, 31))).toBe("2026-12-31");
    expect(client.addLocalDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(client.money(null)).toBe("—"); expect(client.money("bad")).toBe("—");
    expect(client.money(-1234, "USD")).toBe("-$1,234"); expect(client.money(10, "JPY")).toBe("JPY 10");
    expect(client.range("10", "10.1", "EUR")).toBe("€10");
    expect(client.range("10", "20", "INR")).toBe("₹10–20");
    expect(client.range("bad", "20", "INR")).toBe("₹20");
    expect(client.range("10", "bad", "INR")).toBe("₹10");
    expect(client.range("-20", "-10", "GBP")).toBe("-£20–-£10");
    expect(client.fmtTime("00:05")).toBe("12:05 AM"); expect(client.fmtTime("13:30")).toBe("1:30 PM");
    expect(client.fmtDate("2027-01-02", { year: "numeric" })).toBe("2027");
    expect(client.destinationPhoto("Jaipur")).toMatch(/^https:\/\/images\.unsplash\.com\//);
    for (const city of ["Ahmedabad", "Udaipur", "Varanasi"]) expect(client.destinationPhoto(city)).toBe("/illustrations/destination.svg");
    expect(client.placePhoto("food")).toBe("/illustrations/categories/food.svg");
  });
});

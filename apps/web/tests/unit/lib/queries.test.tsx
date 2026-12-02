import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/supabase", () => ({
  getSupabase: () => ({
    auth: {
      getSession: async () => ({ data: { session: { access_token: "t" } } }),
    },
  }),
}));

const flag = vi.hoisted(() => ({ anyCity: true }));
vi.mock("@/lib/flags", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/flags")>();
  return {
    ...actual,
    isEnabled: (name: Parameters<typeof actual.isEnabled>[0]) =>
      name === "any_city_mode" ? flag.anyCity : actual.isEnabled(name),
  };
});

vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://api.test/api/v1");

import {
  anyCityKeys,
  CURRENT_VERSION,
  queryKeys,
  useFilteredPlacesPage,
  useImportStatus,
  usePlace,
  usePlaceSearch,
  usePlacesPage,
  usePreferences,
  useRegenerate,
  useRemoveItem,
  useResolveCity,
  useStartGeneration,
  useTrips,
} from "@/lib/api/queries";
import { ITEM, planWith, TRIP_ID } from "../itinerary/fixtures";

function wrapperFor(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
  };
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

describe("queries.ts hooks and keys coverage", () => {
  beforeEach(() => {
    flag.anyCity = true;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("builds queryKeys with and without optional arguments", () => {
    expect(queryKeys.trips()).toEqual(["trips"]);
    expect(queryKeys.trips({ limit: 10 })).toEqual(["trips", { limit: 10 }]);
    expect(queryKeys.places("d1")).toEqual(["places", "d1"]);
    expect(queryKeys.places("d1", { q: "x" })).toEqual([
      "places",
      "d1",
      { q: "x" },
    ]);
    expect(queryKeys.itinerary("t1")).toEqual(["itinerary", "t1"]);
    expect(queryKeys.itinerary("t1", CURRENT_VERSION)).toEqual([
      "itinerary",
      "t1",
      CURRENT_VERSION,
    ]);
    expect(anyCityKeys.citySearch("goa")).toEqual(["citySearch", "goa"]);
    expect(anyCityKeys.destination("d1")).toEqual(["destination", "d1"]);
  });

  it("covers useTrips, usePlacesPage (disabled & enabled), and useStartGeneration default mode", async () => {
    vi.stubGlobal("fetch", async (request: Request) => {
      const path = new URL(request.url).pathname;
      if (path === "/api/v1/trips") return json({ items: [], total: 0 });
      if (path === "/api/v1/places") return json({ items: [], total: 0 });
      return json({ id: "gen-1", status: "queued" }, 202);
    });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const wrapper = wrapperFor(client);

    const trips = renderHook(() => useTrips(), { wrapper });
    await waitFor(() => expect(trips.result.current.isSuccess).toBe(true));

    const disabledPlaces = renderHook(() => usePlacesPage(undefined, 0), {
      wrapper,
    });
    expect(disabledPlaces.result.current.fetchStatus).toBe("idle");

    const enabledPlaces = renderHook(() => usePlacesPage("dest-1", 20), {
      wrapper,
    });
    await waitFor(() =>
      expect(enabledPlaces.result.current.isSuccess).toBe(true),
    );

    const startGen = renderHook(() => useStartGeneration(TRIP_ID), { wrapper });
    await act(async () => {
      await startGen.result.current.mutateAsync(undefined as unknown as "ai");
    });
    expect(client.getQueryData(queryKeys.generation("gen-1"))).toEqual({
      id: "gen-1",
      status: "queued",
    });
  });

  it("covers useItemEdit when itinerary is absent in cache, useRemoveItem without onRemoved, and useRegenerate STALE_PLAN / other errors", async () => {
    let regenMode: "stale" | "other" = "stale";
    vi.stubGlobal("fetch", async (request: Request) => {
      const path = new URL(request.url).pathname;
      if (request.method === "DELETE") {
        return json({
          plan_revision: 8,
          changed_days: planWith([[ITEM]], 8).days,
          totals: planWith([[ITEM]], 8).totals,
          findings: [],
        });
      }
      if (path.endsWith("/regenerate")) {
        if (regenMode === "stale") {
          return json(
            {
              error: {
                code: "STALE_PLAN",
                message: "Stale",
                request_id: "r1",
                details: [],
                retry_after_s: null,
              },
            },
            409,
          );
        }
        return json(
          {
            error: {
              code: "INTERNAL",
              message: "Boom",
              request_id: "r2",
              details: [],
              retry_after_s: null,
            },
          },
          500,
        );
      }
      return json({});
    });

    const client = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    const invalidate = vi.spyOn(client, "invalidateQueries");
    const wrapper = wrapperFor(client);

    // Cache has NO itinerary yet -> exercises `current && ...` falsy branch
    const remove = renderHook(() => useRemoveItem(TRIP_ID), { wrapper });
    await act(async () => {
      await remove.result.current.mutateAsync({
        itemId: ITEM.id,
        planRevision: 7,
      });
    });

    const regen = renderHook(() => useRegenerate(TRIP_ID), { wrapper });
    await expect(
      regen.result.current.mutateAsync({ plan_revision: 7, mode: "ai" }),
    ).rejects.toThrow("Stale");
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: queryKeys.itinerary(TRIP_ID),
    });

    invalidate.mockClear();
    regenMode = "other";
    await expect(
      regen.result.current.mutateAsync({ plan_revision: 7, mode: "ai" }),
    ).rejects.toThrow("Boom");
    expect(invalidate).not.toHaveBeenCalled();
  });

  it("covers useResolveCity when any_city_mode is off and useImportStatus error branch", async () => {
    vi.stubGlobal("fetch", async () =>
      json(
        {
          error: {
            code: "INTERNAL",
            message: "Import error",
            request_id: "r-imp",
            details: [],
            retry_after_s: null,
          },
        },
        500,
      ),
    );
    const client = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    const wrapper = wrapperFor(client);

    const disabledImport = renderHook(() => useImportStatus(null), { wrapper });
    expect(disabledImport.result.current.fetchStatus).toBe("idle");

    const errImport = renderHook(() => useImportStatus("dest-1"), { wrapper });
    await waitFor(() => expect(errImport.result.current.isError).toBe(true), {
      timeout: 3000,
    });

    flag.anyCity = false;
    const resolve = renderHook(() => useResolveCity(), { wrapper });
    await expect(resolve.result.current.mutateAsync("R1")).rejects.toThrow(
      "any_city_mode is switched off",
    );
  });
});

describe("disabled queries refetched without an id", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("send an empty id when refetch() forces a query that has no id", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", async (request: Request) => {
      urls.push(request.url);
      return json({});
    });
    const wrapper = wrapperFor(new QueryClient());
    const hooks = [
      renderHook(() => usePreferences(undefined), { wrapper }),
      renderHook(() => usePlaceSearch(undefined, "x"), { wrapper }),
      renderHook(() => usePlacesPage(undefined, 0), { wrapper }),
      renderHook(() => useFilteredPlacesPage(undefined, {}, 0), { wrapper }),
      renderHook(() => usePlace(null), { wrapper }),
      renderHook(() => useImportStatus(null), { wrapper }),
    ];
    for (const hook of hooks) {
      await act(async () => {
        await hook.result.current.refetch();
      });
    }
    expect(urls).toHaveLength(hooks.length);
    expect(urls[0]).toContain("/trips//preferences");
    expect(urls[1]).toContain("destination_id=&");
    expect(urls[4]).toMatch(/\/places\/$/);
    expect(urls[5]).toContain("/destinations//import");
  });
});

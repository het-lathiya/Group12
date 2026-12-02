import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ChipMultiSelect } from "@/components/trips/ChipMultiSelect";
import { ImportProgress } from "@/components/trips/ImportProgress";
import { PlacesStep } from "@/components/trips/PlacesStep";
import { PreferenceForm } from "@/components/trips/PreferenceForm";
import { ReviewStep } from "@/components/trips/ReviewStep";
import { TripCard } from "@/components/trips/TripCard";
import { TripDetailsStep } from "@/components/trips/TripDetailsStep";
import { TripWizard } from "@/components/trips/TripWizard";
import type { components } from "@/lib/api/schema";

vi.mock("@/lib/auth/supabase", () => ({
  getSupabase: () => ({
    auth: {
      getSession: async () => ({ data: { session: { access_token: "t" } } }),
    },
  }),
}));

const flag = vi.hoisted(() => ({ anyCity: false }));
vi.mock("@/lib/flags", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/flags")>();
  return {
    ...actual,
    isEnabled: (name: Parameters<typeof actual.isEnabled>[0]) =>
      name === "any_city_mode" ? flag.anyCity : actual.isEnabled(name),
  };
});

vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://api.test/api/v1");

type Schemas = components["schemas"];
const TRIP_ID = "00000000-0000-4000-8000-000000000002";
const DEST_ID = "00000000-0000-4000-8000-000000000001";

const PREFS: Schemas["PreferencesOut"] = {
  interests: [],
  pace: "balanced",
  budget_priority: "balanced",
  transport_pref: "walking",
  accommodation_type: "any",
  step_free_required: false,
  notes: null,
  must_visit_place_ids: [],
  must_visit_places: [],
  effects: [
    { field: "interests", effect: "rank" },
    { field: "must_visit_place_ids", effect: "filter" },
  ],
  saved: true,
};

const TRIP: Schemas["TripOut"] = {
  id: TRIP_ID,
  title: "Single day",
  destination_id: DEST_ID,
  start_date: "2026-12-04",
  end_date: "2026-12-04",
  num_days: 1,
  adults: 1,
  children: 1,
  group_needs: ["children"],
  budget: null,
  status: "ready",
  plan_revision: 1,
  plan_stale: false,
  has_itinerary: true,
  destination: {
    id: DEST_ID,
    name: "Sampleton",
    timezone: "Europe/London",
    currency: "GBP",
    is_sample: true,
  },
  created_at: "2026-11-03T10:00:00Z",
  updated_at: "2026-11-03T10:00:00Z",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function wrap(ui: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>{ui}</QueryClientProvider>,
  );
}

beforeEach(() => {
  flag.anyCity = false;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Trip components white-box coverage", () => {
  it("ChipMultiSelect removes an already selected option when toggled off", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <ChipMultiSelect
        labels={{ a: "Alpha", b: "Beta" }}
        value={["a"] as ("a" | "b")[]}
        onChange={onChange}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Alpha" }));
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it("TripCard handles archived trip with and without itinerary", () => {
    const first = wrap(
      <TripCard trip={{ ...TRIP, status: "archived", has_itinerary: true }} />,
    );
    expect(
      screen.getByRole("link", { name: /Open itinerary/ }),
    ).toBeInTheDocument();
    first.unmount();

    wrap(
      <TripCard trip={{ ...TRIP, status: "archived", has_itinerary: false }} />,
    );
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
  });

  it("ReviewStep renders singular counts, group needs, empty places/notes, and edit callbacks", async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();
    render(
      <ReviewStep
        trip={{
          ...TRIP,
          group_needs: ["children", "unknown_need" as never],
        }}
        preferences={{ ...PREFS, step_free_required: true, notes: "  " }}
        onEdit={onEdit}
      />,
    );
    expect(screen.getByText(/1 day\)/)).toBeInTheDocument();
    expect(screen.getByText(/1 adult, 1 child/)).toBeInTheDocument();
    expect(screen.getByText("Needed")).toBeInTheDocument();
    expect(screen.getByText("Children, unknown_need")).toBeInTheDocument();
    expect(screen.getByText("No notes")).toBeInTheDocument();
    expect(screen.getByText("No places added.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Edit preferences" }));
    await user.click(
      screen.getByRole("button", { name: "Edit must-visit places" }),
    );
    expect(onEdit).toHaveBeenNthCalledWith(1, 1);
    expect(onEdit).toHaveBeenNthCalledWith(2, 2);
  });

  it("PreferenceForm shows 422 field/root errors, live step-free warning, and destructive over-limit notes counter", async () => {
    flag.anyCity = true;
    vi.stubGlobal("fetch", async () =>
      json({
        id: DEST_ID,
        slug: "live-udaipur",
        name: "Udaipur",
        region: "Rajasthan",
        country_code: "IN",
        timezone: "Asia/Kolkata",
        currency: "INR",
        is_sample: false,
        center: { lat: 24.58, lon: 73.71 },
        bbox: { min_lat: 24.3, min_lon: 73.4, max_lat: 24.8, max_lon: 74 },
        data_tier: "live",
        imported_at: null,
        attribution: [],
        import: {
          status: "completed",
          failure_reason: null,
          places_found: 10,
          places_usable: 10,
          nearby_city: null,
          started_at: null,
          imported_at: null,
          expires_at: null,
        },
      }),
    );

    const onSave = vi.fn(async () => [
      { field: "notes", message: "Notes rejected by server." },
      { field: "other", message: "Server root error." },
    ]);
    const user = userEvent.setup();
    wrap(
      <>
        <PreferenceForm
          formId="pref-form"
          preferences={{ ...PREFS, step_free_required: true }}
          onSave={onSave}
          destinationId={DEST_ID}
        />
        <button type="submit" form="pref-form">
          Save
        </button>
      </>,
    );

    expect(
      await screen.findByText(/Few live places have step-free information/),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Server root error.",
    );
    expect(screen.getByText("Notes rejected by server.")).toBeInTheDocument();

    // Exceed 1000 characters to hit destructive notes counter branch
    fireEvent.change(screen.getByLabelText("Notes"), {
      target: { value: "x".repeat(1001) },
    });
    expect(screen.getByText("1001/1000")).toHaveClass("text-destructive");
  });

  it("PlacesStep handles live-import form submit, search error retry, empty results, removing a chip, 10-place limit, and save errors", async () => {
    flag.anyCity = true;
    let searchMode: "error" | "empty" | "many" = "error";
    vi.stubGlobal("fetch", async (request: Request) => {
      const url = new URL(request.url);
      if (url.pathname === `/api/v1/destinations/${DEST_ID}`) {
        return json({
          id: DEST_ID,
          data_tier: "live",
          import: { status: "running" },
        });
      }
      if (searchMode === "error") {
        searchMode = "empty";
        return json(
          {
            error: {
              code: "INTERNAL",
              message: "Search failed.",
              request_id: "r1",
            },
          },
          500,
        );
      }
      if (searchMode === "empty") {
        return json({ items: [], total: 0, limit: 20, offset: 0 });
      }
      return json({
        items: Array.from({ length: 11 }, (_, i) => ({
          id: `p-${i}`,
          name: `Place ${i}`,
        })),
        total: 11,
        limit: 20,
        offset: 0,
      });
    });

    const lockedView = wrap(
      <PlacesStep
        formId="places-locked"
        destinationId={DEST_ID}
        initial={[]}
        effect={undefined}
        onSave={vi.fn(async () => [])}
      />,
    );
    await screen.findByText(/Places can be chosen once your city is ready/);
    fireEvent.submit(screen.getByRole("form", { name: "Must-visit places" }));
    lockedView.unmount();

    // Now switch off anyCity and test search error/retry, empty, remove, limit, and save error
    flag.anyCity = false;
    const user = userEvent.setup();
    const onSave = vi.fn(async () => [
      { field: "must_visit_place_ids", message: "Too many places." },
    ]);
    wrap(
      <>
        <PlacesStep
          formId="places-open"
          destinationId={DEST_ID}
          initial={[{ id: "init-1", name: "Initial Place" }]}
          effect="filter"
          onSave={onSave}
        />
        <button type="submit" form="places-open">
          Save places
        </button>
      </>,
    );

    // Remove initial chip
    await user.click(
      screen.getByRole("button", { name: "Remove Initial Place" }),
    );
    expect(screen.getByText("No places added yet.")).toBeInTheDocument();

    // Search -> error -> Retry -> empty
    fireEvent.change(screen.getByLabelText("Search places"), {
      target: { value: "fort" },
    });
    await user.click(await screen.findByRole("button", { name: "Try again" }));
    expect(
      await screen.findByText("No places match your search."),
    ).toBeInTheDocument();

    // Search -> 11 places -> add 10 -> atLimit -> submit with server error
    searchMode = "many";
    fireEvent.change(screen.getByLabelText("Search places"), {
      target: { value: "place" },
    });
    await screen.findByRole("button", { name: "Add Place 0" });
    for (let i = 0; i < 10; i++) {
      await user.click(screen.getByRole("button", { name: `Add Place ${i}` }));
    }
    expect(
      screen.getByText("You can choose up to 10 places."),
    ).toBeInTheDocument();

    // Remove one so error from onSave is shown
    await user.click(screen.getByRole("button", { name: "Remove Place 9" }));
    await user.click(screen.getByRole("button", { name: "Save places" }));
    expect(await screen.findByText("Too many places.")).toBeInTheDocument();
  });

  it("TripDetailsStep handles destinations error retry, root error, and onPickCurated when anyCity is ON", async () => {
    flag.anyCity = true;
    let failDest = true;
    vi.stubGlobal("fetch", async (request: Request) => {
      const url = new URL(request.url);
      if (url.pathname === "/api/v1/destinations") {
        if (failDest) {
          failDest = false;
          return json(
            {
              error: {
                code: "INTERNAL",
                message: "Dest error.",
                request_id: "r-d",
              },
            },
            500,
          );
        }
        return json([
          {
            id: DEST_ID,
            slug: "sampleton",
            name: "Sampleton",
            region: null,
            country_code: "GB",
            timezone: "Europe/London",
            currency: "GBP",
            is_sample: true,
            center: { lat: 51.5, lon: -0.1 },
            bbox: { min_lat: 51, min_lon: -1, max_lat: 52, max_lon: 1 },
          },
        ]);
      }
      if (url.pathname === "/api/v1/destinations/search") {
        return json({
          results: [
            {
              osm_ref: "R1",
              name: "Sampleton",
              display_name: "Sampleton, UK",
              region: null,
              country_code: "GB",
              lat: 51.5,
              lon: -0.1,
              kind: "city",
              destination_id: DEST_ID,
              data_tier: "curated",
            },
          ],
        });
      }
      return json({});
    });

    const user = userEvent.setup();
    const onSave = vi.fn(async () => [
      { field: "other", message: "Details root error." },
    ]);
    wrap(
      <>
        <TripDetailsStep formId="details-form" locked={false} onSave={onSave} />
        <button type="submit" form="details-form">
          Submit
        </button>
      </>,
    );

    await user.click(await screen.findByRole("button", { name: "Try again" }));
    await screen.findByLabelText("Destination");

    await user.type(screen.getByLabelText("Any city (live data)"), "Sampleton");
    await user.click(screen.getByRole("button", { name: "Search" }));
    await user.click(
      await screen.findByRole("button", {
        name: "Sampleton, United Kingdom · city",
      }),
    );
    expect(screen.getByLabelText("Destination")).toHaveValue(DEST_ID);

    // Trigger client validation errors on adults, children, and budget.amount
    fireEvent.change(screen.getByLabelText("Adults"), {
      target: { value: "0" },
    });
    fireEvent.change(screen.getByLabelText("Children"), {
      target: { value: "-1" },
    });
    fireEvent.change(screen.getByLabelText("Budget (optional)"), {
      target: { value: "-5" },
    });
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(screen.getByLabelText("Adults")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByLabelText("Children")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByLabelText("Budget (optional)")).toHaveAttribute(
      "aria-invalid",
      "true",
    );

    fireEvent.change(screen.getByLabelText("Adults"), {
      target: { value: "2" },
    });
    fireEvent.change(screen.getByLabelText("Children"), {
      target: { value: "0" },
    });
    fireEvent.change(screen.getByLabelText("Budget (optional)"), {
      target: { value: "" },
    });
    await user.type(screen.getByLabelText("Trip title"), "My Trip");
    await user.type(screen.getByLabelText("Start date"), "2026-12-01");
    await user.type(screen.getByLabelText("End date"), "2026-12-02");
    await user.click(screen.getByRole("button", { name: "Submit" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Details root error.",
    );
  });

  it("TripWizard handles draft error retry, ready trip opening at Review, live attribution on step 2, and non-ApiError save failure", async () => {
    flag.anyCity = true;
    let draftFailures = 2;
    let patchFail = true;
    vi.stubGlobal("fetch", async (request: Request) => {
      const url = new URL(request.url);
      if (
        url.pathname === `/api/v1/trips/${TRIP_ID}` &&
        request.method === "GET"
      ) {
        if (draftFailures-- > 0) {
          return json(
            {
              error: {
                code: "INTERNAL",
                message: "Draft down.",
                request_id: "r-dr",
              },
            },
            500,
          );
        }
        return json(TRIP);
      }
      if (url.pathname === `/api/v1/trips/${TRIP_ID}/preferences`) {
        if (request.method === "PUT") {
          if (patchFail) {
            patchFail = false;
            throw new TypeError("offline");
          }
          return json({ ...PREFS, saved: false });
        }
        return json(PREFS);
      }
      if (url.pathname === `/api/v1/destinations/${DEST_ID}`) {
        return json({
          id: DEST_ID,
          slug: "live-city",
          name: "Live City",
          region: null,
          country_code: "IN",
          timezone: "Asia/Kolkata",
          currency: "INR",
          is_sample: false,
          center: { lat: 24, lon: 73 },
          bbox: { min_lat: 23, min_lon: 72, max_lat: 25, max_lon: 74 },
          data_tier: "live",
          imported_at: null,
          attribution: [
            {
              source_name: "OpenStreetMap",
              licence: "ODbL-1.0",
              attribution_text: "Place data © OpenStreetMap contributors",
              url: "https://www.openstreetmap.org/copyright",
            },
          ],
          import: {
            status: "completed",
            failure_reason: null,
            places_found: 5,
            places_usable: 5,
            nearby_city: null,
            started_at: null,
            imported_at: null,
            expires_at: null,
          },
        });
      }
      if (url.pathname === `/api/v1/trips/${TRIP_ID}/costs`) {
        return json({
          currency: "GBP",
          estimate: { min: "0.00", max: "0.00" },
          contingency: { pct: 10, amount: "0.00" },
          planning_total: "0.00",
          per_traveller: {
            travellers: 1,
            largest_share: "0.00",
            label: "average",
          },
          budget: {
            amount: null,
            status: "none",
            ratio_pct: null,
            excess: null,
          },
          by_day: [],
          by_category: [],
          alerts: [],
          complete: true,
          incomplete_items: [],
          settings: {
            transport_allowance_per_day: null,
            stay_budget_per_night: null,
            contingency_pct: 10,
          },
        });
      }
      return json([]);
    });

    const user = userEvent.setup();
    wrap(<TripWizard draftId={TRIP_ID} />);

    const retry = await screen.findByRole(
      "button",
      { name: "Try again" },
      { timeout: 3000 },
    );
    await user.click(retry);

    // Ready trip opens at Review step (step 3) and shows LiveAttribution
    expect(
      await screen.findByRole("heading", { name: "Review your trip" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Data sources" }),
    ).toBeInTheDocument();

    // Go back to step 2 (Must-visit places) and trigger non-ApiError save failure
    await user.click(screen.getByRole("button", { name: /Back/ }));
    await user.click(screen.getByRole("button", { name: /Next/ }));
    expect(await screen.findByText("Not saved")).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByText(/The server could not be reached/),
      ).toBeInTheDocument(),
    );
  });

  it("ImportProgress covers places_usable: null, ApiError poll failure, and network poll failure", async () => {
    flag.anyCity = true;
    const baseLive = {
      destination_id: DEST_ID,
      slug: "live-udaipur",
      name: "Udaipur",
      region: null,
      country_code: "IN",
      timezone: "Asia/Kolkata",
      currency: "INR",
      data_tier: "live" as const,
      center: { lat: 24.58, lon: 73.71 },
      bbox: { min_lat: 24.3, min_lon: 73.4, max_lat: 24.8, max_lon: 74 },
      attribution: [],
      import: {
        status: "queued" as const,
        failure_reason: null,
        places_found: 0,
        places_usable: null,
        nearby_city: null,
        started_at: null,
        imported_at: null,
        expires_at: null,
      },
    };

    // 1. Completed with places_usable: null
    const onReady = vi.fn();
    vi.stubGlobal("fetch", async () =>
      json({
        ...baseLive,
        import: {
          ...baseLive.import,
          status: "completed",
          places_usable: null,
        },
      }),
    );
    const v1 = wrap(
      <ImportProgress
        live={{
          ...baseLive,
          import: {
            ...baseLive.import,
            status: "completed",
            places_usable: null,
          },
        }}
        onReady={onReady}
        onSearchNearby={vi.fn()}
      />,
    );
    expect(
      screen.getByText("Ready: 0 places from OpenStreetMap"),
    ).toBeInTheDocument();
    v1.unmount();

    // 2. Poll failure with ApiError (404 skips retry)
    vi.stubGlobal("fetch", async () =>
      json(
        {
          error: {
            code: "NOT_FOUND",
            message: "Import missing.",
            request_id: "r1",
          },
        },
        404,
      ),
    );
    const v2 = wrap(
      <ImportProgress
        live={baseLive}
        onReady={vi.fn()}
        onSearchNearby={vi.fn()}
      />,
    );
    expect(await screen.findByText("Import missing.")).toBeInTheDocument();
    v2.unmount();

    // 3. Poll failure with non-ApiError (retried once by retryUnless404)
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("offline");
    });
    wrap(
      <ImportProgress
        live={baseLive}
        onReady={vi.fn()}
        onSearchNearby={vi.fn()}
      />,
    );
    expect(
      await screen.findByText(/The server could not be reached/, undefined, {
        timeout: 3000,
      }),
    ).toBeInTheDocument();
  });

  it("TripWizard handles invalid /api/v1/me defaults, editing draft PATCH, and preferences GET error", async () => {
    const patches: string[] = [];
    vi.stubGlobal("fetch", async (request: Request) => {
      const url = new URL(request.url);
      if (url.pathname === "/api/v1/me") {
        return json({ default_preferences: { pace: "invalid-pace" } });
      }
      if (url.pathname === "/api/v1/destinations") {
        return json([
          {
            id: DEST_ID,
            slug: "sampleton",
            name: "Sampleton",
            region: null,
            country_code: "GB",
            timezone: "Europe/London",
            currency: "GBP",
            is_sample: true,
            center: { lat: 51.5, lon: -0.1 },
            bbox: { min_lat: 51, min_lon: -1, max_lat: 52, max_lon: 1 },
          },
        ]);
      }
      if (
        url.pathname === `/api/v1/trips/${TRIP_ID}` &&
        request.method === "GET"
      ) {
        return json(TRIP);
      }
      if (
        url.pathname === `/api/v1/trips/${TRIP_ID}` &&
        request.method === "PATCH"
      ) {
        patches.push("PATCH");
        return json(TRIP);
      }
      if (url.pathname === `/api/v1/trips/${TRIP_ID}/preferences`) {
        if (request.method === "GET") {
          if (patches.includes("FAIL_PREFS")) {
            return json(
              {
                error: {
                  code: "INTERNAL",
                  message: "Preferences load failed.",
                  request_id: "r-pf",
                },
              },
              500,
            );
          }
          return json({ ...PREFS, saved: false });
        }
        patches.push("PUT_PREFS");
        return json(PREFS);
      }
      return json({});
    });

    const user = userEvent.setup();
    // Part 1: editing existing draft trip with invalid /me defaults -> save step 0 (PATCH) -> step 1 mounts PreferenceForm
    const editView = wrap(<TripWizard editId={TRIP_ID} />);
    await screen.findByLabelText("Destination");
    await user.click(screen.getByRole("button", { name: /Next/ }));
    await waitFor(() => expect(patches).toContain("PATCH"));
    await screen.findByRole("heading", { name: "Your preferences" });
    editView.unmount();

    // Part 2: preferences GET error shows ErrorState (line 384)
    patches.push("FAIL_PREFS");
    const errView = wrap(<TripWizard editId={TRIP_ID} />);
    expect(
      await screen.findByText("Preferences load failed."),
    ).toBeInTheDocument();
    errView.unmount();

    // Part 3: resuming a non-editing draft on Step 1 -> Back to Step 0 -> Next advances without PATCH (else branch of line 224)
    patches.length = 0;
    vi.stubGlobal("fetch", async (request: Request) => {
      const url = new URL(request.url);
      if (url.pathname === "/api/v1/me")
        return json({ default_preferences: {} });
      if (url.pathname === "/api/v1/destinations") {
        return json([
          {
            id: DEST_ID,
            slug: "sampleton",
            name: "Sampleton",
            region: null,
            country_code: "GB",
            timezone: "Europe/London",
            currency: "GBP",
            is_sample: true,
            center: { lat: 51.5, lon: -0.1 },
            bbox: { min_lat: 51, min_lon: -1, max_lat: 52, max_lon: 1 },
          },
        ]);
      }
      if (
        url.pathname === `/api/v1/trips/${TRIP_ID}` &&
        request.method === "GET"
      ) {
        return json({ ...TRIP, status: "draft", has_itinerary: false });
      }
      if (
        url.pathname === `/api/v1/trips/${TRIP_ID}` &&
        request.method === "PATCH"
      ) {
        patches.push("PATCH");
        return json(TRIP);
      }
      if (url.pathname === `/api/v1/trips/${TRIP_ID}/preferences`) {
        return json({ ...PREFS, saved: false });
      }
      return json({});
    });
    wrap(<TripWizard draftId={TRIP_ID} />);
    await screen.findByRole("heading", { name: "Your preferences" });
    await user.click(screen.getByRole("button", { name: /Back/ }));
    await screen.findByLabelText("Destination");
    await user.click(screen.getByRole("button", { name: /Next/ }));
    await screen.findByRole("heading", { name: "Your preferences" });
    expect(patches).toEqual([]);
  });
});

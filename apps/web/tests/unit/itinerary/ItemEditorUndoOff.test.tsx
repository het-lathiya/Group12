import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth/supabase", () => ({
  getSupabase: () => ({
    auth: {
      getSession: async () => ({ data: { session: { access_token: "t" } } }),
    },
  }),
}));
vi.mock("@/lib/api/queries", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api/queries")>();
  return { ...actual, EDIT_UNDO_ENABLED: false };
});
vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://api.test/api/v1");

import { ItineraryItemCard } from "@/components/itinerary/ItineraryItemCard";
import { Toaster } from "@/components/ui/sonner";
import { ITEM, ITEM_B, planWith, TRIP_ID } from "./fixtures";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ItemEditor when EDIT_UNDO_ENABLED is false", () => {
  it("omits the Undo button on item removal", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      async () =>
        new Response(
          JSON.stringify({
            plan_revision: 8,
            changed_days: planWith([[ITEM_B]], 8).days,
            totals: planWith([[ITEM_B]], 8).totals,
            findings: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
    );

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <Toaster />
        <ItineraryItemCard
          item={ITEM}
          edit={{
            tripId: TRIP_ID,
            planRevision: 7,
            dayNumber: 1,
            itemCount: 1,
            dayNumbers: [1],
          }}
        />
      </QueryClientProvider>,
    );

    await user.click(
      screen.getByRole("button", { name: `Remove ${ITEM.place.name}` }),
    );
    await user.click(
      within(screen.getByRole("dialog")).getByRole("button", {
        name: "Remove",
      }),
    );
    await waitFor(() =>
      expect(
        screen.getByText(`Removed ${ITEM.place.name}`),
      ).toBeInTheDocument(),
    );
    expect(
      screen.queryByRole("button", { name: "Undo" }),
    ).not.toBeInTheDocument();
  });
});

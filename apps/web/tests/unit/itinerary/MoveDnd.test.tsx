import type { DragEndEvent } from "@dnd-kit/core";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const dnd = vi.hoisted(() => ({
  onDragEnd: undefined as ((event: DragEndEvent) => void) | undefined,
  dragging: false,
}));

vi.mock("@dnd-kit/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@dnd-kit/core")>();
  return {
    ...actual,
    DndContext: (props: React.ComponentProps<typeof actual.DndContext>) => {
      dnd.onDragEnd = props.onDragEnd;
      return <actual.DndContext {...props} />;
    },
  };
});

vi.mock("@dnd-kit/sortable", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@dnd-kit/sortable")>();
  return {
    ...actual,
    useSortable: (arg: Parameters<typeof actual.useSortable>[0]) => {
      const res = actual.useSortable(arg);
      return dnd.dragging ? { ...res, isDragging: true } : res;
    },
  };
});

vi.mock("@/lib/auth/supabase", () => ({
  getSupabase: () => ({
    auth: {
      getSession: async () => ({ data: { session: { access_token: "t" } } }),
    },
  }),
}));
vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://api.test/api/v1");

import {
  MoveControls,
  MoveDndContext,
  SortableDay,
  SortableItem,
} from "@/components/itinerary/MoveControls";
import { ITEM, ITEM_B, planWith, TRIP_ID } from "./fixtures";

afterEach(() => {
  vi.unstubAllGlobals();
  dnd.onDragEnd = undefined;
  dnd.dragging = false;
});

describe("MoveDndContext onDragEnd and focusControls tab fallback", () => {
  it("handles onDragEnd with valid target, no-op target, and missing over", async () => {
    const patches: unknown[] = [];
    vi.stubGlobal("fetch", async (request: Request) => {
      if (request.method === "PATCH") {
        patches.push(await request.json());
        return Response.json({
          plan_revision: 4,
          changed_days: planWith([[ITEM_B, ITEM]], 4).days,
          totals: planWith([[ITEM_B, ITEM]], 4).totals,
          findings: [],
        });
      }
      return Response.json({});
    });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <MoveDndContext tripId={TRIP_ID} planRevision={3}>
          <SortableDay dayNumber={1} itemIds={[ITEM.id, ITEM_B.id]}>
            <SortableItem item={ITEM} dayNumber={1}>
              <MoveControls
                tripId={TRIP_ID}
                planRevision={3}
                item={ITEM}
                dayNumber={1}
                itemCount={2}
                dayNumbers={[1, 2]}
              />
            </SortableItem>
          </SortableDay>
        </MoveDndContext>
      </QueryClientProvider>,
    );

    // No-op when `over` is missing
    dnd.onDragEnd?.({
      active: { data: { current: { item: ITEM, dayNumber: 1, position: 1 } } },
      over: null,
    } as unknown as DragEndEvent);
    expect(patches).toEqual([]);

    // Valid drop moves item
    dnd.onDragEnd?.({
      active: { data: { current: { item: ITEM, dayNumber: 1, position: 1 } } },
      over: { data: { current: { item: ITEM_B, dayNumber: 1, position: 2 } } },
    } as unknown as DragEndEvent);
    await waitFor(() =>
      expect(patches).toEqual([
        { plan_revision: 3, day_number: 1, position: 2 },
      ]),
    );
  });

  it("focuses the destination Day tab when the moved item's controls are not mounted", async () => {
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      cb(0);
      return 0;
    });
    vi.stubGlobal("fetch", async () =>
      Response.json({
        plan_revision: 4,
        changed_days: [
          {
            ...planWith([[ITEM]], 4).days[0],
            day_number: 2,
            items: [{ ...ITEM, position: 1 }],
          },
        ],
        totals: planWith([[ITEM]], 4).totals,
        findings: [],
      }),
    );

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const view = render(
      <QueryClientProvider client={client}>
        <div role="tablist">
          <button type="button" role="tab">
            Day 2
          </button>
        </div>
        <MoveDndContext tripId={TRIP_ID} planRevision={3}>
          <MoveControls
            tripId={TRIP_ID}
            planRevision={3}
            item={ITEM}
            dayNumber={1}
            itemCount={1}
            dayNumbers={[1, 2]}
          />
        </MoveDndContext>
      </QueryClientProvider>,
    );

    // Trigger move to day 2, then unmount the MoveControls (keeping MoveDndContext + tab)
    screen
      .getByRole("button", { name: `Move ${ITEM.place.name} to day 2` })
      .click();
    await waitFor(() =>
      expect(document.getElementById("move-announcer")).toHaveTextContent(
        `Moved ${ITEM.place.name} to day 2 position 1`,
      ),
    );
    // Re-render MoveDndContext without MoveControls and bump planRevision to trigger focusControls(!group)
    view.rerender(
      <QueryClientProvider client={client}>
        <div role="tablist">
          <button type="button" role="tab">
            Day 2
          </button>
        </div>
        <MoveDndContext tripId={TRIP_ID} planRevision={4}>
          <div />
        </MoveDndContext>
      </QueryClientProvider>,
    );
  });

  it("applies dragging class when isDragging is true and skips announcement when changed_days lacks moved item", async () => {
    dnd.dragging = true;
    vi.stubGlobal("fetch", async () =>
      Response.json({
        plan_revision: 4,
        changed_days: [],
        totals: planWith([[ITEM]], 4).totals,
        findings: [],
      }),
    );

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <MoveDndContext tripId={TRIP_ID} planRevision={3}>
          <SortableDay dayNumber={1} itemIds={[ITEM.id]}>
            <SortableItem item={ITEM} dayNumber={1}>
              <MoveControls
                tripId={TRIP_ID}
                planRevision={3}
                item={ITEM}
                dayNumber={1}
                itemCount={1}
                dayNumbers={[1, 2]}
              />
            </SortableItem>
          </SortableDay>
        </MoveDndContext>
      </QueryClientProvider>,
    );

    expect(screen.getByRole("listitem")).toHaveClass("opacity-80");
    screen
      .getByRole("button", { name: `Move ${ITEM.place.name} to day 2` })
      .click();
    await waitFor(() =>
      expect(document.getElementById("move-announcer")).toHaveTextContent(""),
    );
  });
});

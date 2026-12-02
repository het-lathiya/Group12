import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import VersionsPage from "@/app/(app)/trips/[tripId]/versions/page";
import { Toaster } from "@/components/ui/sonner";

vi.mock("@/lib/auth/supabase", () => ({
  getSupabase: () => ({
    auth: {
      getSession: async () => ({ data: { session: { access_token: "t" } } }),
    },
  }),
}));
vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://api.test/api/v1");

const TRIP_ID = "00000000-0000-4000-8000-000000000002";
const nav = vi.hoisted(() => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));
vi.mock("next/navigation", () => ({
  useParams: () => ({ tripId: TRIP_ID }),
  notFound: nav.notFound,
}));
const flags = vi.hoisted(() => ({ versions: true }));
vi.mock("@/lib/flags", () => ({
  isEnabled: (name: string) => name !== "versions" || flags.versions,
}));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
const notFound = () =>
  json(
    { error: { code: "NOT_FOUND", message: "Not found.", request_id: null } },
    404,
  );

function renderPage(versions: () => Response, trip: () => Response) {
  vi.stubGlobal("fetch", async (request: Request) => {
    const path = new URL(request.url).pathname;
    if (path.endsWith("/versions")) return versions();
    if (path.endsWith("/itinerary")) return notFound();
    return trip();
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <VersionsPage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  flags.versions = true;
  nav.notFound.mockClear();
});
afterEach(() => vi.unstubAllGlobals());

it("shows the not-found state when API-36 returns 404 for a foreign trip", async () => {
  renderPage(notFound, notFound);

  expect(await screen.findByText("Trip not found")).toBeInTheDocument();
  expect(
    screen.getByRole("link", { name: "Back to dashboard" }),
  ).toHaveAttribute("href", "/dashboard");
  expect(screen.queryByText("No itinerary yet")).not.toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: "Generate a plan" }),
  ).not.toBeInTheDocument();
});

it("keeps the no-itinerary state for the owner's empty versions list", async () => {
  renderPage(
    () => json([]),
    () => json({ id: TRIP_ID }),
  );

  expect(await screen.findByText("No itinerary yet")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Generate a plan" })).toHaveAttribute(
    "href",
    `/trips/${TRIP_ID}/generate`,
  );
  expect(screen.queryByText("Trip not found")).not.toBeInTheDocument();
});

it("calls notFound when the versions flag is off", () => {
  flags.versions = false;
  expect(() => render(<VersionsPage />)).toThrow("NEXT_NOT_FOUND");
  expect(nav.notFound).toHaveBeenCalled();
});

it("shows error state with retry when loading versions or itinerary fails", async () => {
  let failVersions = 2;
  let failItinerary = 2;
  vi.stubGlobal("fetch", async (request: Request) => {
    const path = new URL(request.url).pathname;
    if (path.endsWith("/versions")) {
      if (failVersions-- > 0) {
        return json(
          {
            error: {
              code: "INTERNAL",
              message: "Versions error.",
              request_id: "r-v",
            },
          },
          500,
        );
      }
      return json([]);
    }
    if (path.endsWith("/itinerary")) {
      if (failItinerary-- > 0) {
        return json(
          {
            error: {
              code: "INTERNAL",
              message: "Itinerary error.",
              request_id: "r-i",
            },
          },
          500,
        );
      }
      return notFound();
    }
    return json({ id: TRIP_ID });
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <VersionsPage />
    </QueryClientProvider>,
  );

  fireEvent.click(
    await screen.findByRole("button", { name: "Try again" }, { timeout: 3000 }),
  );
  expect(await screen.findByText("No itinerary yet")).toBeInTheDocument();
});

it("saves a named version, restores a version, and displays save/restore errors", async () => {
  const user = userEvent.setup();
  let failSave = false;
  let failRestore = false;
  const versionsList = [
    {
      id: "v-1",
      version_no: 1,
      name: "Initial draft",
      reason: "manual",
      kind: "named",
      plan_revision: 1,
      validation_summary: { errors: 0, warnings: 0, infos: 0 },
      generation_id: null,
      created_at: "2026-11-15T10:00:00Z",
    },
  ];
  vi.stubGlobal("fetch", async (request: Request) => {
    const path = new URL(request.url).pathname;
    if (path.endsWith("/itinerary")) {
      return json({
        trip_id: TRIP_ID,
        plan_revision: 3,
        version_id: null,
        is_current: true,
        plan_stale: false,
        source: null,
        days: [],
        findings: [],
        totals: {
          currency: "INR",
          estimate: { min: "0.00", max: "0.00" },
          planning_total: "0.00",
          complete: true,
          incomplete_count: 0,
        },
      });
    }
    if (path.endsWith("/versions") && request.method === "GET") {
      return json(versionsList);
    }
    if (path.endsWith("/versions") && request.method === "POST") {
      if (failSave) {
        return json(
          {
            error: {
              code: "CONFLICT",
              message: "Duplicate version name.",
              request_id: "r-sv",
            },
          },
          409,
        );
      }
      return json(
        {
          id: "v-2",
          version_no: 2,
          name: "Saved v2",
          reason: "manual",
          kind: "named",
          plan_revision: 3,
          validation_summary: { errors: 0, warnings: 0, infos: 0 },
          generation_id: null,
          created_at: "2026-11-16T10:00:00Z",
        },
        201,
      );
    }
    if (path.endsWith("/restore")) {
      if (failRestore) {
        return json(
          {
            error: {
              code: "STALE_PLAN",
              message: "Plan changed.",
              request_id: "r-rs",
            },
          },
          409,
        );
      }
      return json({ plan_revision: 4 });
    }
    return json({ id: TRIP_ID });
  });

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <VersionsPage />
      <Toaster />
    </QueryClientProvider>,
  );

  const input = await screen.findByLabelText("Version name");
  await user.type(input, "  Saved v2 ");
  await user.click(screen.getByRole("button", { name: "Save version" }));
  expect(await screen.findByText("Version saved")).toBeInTheDocument();
  expect(input).toHaveValue("");

  // Restore error shows alert when saveVersion.error is null, then restore success shows toast
  failRestore = true;
  await user.click(screen.getByRole("button", { name: /Restore/i }));
  await user.click(await screen.findByRole("button", { name: "Restore" }));
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent("Plan changed."),
  );

  failRestore = false;
  await user.click(screen.getByRole("button", { name: /Restore/i }));
  await user.click(await screen.findByRole("button", { name: "Restore" }));
  expect(await screen.findByText("Version 1 restored")).toBeInTheDocument();

  // Save error shows alert
  failSave = true;
  await user.type(input, "Dup");
  await user.click(screen.getByRole("button", { name: "Save version" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Duplicate version name.",
  );
});

function stubLoaded(itinerary: unknown, versions: unknown, posts: string[]) {
  vi.stubGlobal("fetch", async (request: Request) => {
    const path = new URL(request.url).pathname;
    if (request.method === "POST") posts.push(path);
    if (path.endsWith("/itinerary")) return json(itinerary);
    if (path.endsWith("/versions")) return json(versions);
    return json({ id: TRIP_ID });
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <VersionsPage />
    </QueryClientProvider>,
  );
}

it("does not save a version when the itinerary has no plan revision", async () => {
  const posts: string[] = [];
  stubLoaded({ trip_id: TRIP_ID, days: [], findings: [] }, [], posts);

  fireEvent.change(await screen.findByLabelText("Version name"), {
    target: { value: "Draft" },
  });
  fireEvent.submit(screen.getByLabelText("Version name").closest("form")!);

  await new Promise((resolve) => setTimeout(resolve, 20));
  expect(posts).toEqual([]);
});

it("renders no body when the versions response is empty", async () => {
  const posts: string[] = [];
  stubLoaded(
    { trip_id: TRIP_ID, plan_revision: 1, days: [], findings: [] },
    null,
    posts,
  );

  await waitFor(() =>
    expect(screen.queryByText("Loading versions")).not.toBeInTheDocument(),
  );
  expect(screen.queryByLabelText("Version name")).not.toBeInTheDocument();
  expect(screen.queryByText("No itinerary yet")).not.toBeInTheDocument();
});

it("renders no body when the itinerary response is empty", async () => {
  stubLoaded(null, [], []);

  await waitFor(() =>
    expect(screen.queryByText("Loading versions")).not.toBeInTheDocument(),
  );
  expect(screen.queryByLabelText("Version name")).not.toBeInTheDocument();
});

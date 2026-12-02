import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";

import ItineraryPage from "@/app/(app)/trips/[tripId]/itinerary/page";
import { CURRENT_VERSION, queryKeys } from "@/lib/api/queries";
import type { components } from "@/lib/api/schema";
import { ITEM, planWith, TRIP_ID } from "./fixtures";

vi.mock("@/lib/auth/supabase", () => ({
  getSupabase: () => ({
    auth: {
      getSession: async () => ({ data: { session: { access_token: "t" } } }),
    },
  }),
}));
const router = { push: vi.fn() };
vi.mock("next/navigation", () => ({
  useParams: () => ({ tripId: TRIP_ID }),
  useRouter: () => router,
}));
const flags = vi.hoisted(() => ({ regeneration: true, versions: true }));
vi.mock("@/lib/flags", () => ({
  isEnabled: (name: string) =>
    name === "regeneration"
      ? flags.regeneration
      : name === "versions"
        ? flags.versions
        : true,
}));
vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://api.test/api/v1");

function setup() {
  const posts: { path: string; body: unknown }[] = [];
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  let plan = planWith([[ITEM]], 7);
  client.setQueryData(queryKeys.itinerary(TRIP_ID, CURRENT_VERSION), plan);
  const genId = "00000000-0000-4000-8000-0000000000e1";
  const generation = (status: "queued" | "completed") => ({
    id: genId,
    trip_id: TRIP_ID,
    status,
    outcome: status === "completed" ? "fallback_rule_based" : null,
    scope: "full",
    day_number: null,
    repair_attempts: 0,
  });
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  vi.stubGlobal("fetch", async (request: Request) => {
    const path = new URL(request.url).pathname;
    if (request.method === "POST") {
      posts.push({ path, body: await request.json() });
      return Response.json(generation("queued"), { status: 202 });
    }
    if (path.includes("/generations/")) {
      plan = {
        ...planWith([[ITEM]], 8),
        source: {
          generation_id: genId,
          provider: "MOCK",
          outcome: "fallback_rule_based",
        },
      };
      return Response.json(generation("completed"));
    }
    if (path.endsWith("/itinerary")) return Response.json(plan);
    if (path.endsWith("/preferences"))
      return Response.json({ must_visit_places: [] });
    return Response.json({ id: TRIP_ID });
  });
  const invalidate = vi.spyOn(client, "invalidateQueries");
  render(
    <QueryClientProvider client={client}>
      <ItineraryPage />
    </QueryClientProvider>,
  );
  return { posts, client, invalidate, user: userEvent.setup() };
}

afterEach(() => {
  vi.unstubAllGlobals();
  flags.regeneration = true;
  flags.versions = true;
});

it("IMP-607: confirms the whole plan, polls progress and invalidates all derived views", async () => {
  const { posts, client, invalidate, user } = setup();
  await user.click(
    await screen.findByRole("button", { name: "Regenerate all" }),
  );
  await user.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Cancel" }),
  );
  expect(posts).toEqual([]);
  await user.click(screen.getByRole("button", { name: "Regenerate all" }));
  within(screen.getByRole("dialog"))
    .getByRole("button", { name: "Regenerate all" })
    .focus();
  await user.keyboard("{Enter}");
  await waitFor(() => expect(posts).toHaveLength(1));
  expect(posts[0]).toEqual({
    path: `/api/v1/trips/${TRIP_ID}/itinerary/regenerate`,
    body: { plan_revision: 7, mode: "ai" },
  });
  expect(
    await screen.findByRole("region", { name: "Progress" }),
  ).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Regenerate all" })).toBeDisabled();
  expect(
    await screen.findByText("Regeneration complete.", {}, { timeout: 6000 }),
  ).toBeInTheDocument();
  expect(
    client.getQueryData<components["schemas"]["ItineraryOut"]>(
      queryKeys.itinerary(TRIP_ID, CURRENT_VERSION),
    )?.plan_revision,
  ).toBe(8);
  for (const key of [
    ["itinerary", TRIP_ID],
    ["costs", TRIP_ID],
    ["warnings", TRIP_ID],
    ["versions", TRIP_ID],
  ]) {
    expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
  }
  expect(
    await screen.findByText(
      "Built by rules because the AI service was unavailable or its answer failed checks",
    ),
  ).toBeInTheDocument();
  client.clear();
});

it("IMP-607: day control posts its day and current revision", async () => {
  const { posts, user, client } = setup();
  screen.getByRole("button", { name: "Regenerate day 1" }).focus();
  await user.keyboard("{Enter}");
  await waitFor(() => expect(posts).toHaveLength(1));
  expect(posts[0]).toEqual({
    path: `/api/v1/trips/${TRIP_ID}/itinerary/days/1/regenerate`,
    body: { plan_revision: 7, mode: "ai" },
  });
  client.clear();
});

it("IMP-607 TC-372: hides both entry points when switched off", () => {
  flags.regeneration = false;
  const { client } = setup();
  expect(
    screen.queryByRole("button", { name: /Regenerate/ }),
  ).not.toBeInTheDocument();
  client.clear();
});

it("handles regeneration error paths: GENERATION_IN_PROGRESS with/without id, ai_notice, AI_QUOTA_REACHED, retry, non-Error, and versions off", async () => {
  flags.versions = false;
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const plan = planWith([[ITEM]], 7);
  client.setQueryData(queryKeys.itinerary(TRIP_ID, CURRENT_VERSION), plan);

  let mode:
    | "in_progress_id"
    | "in_progress_no_id"
    | "ai_notice"
    | "quota"
    | "non_error"
    | "ok" = "in_progress_no_id";

  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  vi.stubGlobal("fetch", async (request: Request) => {
    const path = new URL(request.url).pathname;
    if (request.method === "PATCH" && path === "/api/v1/me") {
      return Response.json({ ai_notice_ack_at: "2026-11-01T10:00:00Z" });
    }
    if (request.method === "POST" && path.endsWith("/regenerate")) {
      if (mode === "in_progress_no_id") {
        return Response.json(
          {
            error: {
              code: "GENERATION_IN_PROGRESS",
              message: "Already running.",
              request_id: "r1",
              details: [],
              retry_after_s: null,
            },
          },
          { status: 409 },
        );
      }
      if (mode === "in_progress_id") {
        return Response.json(
          {
            error: {
              code: "GENERATION_IN_PROGRESS",
              message: "Already running.",
              request_id: "r2",
              details: [{ field: "generation_id", message: "gen-active" }],
              retry_after_s: null,
            },
          },
          { status: 409 },
        );
      }
      if (mode === "ai_notice") {
        mode = "quota";
        return Response.json(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: "Notice needed.",
              request_id: "r3",
              details: [{ field: "ai_notice", message: "Accept first" }],
              retry_after_s: null,
            },
          },
          { status: 422 },
        );
      }
      if (mode === "quota") {
        return Response.json(
          {
            error: {
              code: "AI_QUOTA_REACHED",
              message: "Quota reached.",
              request_id: "r4",
              details: [],
              retry_after_s: null,
            },
          },
          { status: 429 },
        );
      }
      if (mode === "non_error") {
        throw "offline-string";
      }
      return Response.json(
        {
          id: "gen-ok",
          trip_id: TRIP_ID,
          status: "queued",
          scope: "full",
          day_number: null,
          repair_attempts: 0,
        },
        { status: 202 },
      );
    }
    if (path.includes("/generations/")) {
      return Response.json({
        id: "gen-active",
        trip_id: TRIP_ID,
        status: "failed",
        failure_reason: "internal",
        failure_message: "Failed.",
        next_action: "retry",
        repair_attempts: 0,
      });
    }
    if (path.endsWith("/itinerary")) return Response.json(plan);
    if (path.endsWith("/preferences"))
      return Response.json({ must_visit_places: [] });
    return Response.json({ id: TRIP_ID });
  });

  const user = userEvent.setup();
  render(
    <QueryClientProvider client={client}>
      <ItineraryPage />
    </QueryClientProvider>,
  );

  // Confirm dialog with versions flag off
  await user.click(
    await screen.findByRole("button", { name: "Regenerate all" }),
  );
  expect(
    screen.getByText(/A backup of your current plan is kept\./),
  ).toBeInTheDocument();
  await user.click(
    within(screen.getByRole("dialog")).getByRole("button", {
      name: "Regenerate all",
    }),
  );

  expect(
    await screen.findByText("Regeneration could not start"),
  ).toBeInTheDocument();

  // Retry -> ai_notice -> PrivacyNotice -> acknowledge -> AI_QUOTA_REACHED
  mode = "ai_notice";
  await user.click(screen.getByRole("button", { name: "Try again" }));
  await user.click(
    await screen.findByRole("button", { name: "I understand, continue" }),
  );
  const rbBtn = await screen.findByRole("button", {
    name: "Build a rule-based plan",
  });

  // Rule-based button triggers non_error string rejection -> OFFLINE_MESSAGE
  mode = "non_error";
  await user.click(rbBtn);
  expect(
    await screen.findByText(/The server could not be reached/),
  ).toBeInTheDocument();

  // Retry -> GENERATION_IN_PROGRESS with generation_id -> shows GenerationProgress failed -> Retry/RuleBased
  mode = "in_progress_id";
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("Failed.")).toBeInTheDocument();
  mode = "ok";
  await user.click(screen.getByRole("button", { name: "Try again" }));
  await waitFor(() =>
    expect(
      screen.getByRole("region", { name: "Progress" }),
    ).toBeInTheDocument(),
  );
  client.clear();
}, 15_000);

it("covers mobile disabled edits during generation, duplicate-flight guard, and provider_quota_exhausted rule-based fallback", async () => {
  const modes: string[] = [];
  let resolvePost!: (res: Response) => void;
  let holdFirstPost = true;
  vi.stubGlobal("matchMedia", () => ({
    matches: false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
  vi.stubGlobal("fetch", async (request: Request) => {
    const path = new URL(request.url).pathname;
    if (request.method === "POST" && path.endsWith("/regenerate")) {
      const body = (await request.json()) as { mode?: string };
      modes.push(body.mode ?? "ai");
      if (holdFirstPost) {
        holdFirstPost = false;
        return new Promise<Response>((resolve) => {
          resolvePost = resolve;
        });
      }
      return Response.json(
        {
          id: "gen-rb",
          trip_id: TRIP_ID,
          status: "completed",
          scope: "full",
          day_number: null,
          repair_attempts: 0,
        },
        { status: 202 },
      );
    }
    if (path.includes("/generations/gen-fail")) {
      return Response.json({
        id: "gen-fail",
        trip_id: TRIP_ID,
        status: "failed",
        scope: "full",
        day_number: null,
        repair_attempts: 0,
        failure_reason: "provider_quota_exhausted",
        failure_message: "Quota exhausted.",
        next_action: "retry",
        outcome: "failed",
      });
    }
    return Response.json(planWith([[ITEM]], 7));
  });

  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  client.setQueryData(
    queryKeys.itinerary(TRIP_ID, CURRENT_VERSION),
    planWith([[ITEM]], 7),
  );
  const user = userEvent.setup();
  render(
    <QueryClientProvider client={client}>
      <ItineraryPage />
    </QueryClientProvider>,
  );

  // Trigger two fast clicks on confirm while POST is pending to hit inFlight.current guard
  await user.click(screen.getByRole("button", { name: "Regenerate all" }));
  const confirm = within(await screen.findByRole("dialog")).getByRole(
    "button",
    { name: "Regenerate all" },
  );
  act(() => {
    confirm.click();
    confirm.click();
  });
  await waitFor(() => expect(modes).toEqual(["ai"]));

  resolvePost(
    Response.json(
      {
        id: "gen-fail",
        trip_id: TRIP_ID,
        status: "failed",
        scope: "full",
        day_number: null,
        repair_attempts: 0,
        failure_reason: "provider_quota_exhausted",
        failure_message: "Quota exhausted.",
        next_action: "retry",
        outcome: "failed",
      },
      { status: 202 },
    ),
  );

  // Mobile layout shows disabled edits and GenerationProgress offers Build a rule-based plan
  const ruleBasedBtn = await screen.findByRole("button", {
    name: "Build a rule-based plan",
  });
  expect(
    screen.queryByRole("button", { name: /Edit time/ }),
  ).not.toBeInTheDocument();
  await user.click(ruleBasedBtn);
  await waitFor(() => expect(modes).toEqual(["ai", "rule_based"]));
  client.clear();
});

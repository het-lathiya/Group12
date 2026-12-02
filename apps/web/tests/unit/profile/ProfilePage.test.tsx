import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import ProfilePage from "@/app/(app)/profile/page";
import { Toaster } from "@/components/ui/sonner";
import { ApiError } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

vi.mock("@/lib/auth/supabase", () => ({
  getSupabase: () => ({
    auth: {
      getSession: async () => ({ data: { session: { access_token: "t" } } }),
    },
  }),
}));
vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://api.test/api/v1");

const PROFILE: components["schemas"]["Profile"] = {
  id: "00000000-0000-4000-8000-000000000009",
  email: "traveller@example.test",
  display_name: "Asha",
  home_country: "IN",
  preferred_currency: "INR",
  default_preferences: {},
  ai_notice_ack_at: null,
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <ProfilePage />
      <Toaster />
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("ProfilePage", () => {
  it("shows loading state, error state with retry, and saves profile with success, validation details, ApiError, and network error", async () => {
    const user = userEvent.setup();
    let failGet = true;
    let patchMode: "ok" | "validation" | "api_error" | "network" = "ok";

    vi.stubGlobal("fetch", async (request: Request) => {
      if (request.method === "GET") {
        if (failGet) {
          failGet = false;
          return json(
            {
              error: {
                code: "INTERNAL",
                message: "Cannot load.",
                request_id: "req-get",
                details: [],
                retry_after_s: null,
              },
            },
            500,
          );
        }
        return json(PROFILE);
      }
      if (patchMode === "validation") {
        return json(
          {
            error: {
              code: "VALIDATION_ERROR",
              message: "Invalid.",
              request_id: "req-val",
              details: [
                { field: "display_name", message: "Server says too short." },
              ],
              retry_after_s: null,
            },
          },
          422,
        );
      }
      if (patchMode === "api_error") {
        return json(
          {
            error: {
              code: "INTERNAL",
              message: "Save failed on server.",
              request_id: "req-save",
              details: [],
              retry_after_s: null,
            },
          },
          500,
        );
      }
      if (patchMode === "network") {
        throw new TypeError("network down");
      }
      return json(PROFILE);
    });

    renderPage();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Loading your profile",
    );
    expect(
      screen.getByText("Your name and the defaults for new trips."),
    ).toBeInTheDocument();

    await user.click(await screen.findByRole("button", { name: "Try again" }));

    expect(
      await screen.findByText("traveller@example.test"),
    ).toBeInTheDocument();

    // Success save
    await user.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByText("Profile saved")).toBeInTheDocument();

    // Validation 422 details mapped back to field
    patchMode = "validation";
    await user.click(screen.getByRole("button", { name: "Save profile" }));
    expect(
      await screen.findByText("Server says too short."),
    ).toBeInTheDocument();

    // Non-validation ApiError shows toast
    patchMode = "api_error";
    await user.click(screen.getByRole("button", { name: "Save profile" }));
    await waitFor(() =>
      expect(screen.getByText("Save failed on server.")).toBeInTheDocument(),
    );

    // Non-ApiError shows fallback toast
    patchMode = "network";
    await user.click(screen.getByRole("button", { name: "Save profile" }));
    expect(
      await screen.findByText("The profile could not be saved. Try again."),
    ).toBeInTheDocument();

    expect(ApiError).toBeDefined();
  }, 15_000);
});

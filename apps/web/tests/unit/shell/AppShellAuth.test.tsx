import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  pathname: "/dashboard" as string | null,
  params: {} as Record<string, string>,
  signOut: vi.fn(async () => {}),
  versionsEnabled: true,
}));

vi.mock("next/navigation", () => ({
  usePathname: () => state.pathname,
  useParams: () => state.params,
}));

vi.mock("@/components/shell/AuthGuard", () => ({
  useAuth: () => ({
    user: { id: "u-1", email: "traveller@example.test" },
    signOut: state.signOut,
  }),
}));

vi.mock("@/lib/flags", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/flags")>();
  return {
    ...actual,
    isEnabled: (name: Parameters<typeof actual.isEnabled>[0]) =>
      name === "versions" ? state.versionsEnabled : actual.isEnabled(name),
  };
});

import { AppShell } from "@/components/shell/AppShell";

describe("AppShell AccountMenu and flags", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    state.pathname = "/dashboard/sub";
    state.params = {};
    state.versionsEnabled = true;
  });

  it("opens AccountMenu, shows user email, and calls signOut on Sign out", async () => {
    const user = userEvent.setup();
    render(
      <AppShell>
        <p>Content</p>
      </AppShell>,
    );

    const nav = screen.getAllByRole("navigation", { name: "Main" })[0];
    expect(within(nav).getByRole("link", { name: "Trips" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await user.click(screen.getByRole("button", { name: "Account menu" }));
    expect(
      await screen.findByText("traveller@example.test"),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("menuitem", { name: "Sign out" }));
    expect(state.signOut).toHaveBeenCalledTimes(1);
  });

  it("hides Versions when versions flag is off and handles null pathname", () => {
    state.versionsEnabled = false;
    state.pathname = null;
    render(
      <AppShell>
        <p>Content</p>
      </AppShell>,
    );
    const nav = screen.getAllByRole("navigation", { name: "Main" })[0];
    expect(within(nav).queryByText("Versions")).not.toBeInTheDocument();
  });
});

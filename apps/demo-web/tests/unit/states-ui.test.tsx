import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import Link from "next/link";
import { describe, expect, it, vi } from "vitest";
import { ConfigErrorScreen, Empty, ErrorBox, FullPageSpinner } from "@/components/states";
import { AppNav, Footer, Icon, Logo, TripHeader } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { auth, observeNavigation, session } from "../helpers/auth";
import { trip } from "../helpers/fixtures";
import { navigation } from "../helpers/navigation";

it("renders useful loading and empty states with an actionable next step", () => {
  render(<><FullPageSpinner text="Checking your session…" /><Empty icon="map" title="No itinerary yet" text="Generate one first." action={<Link href="/trips/trip-1/generate/">Generate itinerary</Link>} /></>);
  expect(screen.getByText("Checking your session…")).toBeVisible();
  expect(screen.getByText("No itinerary yet")).toBeVisible();
  expect(screen.getByRole("link", { name: "Generate itinerary" })).toHaveAttribute("href", expect.stringMatching(/^\/trips\/trip-1\/generate\/?$/));
});
it("shows field-specific API errors and retries only on request", () => {
  const retry = vi.fn();
  render(<ErrorBox error={new ApiError(422, "VALIDATION_ERROR", "Invalid date", [{ field: "start", message: "too early" }])} onRetry={retry} />);
  expect(screen.getByText("Invalid date (start: too early)")).toBeVisible(); expect(retry).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Try again" })); expect(retry).toHaveBeenCalledOnce();
});
it("explains missing configuration and offers a home link", () => {
  render(<ConfigErrorScreen message="Public auth settings are missing." />);
  expect(screen.getByRole("heading", { name: "Environment setup required" })).toBeVisible();
  expect(screen.getByText("Public auth settings are missing.")).toBeVisible();
  expect(screen.getByRole("link", { name: /Back to home/ })).toHaveAttribute("href", "/");
});
it("keeps icon glyphs decorative and the brand link accessible", () => {
  const { container } = render(<><Icon name="map" fill /><Logo /></>);
  expect(container.querySelector("span.ms")).toHaveAttribute("aria-hidden", "true");
  expect(screen.getByRole("link", { name: "TripBook" })).toHaveAttribute("href", "/");
});
it("links the actual trip tabs and discloses stale or saved state", () => {
  navigation.pathname = "/trips/trip-1/costs/";
  render(<TripHeader trip={{ ...trip, adults: 1, children: 0, plan_stale: true }} tripId={trip.id} />);
  expect(screen.getByRole("heading", { name: trip.title })).toBeVisible();
  expect(screen.getByRole("link", { name: "Costs" })).toHaveAttribute("href", expect.stringMatching(/^\/trips\/trip-1\/costs\/?$/));
  expect(screen.getByText("Plan out of date")).toBeVisible(); expect(screen.getByText("1 Traveller")).toBeVisible();
  expect(screen.getByRole("link", { name: /Regenerate/ })).toHaveAttribute("href", expect.stringMatching(/^\/trips\/trip-1\/generate\/?$/));
});

describe("environment badge", () => {
  it.each(["Production", "Staging", "Local"])("shows the configured %s label", (label) => {
    vi.stubEnv("NEXT_PUBLIC_ENV_LABEL", ` ${label} `);
    render(<AppNav />);
    expect(screen.getByText(label)).toBeVisible();
    expect(screen.queryByText("Live • staging API")).not.toBeInTheDocument();
  });
  it.each([undefined, "", "   "])("hides the badge when the label is %s", (label) => {
    vi.stubEnv("NEXT_PUBLIC_ENV_LABEL", label);
    render(<AppNav />);
    expect(screen.getByRole("banner")).not.toHaveTextContent(/Production|Staging|Local|staging API/);
    expect(screen.queryByText("", { selector: ".bg-mint-wash" })).not.toBeInTheDocument();
  });
});

describe("account menu", () => {
  it("shows the signed-in user and dismisses on Escape or outside click", async () => {
    auth.getSession.mockResolvedValue({ data: { session } }); render(<AppNav />);
    const menu = await screen.findByRole("button", { name: "Account menu TT" });
    fireEvent.click(menu); expect(screen.getByText("traveller@example.test")).toBeVisible();
    fireEvent.keyDown(document, { key: "Escape" }); expect(screen.queryByText("traveller@example.test")).not.toBeInTheDocument();
    fireEvent.click(menu); fireEvent.mouseDown(document.body); expect(screen.queryByText("traveller@example.test")).not.toBeInTheDocument();
  });
  it("signs out through the auth boundary", async () => {
    auth.getSession.mockResolvedValue({ data: { session } }); render(<AppNav />);
    fireEvent.click(await screen.findByRole("button", { name: "Account menu TT" }));
    const assign = observeNavigation();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Sign out" })));
    await waitFor(() => expect(auth.signOut).toHaveBeenCalledOnce()); expect(assign).toHaveBeenCalledWith("/sign-in/");
  });
});
it.each(["Privacy", "Terms", "Support"])("opens and closes the %s information dialog", (name) => {
  render(<Footer />); fireEvent.click(screen.getByRole("button", { name }));
  expect(screen.getByRole("dialog")).toBeVisible();
  fireEvent.keyDown(document, { key: "Escape" }); expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name }));
  fireEvent.click(screen.getAllByRole("button", { name: "Close" })[0]);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

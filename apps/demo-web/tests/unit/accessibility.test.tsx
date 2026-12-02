import { fireEvent, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import Dashboard from "@/app/(app)/dashboard/page";
import NewTrip from "@/app/(app)/trips/new/page";
import Explore from "@/app/(app)/trips/[tripId]/explore/page";
import { ErrorBox } from "@/components/states";
import { AppNav } from "@/components/ui";
import { apiMock, resetApi } from "../helpers/api-mock";
import { navigation } from "../helpers/navigation";
import { renderPage, renderTrip } from "../helpers/render";

vi.mock("@/lib/api", async (original) => ({ ...await original<typeof import("@/lib/api")>(), api: (await import("../helpers/api-mock")).apiMock }));
vi.mock("@/components/map", () => ({ TripMap: () => null }));
beforeEach(resetApi);

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

it("moves focus to each trip step's heading, but not when the form first opens", async () => {
  renderPage(<NewTrip />);
  fireEvent.click(await screen.findByRole("button", { name: /Sampleton/ }));
  expect(screen.getByRole("heading", { name: "Where do you want to go?" })).not.toHaveFocus();
  for (const name of ["When, and who's coming?", "What's your vibe?", "Looks good?"]) {
    click("Continue");
    await waitFor(() => expect(screen.getByRole("heading", { name })).toHaveFocus());
  }
  click("Back");
  await waitFor(() => expect(screen.getByRole("heading", { name: "What's your vibe?" })).toHaveFocus());
});

it("keeps focus in the must-visit section after adding and removing a place", async () => {
  renderPage(<NewTrip />);
  fireEvent.click(await screen.findByRole("button", { name: /Sampleton/ }));
  click("Continue"); click("Continue");
  fireEvent.change(await screen.findByRole("searchbox", { name: "Search must-visit places" }), { target: { value: "obs" } });
  fireEvent.click(await screen.findByRole("button", { name: "Add Sample Observatory" }));
  const heading = screen.getByRole("heading", { name: /^Must-visit places/ });
  expect(heading).toHaveFocus();
  heading.blur(); click("Remove Sample Observatory");
  expect(heading).toHaveFocus();
});

it("keeps focus on the filters after Near here and Clear distance", async () => {
  renderTrip(<Explore />, "explore");
  fireEvent.click(await screen.findByRole("button", { name: "Near here: Sample Observatory" }));
  const filters = screen.getByRole("group", { name: "Price and distance filters" });
  expect(filters).toHaveFocus();
  filters.blur(); click("Clear distance");
  expect(filters).toHaveFocus();
});

it("says which dashboard filter is on and names the trip each button changes", async () => {
  renderPage(<Dashboard />);
  for (const action of ["Duplicate", "Archive", "Delete"]) expect(await screen.findByRole("button", { name: `${action} trip: Sampleton weekend` })).toBeVisible();
  click("draft");
  expect(screen.getByRole("button", { name: "draft" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByRole("button", { name: "all" })).toHaveAttribute("aria-pressed", "false");
});

it("announces pop-up messages", async () => {
  apiMock.latestItinerary.mockRejectedValue(new Error("Latest unavailable"));
  renderPage(<Dashboard />); click("Open latest");
  expect((await screen.findByText("Latest unavailable")).closest("[aria-live]")).toHaveAttribute("aria-live", "polite");
});

it("marks the current page in both menus", () => {
  navigation.pathname = "/trips/new/";
  renderPage(<AppNav />);
  const current = screen.getAllByRole("link", { name: "New Trip" });
  expect(current).toHaveLength(2);
  current.forEach((link) => expect(link).toHaveAttribute("aria-current", "page"));
});

it("shows errors in the error colour, not the action green", () => {
  renderPage(<ErrorBox error={new Error("Failed")} />);
  expect(screen.getByRole("alert").outerHTML).toContain("text-danger");
  expect(screen.getByRole("alert").outerHTML).not.toContain("moss");
});

import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Dashboard from "@/app/(app)/dashboard/page";
import NewTrip from "@/app/(app)/trips/new/page";
import Costs from "@/app/(app)/trips/[tripId]/costs/page";
import Edit from "@/app/(app)/trips/[tripId]/edit/page";
import Explore from "@/app/(app)/trips/[tripId]/explore/page";
import Itinerary from "@/app/(app)/trips/[tripId]/itinerary/page";
import Summary from "@/app/(app)/trips/[tripId]/summary/page";
import type { Trip } from "@/lib/api";
import { apiMock, resetApi } from "../helpers/api-mock";
import * as fixture from "../helpers/fixtures";
import { navigation } from "../helpers/navigation";
import { renderPage, renderTrip } from "../helpers/render";

vi.mock("@/lib/api", async (original) => ({ ...await original<typeof import("@/lib/api")>(), api: (await import("../helpers/api-mock")).apiMock }));
vi.mock("@/components/map", () => ({ TripMap: () => null }));
beforeEach(resetApi);

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const heading = (name: string) => screen.findByRole("heading", { name });
const draftTrip: Trip = { ...fixture.trip, id: "draft-1", title: "2 days in Sampleton", start_date: "2099-01-01", end_date: "2099-01-02", status: "draft", has_itinerary: false, budget: null, adults: 3, children: 1, group_needs: ["older_adults", "children"] };

describe("trip form (FR-009, FR-010, FR-013)", () => {
  it("saves must-visit places and step-free access, and explains every choice", async () => {
    renderPage(<NewTrip />);
    fireEvent.click(await screen.findByRole("button", { name: /Sampleton/ }));
    click("Continue"); click("Continue"); await heading("What's your vibe?");
    expect(apiMock.createTrip).toHaveBeenCalledOnce(); expect(apiMock.savePreferences).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox", { name: /Step-free access needed/ }));
    fireEvent.change(screen.getByRole("searchbox", { name: "Search must-visit places" }), { target: { value: "obs" } });
    fireEvent.click(await screen.findByRole("button", { name: "Add Sample Observatory" }));
    expect(apiMock.places).toHaveBeenCalledWith({ destination_id: "city-1", q: "obs", limit: 8 });
    fireEvent.change(screen.getByRole("combobox", { name: "Accommodation" }), { target: { value: "mid_range" } });
    click("Continue"); await heading("Looks good?");
    expect(apiMock.savePreferences).toHaveBeenCalledWith("trip-1", expect.objectContaining({ accommodation_type: "mid_range", step_free_required: true, must_visit_place_ids: ["place-3"] }));
    expect(screen.getByText("Sample Observatory")).toBeVisible();
    const effects = screen.getByRole("region", { name: "How your choices are used" });
    expect(effects).toHaveTextContent("Interests: Ranks places"); expect(effects).toHaveTextContent("Step-free access: Filters places"); expect(effects).toHaveTextContent("Notes: Note only");
  });
  it("stops at 10 must-visit places and allows one to be removed", async () => {
    const places = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}`, name: `Stop ${i}` }));
    navigation.query = "draft=draft-1"; apiMock.trip.mockResolvedValue(draftTrip);
    apiMock.preferences.mockResolvedValue({ ...fixture.preferences, must_visit_places: places });
    renderPage(<NewTrip />); await heading("When, and who's coming?"); click("Continue"); await heading("What's your vibe?");
    expect(screen.getByRole("searchbox", { name: "Search must-visit places" })).toBeDisabled();
    click("Remove Stop 4"); expect(screen.getByRole("searchbox", { name: "Search must-visit places" })).toBeEnabled();
  });
  it("restores a draft and updates it without creating another trip or losing hidden choices", async () => {
    navigation.query = "draft=draft-1"; apiMock.trip.mockResolvedValue(draftTrip); apiMock.updateTrip.mockResolvedValue(draftTrip);
    renderPage(<NewTrip />); await heading("When, and who's coming?");
    expect(screen.getByLabelText("Start", { exact: true })).toHaveValue("2099-01-01");
    fireEvent.change(screen.getByLabelText("End", { exact: true }), { target: { value: "2099-01-03" } });
    click("Continue"); await heading("What's your vibe?");
    expect(screen.getByRole("button", { name: "Museums" })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("checkbox", { name: /Step-free access needed/ })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: "Set a total budget" })).not.toBeChecked();
    click("Continue"); await heading("Looks good?");
    expect(apiMock.createTrip).not.toHaveBeenCalled();
    expect(apiMock.updateTrip).toHaveBeenLastCalledWith("draft-1", expect.objectContaining({ title: "3 days in Sampleton", end_date: "2099-01-03", adults: 3, children: 1, budget: null, group_needs: ["older_adults", "children"] }));
    expect(apiMock.savePreferences).toHaveBeenCalledWith("draft-1", expect.objectContaining({ interests: ["museum"], accommodation_type: "premium", notes: "No early starts", must_visit_place_ids: ["place-3"] }));
  });
  it("keeps a custom title", async () => {
    navigation.query = "draft=draft-1"; apiMock.trip.mockResolvedValue({ ...draftTrip, title: "Anniversary" });
    renderPage(<NewTrip />); await heading("When, and who's coming?"); click("Continue"); await heading("What's your vibe?");
    expect(apiMock.updateTrip).toHaveBeenCalledWith("draft-1", expect.objectContaining({ title: "Anniversary" }));
  });
  it("keeps the traveller on the dates step when the draft cannot be saved", async () => {
    apiMock.createTrip.mockRejectedValueOnce(new Error("Draft unavailable"));
    renderPage(<NewTrip />); fireEvent.click(await screen.findByRole("button", { name: /Sampleton/ })); click("Continue"); click("Continue");
    expect(await screen.findByText("Draft unavailable")).toBeVisible(); expect(await heading("When, and who's coming?")).toBeVisible();
    click("Continue"); await heading("What's your vibe?"); expect(apiMock.createTrip).toHaveBeenCalledTimes(2);
  });
  it("shows an error and a retry when a draft cannot be opened", async () => {
    navigation.query = "draft=draft-1"; apiMock.preferences.mockRejectedValueOnce(new Error("Draft missing"));
    renderPage(<NewTrip />); await screen.findByText("Draft missing"); click("Try again");
    expect(await heading("When, and who's coming?")).toBeVisible();
  });
});

describe("dashboard (FR-012, FR-013, FR-014)", () => {
  const archived: Trip = { ...fixture.trip, id: "old-1", title: "Old trip", status: "archived" };
  const show = (items: Trip[]) => { apiMock.trips.mockResolvedValue({ items, total: items.length, limit: 50, offset: 0 }); renderPage(<Dashboard />); };

  it("keeps archived trips behind the filter, restores them and links drafts to the form", async () => {
    apiMock.updateTrip.mockResolvedValue({ ...archived, status: "ready" });
    show([draftTrip, archived]);
    const links = await screen.findAllByRole("link", { name: /2 days in Sampleton/ });
    links.forEach((link) => expect(link).toHaveAttribute("href", expect.stringMatching(/^\/trips\/new\/?\?draft=draft-1$/)));
    expect(screen.queryByText("Old trip")).not.toBeInTheDocument();
    click("archived"); expect(screen.getByText("Old trip")).toBeVisible();
    click("Restore trip: Old trip"); await screen.findByText("Restored Old trip");
    expect(apiMock.updateTrip).toHaveBeenCalledWith("old-1", { status: "ready" });
    expect(screen.getByText("No archived trips.")).toBeVisible();
  });
  it("can reach archived trips when no trip is active, and archive a trip", async () => {
    apiMock.updateTrip.mockResolvedValue(archived);
    show([{ ...archived, status: "ready" }]);
    fireEvent.click(await screen.findByRole("button", { name: "Archive trip: Old trip" })); await screen.findByText("Archived Old trip");
    expect(screen.getByText("No active trips.")).toBeVisible();
    click("archived"); expect(screen.getByRole("button", { name: "Restore trip: Old trip" })).toBeVisible();
  });
  it("opens the latest itinerary", async () => {
    show([fixture.trip]); click("Open latest");
    await waitFor(() => expect(navigation.router.push).toHaveBeenCalledWith("/trips/trip-1/itinerary/"));
  });
  it("offers generation when there is no latest itinerary", async () => {
    apiMock.latestItinerary.mockResolvedValue({ trip_id: null });
    show([]); await screen.findByText("No trips yet"); click("Open latest");
    expect(await screen.findByText("No saved itinerary yet")).toBeVisible();
    expect(screen.getByRole("link", { name: "Generate itinerary" })).toHaveAttribute("href", expect.stringMatching(/^\/trips\/new\/?$/));
  });
});

describe("Explore (FR-017, FR-018)", () => {
  it("filters by price, orders by distance and says what to relax", async () => {
    renderTrip(<Explore />, "explore");
    fireEvent.click(await screen.findByRole("button", { name: "Near here: Sample Observatory" }));
    fireEvent.change(await screen.findByRole("combobox", { name: "Distance from Sample Observatory" }), { target: { value: "2000" } });
    apiMock.places.mockResolvedValue({ items: [], total: 0, limit: 50, offset: 0 });
    fireEvent.change(screen.getByRole("textbox", { name: "Maximum price (INR)" }), { target: { value: "99.50" } });
    expect(await screen.findByText("No places match. Try changing or clearing: maximum price, distance.")).toBeVisible();
    expect(apiMock.places).toHaveBeenLastCalledWith(expect.objectContaining({ price_max: "99.50", near_lat: 26.92, near_lon: 75.82, max_distance_m: 2000 }));
    click("Clear distance");
    await waitFor(() => expect(apiMock.places).toHaveBeenLastCalledWith(expect.objectContaining({ price_max: "99.50", near_lat: undefined, max_distance_m: undefined })));
  });
  it("rejects an invalid price without sending it", async () => {
    renderTrip(<Explore />, "explore"); await screen.findByRole("button", { name: "Details: Sample Observatory" });
    fireEvent.change(screen.getByRole("textbox", { name: "Maximum price (INR)" }), { target: { value: "-5" } });
    expect(screen.getByText("Enter a price such as 500 or 99.50.")).toBeVisible();
    await new Promise((done) => setTimeout(done, 350));
    expect(apiMock.places.mock.calls.every(([query]) => query.price_max === undefined)).toBe(true);
  });
  it("shows labelled facts with the date the hours were checked", async () => {
    renderTrip(<Explore />, "explore"); fireEvent.click(await screen.findByRole("button", { name: "Details: Sample Observatory" }));
    expect(await screen.findByText(/^Curated, checked on 20 Nov 2026$/)).toBeVisible();
    expect(screen.getByText("Closed")).toBeVisible(); expect(screen.getByText("10:00–17:00")).toBeVisible();
    expect(screen.getByText(/\(Estimate\)/)).toBeVisible();
    expect(screen.getByRole("link", { name: /Team record/ })).toHaveAttribute("href", "https://example.test/place");
  });
  it("never guesses missing hours and never links an unsafe source", async () => {
    apiMock.place.mockResolvedValue({ ...fixture.placeDetail, hours_label: "unavailable", source: { ...fixture.placeDetail.source, url: "javascript:alert(1)" } });
    renderTrip(<Explore />, "explore"); fireEvent.click(await screen.findByRole("button", { name: "Details: Sample Observatory" }));
    expect(await screen.findByText("Hours unavailable")).toBeVisible();
    expect(screen.queryByText("10:00–17:00")).not.toBeInTheDocument(); expect(screen.queryByRole("link", { name: /Team record/ })).not.toBeInTheDocument();
  });
});

describe("editing (FR-061, FR-063)", () => {
  const duration = () => screen.findByRole("spinbutton", { name: "Duration in minutes for Sample Museum" });
  it.each(["14", "481", "30.5", ""])("rejects a duration of '%s'", async (value) => {
    renderTrip(<Edit />, "edit"); const input = await duration();
    fireEvent.change(input, { target: { value } }); fireEvent.blur(input);
    expect(await screen.findByText("Enter a duration from 15 to 480 whole minutes.")).toBeVisible();
    expect(input).toHaveValue(60); expect(apiMock.moveItem).not.toHaveBeenCalled();
  });
  it.each([15, 480])("saves a duration of %i minutes", async (value) => {
    renderTrip(<Edit />, "edit"); const input = await duration();
    fireEvent.change(input, { target: { value: String(value) } }); fireEvent.blur(input);
    expect(await screen.findByText("Duration updated")).toBeVisible();
    expect(apiMock.moveItem).toHaveBeenCalledWith("item-1", { plan_revision: 7, duration_min: value });
  });
  it.each([["itinerary", <Itinerary key="i" />], ["edit", <Edit key="e" />]])("removes a stop on the %s page only after confirmation", async (tab, page) => {
    const ask = vi.fn(() => false); vi.stubGlobal("confirm", ask);
    renderTrip(page, tab); const button = await screen.findByRole("button", { name: "Remove Sample Museum" });
    fireEvent.click(button); expect(ask).toHaveBeenCalledWith("Remove “Sample Museum” from Day 1?"); expect(apiMock.deleteItem).not.toHaveBeenCalled();
    ask.mockReturnValue(true); fireEvent.click(button);
    await waitFor(() => expect(apiMock.deleteItem).toHaveBeenCalledWith("item-1", 7));
  });
});

describe("costs and summary (FR-072, FR-094)", () => {
  it("saves the transport allowance and says when inputs are missing", async () => {
    renderTrip(<Costs />, "costs");
    expect(await screen.findByText("No stay budget or transport allowance entered, so the total leaves this out.")).toBeVisible();
    const transport = screen.getByLabelText("Transport allowance per day (INR)");
    fireEvent.change(transport, { target: { value: "-1" } }); fireEvent.submit(transport.closest("form")!);
    expect(await screen.findByText("Transport allowance per day must be 0 or greater.")).toBeVisible(); expect(apiMock.updateBudget).not.toHaveBeenCalled();
    apiMock.updateBudget.mockResolvedValue({ ...fixture.costs, settings: { ...fixture.costs.settings, transport_allowance_per_day: "0.00" } });
    fireEvent.change(transport, { target: { value: "0" } }); click("Save settings");
    expect(await screen.findByText("No stay budget entered, so the total leaves this out.")).toBeVisible();
    expect(apiMock.updateBudget).toHaveBeenCalledWith("trip-1", { contingency_pct: 10, stay_budget_per_night: null, transport_allowance_per_day: "0" });
  });
  it("lists the labelled travel between stops", async () => {
    renderTrip(<Summary />, "summary");
    const day = await screen.findByRole("region", { name: "Trip itinerary at a glance" });
    expect(within(day).getByText("15 min walking (1.0 km) • estimate")).toBeVisible();
  });
});

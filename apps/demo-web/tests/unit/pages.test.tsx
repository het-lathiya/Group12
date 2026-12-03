import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NewTrip from "@/app/(app)/trips/new/page";
import Itinerary from "@/app/(app)/trips/[tripId]/itinerary/page";
import Explore from "@/app/(app)/trips/[tripId]/explore/page";
import Costs from "@/app/(app)/trips/[tripId]/costs/page";
import Summary from "@/app/(app)/trips/[tripId]/summary/page";
import { ApiError, type Place } from "@/lib/api";
import type { Ref } from "react";
import type { MapHandle, Pin } from "@/components/map";
import { apiMock, resetApi } from "../helpers/api-mock";
import * as fixture from "../helpers/fixtures";
import { navigation } from "../helpers/navigation";
import { renderPage, renderTrip } from "../helpers/render";
import { chooseDestination, whereField } from "../helpers/where";

vi.mock("@/lib/api", async (original) => ({ ...await original<typeof import("@/lib/api")>(), api: (await import("../helpers/api-mock")).apiMock }));
// Map layout and animation frames belong to browser tests; page data/selection stays observable.
const mapFocus = vi.hoisted(() => vi.fn());
vi.mock("@/components/map", async () => {
  const { useImperativeHandle } = await import("react");
  return { TripMap: ({ pins, selected, onSelect, ref }: { pins: Pin[]; selected?: string; onSelect: (id: string) => void; ref?: Ref<MapHandle> }) => {
    useImperativeHandle(ref, () => ({ focus: mapFocus }), []);
    return <div role="region" aria-label="Map stops">{pins.map((pin) => <button key={pin.id} aria-pressed={pin.id === selected} onClick={() => onSelect(pin.id)}>Select {pin.id}</button>)}</div>;
  } };
});
vi.mock("@/components/fx", async (original) => ({ ...await original<typeof import("@/components/fx")>(), CountUp: ({ to }: { to: number }) => <span>{to}</span> }));
beforeEach(() => { resetApi(); mapFocus.mockClear(); });
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
async function vibeStep() {
  await chooseDestination();
  click("Continue"); click("Continue");
  await screen.findByRole("heading", { name: "What's your vibe?" });
}
async function reviewTrip() {
  await vibeStep(); click("Continue");
  expect(await screen.findByRole("heading", { name: "Looks good?" })).toBeVisible();
}

describe("new-trip form", () => {
  it("requires a destination and preserves a submitted landing note", async () => {
    navigation.query = "q=Sampleton%20with%20family";
    renderPage(<NewTrip />);
    // The guessed destination fills the one Where field and is the selected suggestion.
    expect(await whereField()).toHaveValue("Sampleton");
    expect(screen.getByRole("button", { name: /^Sampleton/ })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("textbox", { name: /Anything the AI should know/ })).toHaveValue("Sampleton with family");
    expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled();
    fireEvent.change(await whereField(), { target: { value: "Not here" } });
    expect(screen.getByText(/No destination matches/)).toBeVisible();
    // Typing drops the earlier choice, so the field and the selection never disagree.
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
  });
  it("rejects invalid dates and lets users correct them before review", async () => {
    renderPage(<NewTrip />);
    expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    await chooseDestination(); click("Continue");
    fireEvent.change(screen.getByLabelText("Start", { exact: true }), { target: { value: "2099-01-02" } });
    fireEvent.change(screen.getByLabelText("End", { exact: true }), { target: { value: "2099-01-01" } });
    expect(screen.getByText("End date must be on or after the start date.")).toBeVisible(); expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    fireEvent.change(screen.getByLabelText("End", { exact: true }), { target: { value: "2099-02-01" } });
    expect(screen.getByText("Trips can be at most 14 days.")).toBeVisible();
    fireEvent.change(screen.getByLabelText("End", { exact: true }), { target: { value: "2099-01-03" } });
    click("Family"); click("More Adults"); click("Fewer Children"); click("Continue");
    await screen.findByRole("heading", { name: "What's your vibe?" });
    click("Sights"); click("Food"); expect(screen.getByRole("button", { name: "Continue" })).toBeDisabled();
    click("Museums"); fireEvent.click(screen.getByRole("checkbox", { name: "Set a total budget" }));
    click("Comfort"); click(/^Relaxed/); click("Walking"); click("Continue");
    fireEvent.click(await screen.findByRole("button", { name: "Create & generate" }));
    await waitFor(() => expect(navigation.router.push).toHaveBeenCalledWith("/trips/trip-1/generate/?start=1"));
    expect(apiMock.createTrip).toHaveBeenCalledWith(expect.objectContaining({ start_date: "2099-01-02", end_date: "2099-01-03", adults: 3, children: 1, budget: null, group_needs: ["children"] }));
    expect(apiMock.savePreferences).toHaveBeenCalledWith("trip-1", expect.objectContaining({ interests: ["museum"], pace: "relaxed", budget_priority: "comfort", transport_pref: "walking" }));
  });
  it("retries preference saving without creating a duplicate trip", async () => {
    apiMock.savePreferences.mockRejectedValueOnce(new Error("Preferences unavailable"));
    renderPage(<NewTrip />); await vibeStep(); click("Continue");
    await screen.findByText("Preferences unavailable"); expect(screen.queryByRole("heading", { name: "Looks good?" })).not.toBeInTheDocument();
    click("Continue"); await screen.findByRole("heading", { name: "Looks good?" });
    click("Create & generate"); expect(navigation.router.push).toHaveBeenCalledWith("/trips/trip-1/generate/?start=1");
    expect(apiMock.createTrip).toHaveBeenCalledOnce(); expect(apiMock.savePreferences).toHaveBeenCalledTimes(2);
  });
  it("uses the selected destination currency in the budget payload", async () => {
    apiMock.destinations.mockResolvedValue([{ ...fixture.destination, currency: "USD" }]);
    renderPage(<NewTrip />); await reviewTrip();
    expect(apiMock.createTrip).toHaveBeenCalledWith(expect.objectContaining({ budget: null }));
    expect(apiMock.updateTrip).toHaveBeenCalledWith("trip-1", expect.objectContaining({ budget: { amount: "600.00", currency: "USD" } }));
  });
  it("shows only the heading and one destination field on the Where step", async () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "!any_city_mode");
    const { container } = renderPage(<NewTrip />);
    await whereField();
    expect(screen.getByRole("heading", { name: "Where do you want to go?" })).toBeVisible();
    expect(screen.getAllByRole("searchbox")).toHaveLength(1);
    expect(screen.queryByRole("group", { name: "Destination options" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Sampleton|Ahmedabad/ })).not.toBeInTheDocument();
    expect(container).not.toHaveTextContent(/Any city \(live data\)|not checked by our team|Search by Nominatim/i);
  });
  it("shows destination failures and retries loading", async () => {
    apiMock.destinations.mockRejectedValueOnce(new Error("Destinations unavailable"));
    renderPage(<NewTrip />); await screen.findByText("Destinations unavailable"); click("Try again");
    await chooseDestination(); expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled();
  });
});

describe("itinerary", () => {
  it.each([
    ["curated", "Curated places not in your plan", "More places from OpenStreetMap", "Curated places carousel"],
    ["live", "More places from OpenStreetMap", "Curated places not in your plan", "OpenStreetMap places carousel"],
  ] as const)("labels recommendations using the %s destination tier", async (tier, label, otherLabel, carouselLabel) => {
    vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "!any_city_mode");
    apiMock.destination.mockResolvedValue({ ...fixture.liveDetail, data_tier: tier });
    renderTrip(<Itinerary />);
    const recommendations = await screen.findByRole("region", { name: "Recommended places in Sampleton" });
    expect(await within(recommendations).findByText(label)).toBeVisible();
    expect(within(recommendations).queryByText(otherLabel)).not.toBeInTheDocument();
    expect(within(recommendations).getByLabelText(carouselLabel)).toBeVisible();
    expect(apiMock.destination).toHaveBeenCalledWith(fixture.trip.destination_id);
  });
  it("renders stops, source citations and findings, and filters/selects map stops", async () => {
    renderTrip(<Itinerary />);
    expect(await screen.findByRole("heading", { name: "Sample Museum" })).toBeVisible();
    expect(screen.getByText("Price unknown")).toBeVisible();
    fireEvent.click(screen.getAllByRole("button", { name: "Details" })[0]);
    expect(screen.getByRole("link", { name: /Sample guide/ })).toHaveAttribute("href", "https://example.test/guide");
    const map = screen.getByRole("region", { name: "Map stops" });
    fireEvent.click(within(map).getByRole("button", { name: "Select item-2" }));
    expect(within(map).getByRole("button", { name: "Select item-2" })).toHaveAttribute("aria-pressed", "true");
    click("Day 2"); expect(within(map).queryByRole("button")).not.toBeInTheDocument(); click("All Days");
    expect(within(map).getAllByRole("button")).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Locked stop cannot be reordered" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Remove Sample Gardens" })).toBeDisabled();
  });
  it("focuses the selected stop: opens its day, switches the map day, pans the map and highlights its card", async () => {
    renderTrip(<Itinerary />);
    await screen.findByRole("heading", { name: "Sample Museum" });
    const map = screen.getByRole("region", { name: "Map stops" });
    fireEvent.click(within(map).getByRole("button", { name: "Select item-2" }));
    const dayToggle = screen.getByRole("button", { name: /Museums and gardens/ });
    fireEvent.click(dayToggle); expect(dayToggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("heading", { name: "Sample Gardens" })).not.toBeInTheDocument();
    click("Day 2");
    const scroll = vi.mocked(Element.prototype.scrollIntoView); scroll.mockClear();
    click("Focus Sample Gardens");
    expect(dayToggle).toHaveAttribute("aria-expanded", "true");
    expect(within(screen.getByRole("group", { name: "Filter map by day" })).getByRole("button", { name: "Day 1" })).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(mapFocus).toHaveBeenCalledWith("item-2"));
    const card = document.getElementById("stop-item-2");
    expect(card).not.toBeNull();
    await waitFor(() => expect(scroll.mock.contexts).toContain(card));
    expect(card!.querySelector("article")).toHaveAttribute("data-flash", "true");
    expect(card!.querySelector("article")).toHaveFocus();
    await waitFor(() => expect(card!.querySelector("article")).not.toHaveAttribute("data-flash"), { timeout: 2500 });
  });
  it("jumps from a plan check to its stop through the same focus", async () => {
    renderTrip(<Itinerary />);
    await screen.findByRole("heading", { name: "Sample Museum" });
    const finding = fixture.itinerary.findings[0];
    fireEvent.click(screen.getByRole("button", { name: new RegExp(finding.message.slice(0, 20).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) }));
    await waitFor(() => expect(mapFocus).toHaveBeenCalledWith(finding.item_id));
  });
  it("keeps the picks strip inside the left column, apart from the sticky map column", async () => {
    renderTrip(<Itinerary />);
    const picks = await screen.findByRole("region", { name: "Recommended places in Sampleton" });
    const aside = screen.getByRole("complementary", { name: "Map and plan checks" });
    expect(aside.contains(picks)).toBe(false);
    expect(picks.parentElement).toHaveClass("min-w-0", "isolate");
    expect(picks.parentElement!.contains(screen.getByRole("heading", { name: "Sample Museum" }))).toBe(true);
    expect(aside).toHaveClass("bg-canvas", "z-10", "lg:sticky");
  });
  it("removes and undoes a stop using the latest server revision", async () => {
    vi.stubGlobal("confirm", vi.fn(() => true));
    renderTrip(<Itinerary />); await screen.findByRole("heading", { name: "Sample Museum" }); click("Remove Sample Museum");
    await screen.findByText("Removed Sample Museum"); expect(apiMock.deleteItem).toHaveBeenCalledWith("item-1", 7);
    expect(screen.queryByRole("heading", { name: "Sample Museum" })).not.toBeInTheDocument(); click("Undo");
    await waitFor(() => expect(apiMock.addItem).toHaveBeenCalledWith("trip-1", { day_number: 1, place_id: "place-1", plan_revision: 8 }));
    expect(await screen.findByRole("heading", { name: "Sample Museum" })).toBeVisible();
  });
  it("adds a suggested place to the chosen day", async () => {
    renderTrip(<Itinerary />); const pick = await screen.findByText("Sample Observatory");
    fireEvent.change(screen.getByRole("combobox", { name: "Day to add picks to" }), { target: { value: "2" } });
    fireEvent.click(within(pick.closest("article")!).getByRole("button", { name: "Day 2" }));
    await waitFor(() => expect(apiMock.addItem).toHaveBeenCalledWith("trip-1", { day_number: 2, place_id: "place-3", plan_revision: 7 }));
    expect(await screen.findByText("Added Sample Observatory to Day 2")).toBeVisible();
  });
  it("regenerates a day and refreshes server state", async () => {
    renderTrip(<Itinerary />); await screen.findByRole("heading", { name: "Sample Museum" }); click("Regenerate day 1");
    expect(await screen.findByText("Day 1 regenerated")).toBeVisible();
    await waitFor(() => { expect(apiMock.regenerateDay).toHaveBeenCalledWith("trip-1", 1, 7); expect(apiMock.itinerary.mock.calls.length).toBeGreaterThan(1); });
  });
  it("recovers a stale plan instead of silently overwriting it", async () => {
    apiMock.regenerateDay.mockRejectedValue(new ApiError(409, "STALE_PLAN", "Changed"));
    renderTrip(<Itinerary />); await screen.findByRole("heading", { name: "Sample Museum" }); click("Regenerate day 1");
    expect(await screen.findByText("This plan changed elsewhere. Reloaded the latest.")).toBeVisible();
    await waitFor(() => expect(apiMock.trip.mock.calls.length).toBeGreaterThan(1));
  });
  it("discloses live attribution and a labelled rule-based plan", async () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "!any_city_mode");
    apiMock.destination.mockResolvedValue(fixture.liveDetail);
    apiMock.itinerary.mockResolvedValue({ ...fixture.itinerary, source: { outcome: "fallback_rule_based", provider: "RULE_BASED" } });
    renderTrip(<Itinerary />); expect(await screen.findByText("Rule-based plan")).toBeVisible();
    expect(await screen.findByRole("heading", { name: "Data sources" })).toBeVisible();
    expect(screen.getByText("Place data © OpenStreetMap contributors")).toBeVisible();
  });
});

describe.each([
  { name: "itinerary recommendations", page: <Itinerary />, tab: "itinerary" },
  { name: "Explore cards", page: <Explore />, tab: "explore" },
])("$name prices", ({ page, tab }) => {
  const priceCases: { price: Place["price"]; label?: Place["price_label"]; text: string }[] = [
    { price: null, text: "Price unknown" },
    { price: { min: "0.00", max: null, currency: "INR", label: "curated" }, text: "Free" },
    { price: { min: "50.00", max: null, currency: "INR", label: "curated" }, text: "₹50" },
    { price: { min: "20.00", max: "30.00", currency: "INR", label: "curated" }, text: "₹20–30" },
    { price: { min: "0.00", max: "50.00", currency: "INR", label: "curated" }, text: "₹0–50" },
    { price: { min: "0.00", max: null, currency: "INR", label: "estimate" }, label: "unavailable", text: "Price unknown" },
    { price: { min: "0.00", max: null, currency: "INR", label: "unavailable" }, text: "Price unknown" },
  ];
  it.each(priceCases)("shows $text for a curated place", async ({ price, label, text }) => {
    apiMock.places.mockResolvedValue({ items: [{ ...fixture.place, price, price_label: label ?? "curated" }], total: 1, limit: 40, offset: 0 });
    renderTrip(page, tab);
    const card = (await screen.findByText(fixture.place.name, { selector: "article p" })).closest("article")!;
    expect(card).toHaveTextContent(tab === "itinerary" ? `${text} • 45m` : text);
    expect(card).not.toHaveTextContent(/Free \/ unknown|OpenStreetMap/);
  });
  it.each([
    ["0.00", null, "Free · OpenStreetMap"],
    ["50.00", null, "₹50 · OpenStreetMap (not checked)"],
    ["20.00", "30.00", "₹20–30 · OpenStreetMap (not checked)"],
  ] as const)("keeps the imported price source for %s–%s", async (min, max, text) => {
    apiMock.places.mockResolvedValue({ items: [{ ...fixture.place, verification_status: "imported_osm", price_label: "estimate", price: { min, max, currency: "INR", label: "estimate" } }], total: 1, limit: 40, offset: 0 });
    renderTrip(page, tab);
    const card = (await screen.findByText(fixture.place.name, { selector: "article p" })).closest("article")!;
    expect(card).toHaveTextContent(tab === "itinerary" ? `${text} • 45m` : text);
  });
});

describe("costs: getting there", () => {
  const compare = () => { fireEvent.change(screen.getByLabelText("From"), { target: { value: "Ahmedabad" } }); click("Compare fares"); };
  it("shows fares with their labels, source and freshness, and adds one to the budget", async () => {
    const intercity = { origin: "ahmedabad", amount: "740", currency: "INR" as const, fare: "listed" as const, summary: "Train · Ala Hazrat Express (14311) · Ahmedabad · one way, 2 travellers · from ConfirmTkt via Yaanmitra", read_at: "2026-12-02T19:07:55Z" };
    apiMock.chooseTransport.mockResolvedValue({ ...fixture.costs, settings: { ...fixture.costs.settings, intercity } });
    renderTrip(<Costs />, "costs"); await screen.findByText("Planning total");
    compare();
    expect(screen.getByRole("status")).toHaveTextContent("Looking up fares");
    await screen.findByText("Ala Hazrat Express (14311)");
    expect(apiMock.transport).toHaveBeenCalledWith("trip-1", "Ahmedabad", undefined);
    expect(screen.getByText("Listed fare")).toBeVisible(); expect(screen.getByText("Estimate")).toBeVisible();
    expect(screen.getByText(/Stored result \(at most 48 h old\)/)).toBeVisible();
    expect(screen.getByText(/Data via Yaanmitra/)).toBeVisible();
    expect(screen.getByRole("link", { name: /Check on ConfirmTkt/ })).toHaveAttribute("rel", "noopener noreferrer nofollow");
    expect(screen.queryByRole("link", { name: /Check on Cleartrip/ })).toBeNull(); // no link given, none shown
    fireEvent.click(screen.getAllByRole("button", { name: "Use this fare" })[0]);
    await screen.findByText("Fare added to day 1. Totals recalculated.");
    expect(apiMock.chooseTransport).toHaveBeenCalledWith("trip-1", { origin: "Ahmedabad", date: "2027-01-01", option_id: "train:0" });
    expect(screen.getByText(/In your budget:/)).toBeVisible();
    click("Remove"); await screen.findByText("Fare removed from the budget."); expect(apiMock.clearTransport).toHaveBeenCalledWith("trip-1");
  });
  it("shows an error with retry when fares are unavailable, then the empty state", async () => {
    apiMock.transport.mockRejectedValueOnce(new ApiError(503, "SERVICE_UNAVAILABLE", "Intercity fares are unavailable right now. Please try again later."));
    apiMock.transport.mockResolvedValueOnce({ ...fixture.transport, data: "none", modes: [], notes: ["Yaanmitra has no route between these two places."] });
    renderTrip(<Costs />, "costs"); await screen.findByText("Planning total");
    compare();
    expect(await screen.findByText(/Intercity fares are unavailable right now/)).toBeVisible();
    click(/Try again/);
    expect(await screen.findByText(/No fares found from Ahmedabad to Jaipur/)).toBeVisible();
  });
  it("asks for a starting city before searching", async () => {
    renderTrip(<Costs />, "costs"); await screen.findByText("Planning total");
    click("Compare fares");
    expect(await screen.findByText("Enter the city you start from.")).toBeVisible(); expect(apiMock.transport).not.toHaveBeenCalled();
  });
});

describe("costs", () => {
  it("displays unknown prices and saves recalculated budget settings", async () => {
    apiMock.updateBudget.mockResolvedValue({ ...fixture.costs, planning_total: "450", settings: { ...fixture.costs.settings, contingency_pct: 20, stay_budget_per_night: "125.50" } });
    renderTrip(<Costs />, "costs"); await screen.findByText("Planning total");
    expect(screen.getByText(/item\(s\) have no price/)).toBeVisible(); expect(screen.getByText(fixture.finding.message)).toBeVisible();
    fireEvent.change(screen.getByRole("slider"), { target: { value: "20" } });
    fireEvent.change(screen.getByLabelText("Stay budget per night (INR)"), { target: { value: "125.50" } }); click("Save settings");
    await screen.findByText("Budget settings saved. Totals recalculated."); expect(apiMock.updateBudget).toHaveBeenCalledWith("trip-1", { contingency_pct: 20, stay_budget_per_night: "125.50", transport_allowance_per_day: null });
    expect(screen.getByText("₹450")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /Day 2/ })); expect(screen.getAllByText(/Contingency share/).length).toBeGreaterThan(0);
  });
  it("rejects a transport allowance above 1,000,000 before saving (RUN-147)", async () => {
    renderTrip(<Costs />, "costs"); await screen.findByText("Planning total");
    const transport = screen.getByLabelText("Transport allowance per day (INR)");
    fireEvent.change(transport, { target: { value: "1000000.01" } }); fireEvent.submit(transport.closest("form")!);
    expect(await screen.findByText("Transport allowance per day can be at most 1,000,000.")).toBeVisible(); expect(apiMock.updateBudget).not.toHaveBeenCalled();
  });
  it("rejects a negative stay amount and surfaces server failures", async () => {
    apiMock.updateBudget.mockRejectedValue(new Error("Save unavailable"));
    renderTrip(<Costs />, "costs"); await screen.findByText("Planning total");
    const stay = screen.getByLabelText("Stay budget per night (INR)");
    fireEvent.change(stay, { target: { value: "-1" } }); fireEvent.submit(stay.closest("form")!);
    expect(await screen.findByText("Stay budget per night must be 0 or greater.")).toBeVisible(); expect(apiMock.updateBudget).not.toHaveBeenCalled();
    fireEvent.change(stay, { target: { value: "" } }); click("Save settings"); await screen.findByText("Save unavailable");
    expect(apiMock.updateBudget).toHaveBeenCalledWith("trip-1", { contingency_pct: 10, stay_budget_per_night: null, transport_allowance_per_day: null });
  });
  it.each(["near", "exceeded"] as const)("shows the %s budget warning", async (status) => {
    apiMock.costs.mockResolvedValue({ ...fixture.costs, budget: { amount: "100", excess: "120", ratio_pct: 220, status } });
    renderTrip(<Costs />, "costs"); expect(await screen.findByText(status === "near" ? "Close to budget" : /Over by/)).toBeVisible();
  });
  it("calls the budget use a lower bound while prices are missing", async () => {
    apiMock.costs.mockResolvedValue({ ...fixture.costs, complete: true, budget: { amount: "100", excess: null, ratio_pct: 40, status: "none" } });
    const { unmount } = renderTrip(<Costs />, "costs"); expect(await screen.findByText("40% used")).toBeVisible(); unmount();
    apiMock.costs.mockResolvedValue({ ...fixture.costs, complete: false, incomplete_items: ["i1"], budget: { amount: "100", excess: null, ratio_pct: 40, status: "none" } });
    renderTrip(<Costs />, "costs"); expect(await screen.findByText("At least 40% used · some prices unknown")).toBeVisible();
  });
});

describe("summary", () => {
  it("exports the displayed plan to clipboard and print", async () => {
    const writeText = vi.fn(async () => {}); Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    renderTrip(<Summary />, "summary"); await screen.findByRole("heading", { name: "At a glance" });
    expect(screen.getByText("1 things to check")).toBeVisible(); click("Copy plan"); await screen.findByText("Plan copied to clipboard");
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining("Day 1: Sample Museum → Sample Gardens"));
    click("Print"); expect(print).toHaveBeenCalledOnce();
    writeText.mockRejectedValue(new Error("denied")); click("Copy plan"); expect(await screen.findByText("Couldn't copy")).toBeVisible();
  });
  it("duplicates the trip and navigates to the new itinerary", async () => {
    renderTrip(<Summary />, "summary"); await screen.findByRole("heading", { name: "At a glance" }); click("Duplicate trip");
    await waitFor(() => expect(navigation.router.push).toHaveBeenCalledWith("/trips/copied-trip/itinerary/"));
    expect(apiMock.duplicate).toHaveBeenCalledWith("trip-1");
  });
  it("allows retry after duplicate failure and renders live disclosure", async () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "!any_city_mode"); apiMock.destination.mockResolvedValue(fixture.liveDetail);
    apiMock.duplicate.mockRejectedValue(new Error("Copy failed")); renderTrip(<Summary />, "summary");
    await screen.findByRole("heading", { name: "At a glance" }); click("Duplicate trip");
    expect(await screen.findByText("Copy failed")).toBeVisible(); expect(screen.getByRole("button", { name: "Duplicate trip" })).toBeEnabled();
    expect(await screen.findByRole("heading", { name: "Data sources" })).toBeVisible();
  });
});

it.each([
  { name: "itinerary", endpoint: "itinerary", page: <Itinerary />, empty: "No itinerary yet" },
  { name: "costs", endpoint: "costs", page: <Costs />, empty: "No costs yet" },
  { name: "summary", endpoint: "summary", page: <Summary />, empty: "Nothing to summarise yet" },
] as const)("distinguishes a missing $name from a retryable outage", async ({ endpoint, page, empty }) => {
  apiMock[endpoint].mockRejectedValueOnce(new Error("Server unavailable")); renderTrip(page);
  await screen.findByText("Server unavailable"); apiMock[endpoint].mockRejectedValue(new ApiError(404, "NOT_FOUND", "Missing")); click("Try again");
  expect(await screen.findByText(empty)).toBeVisible();
});

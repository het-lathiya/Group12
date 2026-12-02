import { act, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { candidateLabel, Citations, DestinationSearch, ImportProgress, LiveAttribution, PriceUnknown, safeUrl, SourceBadge, useLiveDestination } from "@/components/anycity";
import type { CityCandidate } from "@/lib/api";
import { apiMock, resetApi } from "../helpers/api-mock";
import { live, liveDetail } from "../helpers/fixtures";

vi.mock("@/lib/api", async (original) => ({ ...await original<typeof import("@/lib/api")>(), api: (await import("../helpers/api-mock")).apiMock }));
const candidate: CityCandidate = { osm_ref: "R42", name: "Liveton", display_name: "Liveton, India", region: null, country_code: "IN", lat: 26.9, lon: 75.8, kind: "city", destination_id: null, data_tier: null };
const ready = vi.fn(); const curated = vi.fn();
beforeEach(() => { resetApi(); ready.mockClear(); curated.mockClear(); vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "!any_city_mode"); });
const search = (term = "Liveton") => { fireEvent.change(screen.getByRole("searchbox"), { target: { value: term } }); fireEvent.keyDown(screen.getByRole("searchbox"), { key: "Enter" }); };
const sampleton = { id: "city-1", name: "Sampleton", region: "Sample region", country_code: "IN", is_sample: true };
const field = (props: { autoQuery?: string; initialTerm?: string } = {}) => render(<><h2 id="where">Where do you want to go?</h2><DestinationSearch curated={[sampleton]} selectedId="" inputId="where-field" labelledBy="where" onReady={ready} onPickCurated={curated} {...props} /></>);

describe("city selection", () => {
  it("lists curated matches only and sends no search while the switch is off", () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "any_city_mode");
    field(); search("Samp");
    expect(screen.getByRole("searchbox", { name: "Where do you want to go?" })).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: /^Sampleton.*Curated/ }));
    expect(curated).toHaveBeenCalledWith("city-1"); expect(apiMock.searchCities).not.toHaveBeenCalled();
    expect(screen.queryByText(/Search by Nominatim/)).not.toBeInTheDocument();
    search("Nowhere"); expect(screen.getByText(/No destination matches “Nowhere”\. Available: Sampleton\./)).toBeVisible();
  });
  it("points aria-controls at the suggestion list only while the list exists", async () => {
    apiMock.searchCities.mockResolvedValue({ results: [candidate] });
    field();
    expect(screen.getByRole("searchbox")).not.toHaveAttribute("aria-controls");
    search();
    const list = await screen.findByRole("list", { name: "Destination suggestions" });
    expect(screen.getByRole("searchbox")).toHaveAttribute("aria-controls", list.id);
  });
  it("has no separate any-city box, heading or hint", () => {
    const { container } = field();
    expect(screen.getAllByRole("searchbox")).toHaveLength(1);
    expect(container).not.toHaveTextContent(/Any city \(live data\)/i);
    expect(container).not.toHaveTextContent(/not checked by our team/);
  });
  it("debounces trimmed search text and cancels obsolete keystrokes", async () => {
    vi.useFakeTimers(); field();
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "Li" } });
    await act(() => vi.advanceTimersByTimeAsync(300));
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "  Liveton " } });
    await act(() => vi.advanceTimersByTimeAsync(399));
    expect(apiMock.searchCities).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(apiMock.searchCities).toHaveBeenCalledOnce(); expect(apiMock.searchCities).toHaveBeenCalledWith("Liveton");
    expect(screen.getByText(/No destination matches “Liveton”/)).toBeVisible();
  });
  it("explains short queries and searches immediately on Enter", async () => {
    field(); search("Q");
    expect(screen.getByText("Enter at least 2 characters.")).toBeVisible();
    expect(apiMock.searchCities).not.toHaveBeenCalled();
    search();
    await screen.findByText(/No destination matches/);
    expect(apiMock.searchCities).toHaveBeenCalledWith("Liveton");
  });
  it("lets the user retry a failed search", async () => {
    apiMock.searchCities.mockRejectedValueOnce(new Error("Search unavailable"));
    field(); search();
    expect(await screen.findByRole("alert")).toHaveTextContent("Search unavailable");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await screen.findByText(/No destination matches/);
    expect(apiMock.searchCities).toHaveBeenCalledTimes(2);
  });
  it("lists curated matches first, then live results, with attribution only while live results show", async () => {
    apiMock.searchCities.mockResolvedValue({ results: [{ ...candidate, name: "Sampleton Junction", osm_ref: "R9" }, { ...candidate, name: "Sampleton", data_tier: "curated", destination_id: "city-1" }] });
    field(); search("Sampleton");
    expect(screen.queryByText(/Search by Nominatim/)).not.toBeInTheDocument();
    const list = await screen.findByRole("list", { name: "Destination suggestions" });
    await within(list).findByRole("button", { name: /Sampleton Junction/ });
    const options = within(list).getAllByRole("button");
    // The curated city Nominatim also found is listed once, in the curated part.
    expect(options).toHaveLength(2);
    expect(options[0]).toHaveAccessibleName(/^Sampleton, Sample region.*Curated$/); expect(options[1]).toHaveAccessibleName(/Sampleton Junction.*Live data$/);
    expect(screen.getByText("Search by Nominatim · © OpenStreetMap contributors")).toBeVisible();
    fireEvent.click(within(list).getByRole("button", { name: /^Sampleton, Sample region/ }));
    expect(curated).toHaveBeenCalledWith("city-1"); expect(apiMock.resolveCity).not.toHaveBeenCalled();
  });
  it("selects a curated Nominatim result without starting an import", async () => {
    apiMock.searchCities.mockResolvedValue({ results: [{ ...candidate, data_tier: "curated", destination_id: "curated-city" }] });
    field(); search();
    fireEvent.click(await screen.findByRole("button", { name: /Liveton.*Curated/ }));
    expect(curated).toHaveBeenCalledWith("curated-city"); expect(apiMock.resolveCity).not.toHaveBeenCalled();
    expect(screen.getByRole("searchbox")).toHaveValue("Liveton");
  });
  it("starts the import for a live result, shows the live-data note, and reports the city only when ready", async () => {
    apiMock.searchCities.mockResolvedValue({ results: [candidate] });
    apiMock.resolveCity.mockResolvedValue(live("completed", { places_usable: 42 }));
    field(); search();
    expect(screen.queryByText(/Live data from OpenStreetMap and Wikivoyage/)).not.toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: /Liveton/ }));
    await screen.findByText("Ready: 42 places from OpenStreetMap");
    expect(screen.getByText("Live data from OpenStreetMap and Wikivoyage, not checked by our team; hours and prices may be unknown.")).toBeVisible();
    expect(apiMock.resolveCity).toHaveBeenCalledWith("R42"); expect(ready).toHaveBeenCalledOnce();
    expect(ready).toHaveBeenCalledWith(expect.objectContaining({ destination_id: "live-city" }));
  });
  it("keeps the daily import limit message from the API", async () => {
    apiMock.searchCities.mockResolvedValue({ results: [candidate] });
    apiMock.resolveCity.mockRejectedValue(new Error("You have reached today's limit of new city imports. Try again tomorrow."));
    field(); search(); fireEvent.click(await screen.findByRole("button", { name: /Liveton/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("today's limit of new city imports"); expect(ready).not.toHaveBeenCalled();
    expect(screen.queryByText(/Live data from OpenStreetMap and Wikivoyage/)).not.toBeInTheDocument();
  });
  it("searches the landing prefill at once", async () => {
    field({ initialTerm: "Liveton" });
    expect(screen.getByRole("searchbox")).toHaveValue("Liveton");
    await waitFor(() => expect(apiMock.searchCities).toHaveBeenCalledWith("Liveton"));
  });
});

describe("import progress", () => {
  it.each(["queued", "running"] as const)("polls a %s import through running to completed and stops", async (initial) => {
    vi.useFakeTimers();
    apiMock.importStatus.mockResolvedValueOnce(live("running")).mockResolvedValueOnce(live("completed", { places_usable: 45 }));
    render(<ImportProgress live={live(initial)} onReady={ready} onRetry={vi.fn()} onSearchNearby={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("Building your city");
    await act(() => vi.advanceTimersByTimeAsync(2000)); expect(ready).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(3000)); expect(ready).toHaveBeenCalledOnce();
    expect(screen.getByRole("status")).toHaveTextContent("Ready: 45 places");
    await act(() => vi.advanceTimersByTimeAsync(10000)); expect(apiMock.importStatus).toHaveBeenCalledTimes(2);
  });
  it("offers retry after a failed import or polling outage", async () => {
    const retry = vi.fn();
    const { unmount } = render(<ImportProgress live={live("failed", { failure_reason: "rate_limited" })} onReady={ready} onRetry={retry} onSearchNearby={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent(/busy/i);
    fireEvent.click(screen.getByRole("button", { name: "Try again" })); expect(retry).toHaveBeenCalledOnce();
    unmount(); vi.useFakeTimers(); apiMock.importStatus.mockRejectedValue(new Error("Connection lost"));
    render(<ImportProgress live={live("queued")} onReady={ready} onRetry={retry} onSearchNearby={vi.fn()} />);
    await act(() => vi.advanceTimersByTimeAsync(2000)); expect(screen.getByRole("status")).toHaveTextContent("Connection lost");
    fireEvent.click(screen.getByRole("button", { name: "Try again" })); expect(retry).toHaveBeenCalledTimes(2);
  });
  it("offers a nearby search for insufficient data without reporting ready", () => {
    const nearby = vi.fn();
    render(<ImportProgress live={live("insufficient_data", { nearby_city: "Bigtown" })} onReady={ready} onRetry={vi.fn()} onSearchNearby={nearby} />);
    fireEvent.click(screen.getByRole("button", { name: "Search Bigtown" }));
    expect(nearby).toHaveBeenCalledWith("Bigtown"); expect(ready).not.toHaveBeenCalled(); expect(apiMock.importStatus).not.toHaveBeenCalled();
  });
  it("does not accept a late import response after the user leaves", async () => {
    vi.useFakeTimers(); let finish!: (value: ReturnType<typeof live>) => void;
    apiMock.importStatus.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    const { unmount } = render(<ImportProgress live={live("running")} onReady={ready} onRetry={vi.fn()} onSearchNearby={vi.fn()} />);
    await act(() => vi.advanceTimersByTimeAsync(2000)); unmount();
    await act(async () => finish(live("completed"))); expect(ready).not.toHaveBeenCalled();
  });
});

describe("live-data disclosure and safe source links", () => {
  it("fetches attribution only for an enabled destination", async () => {
    apiMock.destination.mockResolvedValue(liveDetail);
    const { result } = renderHook(() => useLiveDestination("city-1"));
    await waitFor(() => expect(result.current.live).toBe(true));
    expect(result.current.attribution).toEqual(liveDetail.attribution);
  });
  it("does not request destination details with the switch off", () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "");
    const { result } = renderHook(() => useLiveDestination("city-1"));
    expect(result.current.live).toBe(false); expect(result.current.attribution).toEqual([]); expect(apiMock.destination).not.toHaveBeenCalled();
  });
  it("labels provenance and unknown prices, and refuses insecure links", () => {
    render(<><SourceBadge live /><SourceBadge live={false} /><PriceUnknown /><LiveAttribution attribution={[
      { source_name: "Guide", licence: "CC BY-SA", attribution_text: "Verbatim contributor credit", url: "https://example.test/guide" },
      { source_name: "Unlinked record", licence: "ODbL", attribution_text: null, url: "javascript:alert(1)" },
    ]} /></>);
    expect(screen.getByText("OpenStreetMap")).toBeVisible(); expect(screen.getByText("Curated")).toBeVisible();
    expect(screen.getByText("Price unknown")).toBeVisible(); expect(screen.getByText("Verbatim contributor credit")).toBeVisible();
    expect(screen.getByRole("link", { name: /Guide source/ })).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByRole("link", { name: /CC BY-SA/ })).toHaveAttribute("href", "https://creativecommons.org/licenses/by-sa/4.0/");
    expect(screen.queryByRole("link", { name: /Unlinked/ })).not.toBeInTheDocument();
  });
  it("shows citation context without turning unsafe URLs into links", () => {
    render(<Citations sources={[{ title: "Safe guide", source_name: "Guide", kind: "guide", url: "https://example.test", licence: "CC BY-SA" }, { title: "Local record", source_name: "Team", kind: "place", url: "http://example.test", attribution_text: "Team credit" }]} />);
    expect(screen.getByRole("link", { name: /Safe guide/ })).toBeVisible();
    expect(screen.queryByRole("link", { name: /Local record/ })).not.toBeInTheDocument(); expect(screen.getByText(/Team credit/)).toBeVisible();
    expect(safeUrl(undefined)).toBeNull(); expect(safeUrl("data:text/plain,bad")).toBeNull();
    expect(candidateLabel({ ...candidate, country_code: "?" })).toContain("?");
  });
});

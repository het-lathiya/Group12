import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NewTrip from "@/app/(app)/trips/new/page";
import Home from "@/app/page";
import { autoPick } from "@/components/anycity";
import { DestinationCard } from "@/components/destination-card";
import { AuthGate } from "@/components/shell";
import type { CityCandidate } from "@/lib/api";
import { apiMock, resetApi } from "../helpers/api-mock";
import { auth, session } from "../helpers/auth";
import { navigation } from "../helpers/navigation";
import { renderPage } from "../helpers/render";

vi.mock("@/lib/api", async (original) => ({ ...await original<typeof import("@/lib/api")>(), api: (await import("../helpers/api-mock")).apiMock }));
vi.mock("@/components/map", () => ({ TripMap: () => null }));
beforeEach(resetApi);

const city = (name: string, osm_ref: string, patch: Partial<CityCandidate> = {}): CityCandidate =>
  ({ osm_ref, name, display_name: `${name}, India`, region: null, country_code: "IN", lat: 26.9, lon: 75.8, kind: "city", destination_id: null, data_tier: null, ...patch });
const places = (container: HTMLElement) => within(container.querySelector<HTMLElement>("#places")!);

describe("landing header session", () => {
  it("shows Dashboard and the account menu when signed in", async () => {
    auth.getSession.mockResolvedValue({ data: { session } });
    render(<Home />);
    expect(await screen.findByRole("link", { name: "Dashboard" })).toHaveAttribute("href", expect.stringMatching(/^\/dashboard\/?$/));
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Get started" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Account menu/ }));
    expect(await screen.findByText("traveller@example.test")).toBeVisible();
    expect(await screen.findByRole("button", { name: /Sign out/ })).toBeVisible();
    expect(screen.getAllByRole("link", { name: /TripBook/ })[0]).toHaveAttribute("href", "/");
  });
  it("shows Sign in and Get started when signed out", async () => {
    render(<Home />);
    expect(await screen.findByRole("link", { name: "Sign in" })).toHaveAttribute("href", expect.stringMatching(/^\/sign-in\/?$/));
    expect(screen.getByRole("link", { name: "Get started" })).toHaveAttribute("href", expect.stringMatching(/^\/sign-up\/?$/));
    expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
  });
  it("shows neither set of buttons while the session loads", () => {
    auth.getSession.mockReturnValue(new Promise(() => {}));
    render(<Home />);
    expect(screen.queryByRole("link", { name: "Sign in" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Dashboard" })).not.toBeInTheDocument();
  });
});

describe("destination cards and hero chips", () => {
  it("open the planner with the card's city", () => {
    const { container } = render(<Home />);
    fireEvent.click(places(container).getByRole("button", { name: /Jaipur/ }));
    expect(navigation.router.push).toHaveBeenLastCalledWith("/trips/new/?city=Jaipur");
    fireEvent.click(places(container).getByRole("button", { name: /Goa → Panaji/ }));
    expect(navigation.router.push).toHaveBeenLastCalledWith("/trips/new/?city=Panaji%2C+Goa");
    fireEvent.click(places(container).getByRole("button", { name: /Kerala → Kochi/ }));
    expect(navigation.router.push).toHaveBeenLastCalledWith("/trips/new/?city=Kochi%2C+Kerala");
  });
  it("chips pass the city and the rest as the note", () => {
    render(<Home />);
    fireEvent.click(screen.getByRole("button", { name: "Jaipur with family" }));
    expect(navigation.router.push).toHaveBeenLastCalledWith("/trips/new/?city=Jaipur&note=with+family");
    fireEvent.click(screen.getByRole("button", { name: "A Mumbai weekend on a budget" }));
    expect(navigation.router.push).toHaveBeenLastCalledWith("/trips/new/?city=Mumbai&note=A+weekend+on+a+budget");
  });
  it("uses only checked photos with accurate alt text", () => {
    const { container } = render(<Home />);
    const cards = places(container);
    expect(cards.getByRole("img", { name: "Hawa Mahal in Jaipur" })).toBeInTheDocument();
    expect(cards.getByRole("img", { name: "Houseboat on the Kerala backwaters" })).toBeInTheDocument();
    const srcs = [...container.querySelectorAll("img")].map((img) => img.getAttribute("src") ?? "");
    // The bedroom, the van and the Kerala canal shown as Panna Meena ka Kund are gone.
    for (const bad of ["1568495248636", "1561361513", "1590050752117"]) expect(srcs.some((s) => s.includes(bad))).toBe(false);
  });
});

describe("illustrative preview stop thumbnails (RUN-145)", () => {
  it("every stop row shows its category illustration cropped to the icon tile", () => {
    render(<Home />);
    const rows = within(screen.getByRole("group", { name: "Example stops" })).getAllByRole("button");
    expect(rows.map((row) => row.querySelector("p")?.textContent)).toEqual(["Amber Fort", "Panna Meena ka Kund", "1135 AD", "Nahargarh Fort Sunset"]);
    for (const row of rows) {
      const thumb = within(row).getByTestId("stop-thumb");
      const img = thumb.querySelector("img")!;
      expect(img.getAttribute("src")).toMatch(/^\/illustrations\/categories\/(sight|food)\.svg$/);
      // Decorative: the stop name and category are the row's text, so alt is present and empty.
      expect(img).toHaveAttribute("alt", "");
      // Contained at full size the icon was ~4 px; the crop needs cover fit inside a clipped box.
      expect(img).toHaveClass("object-cover");
      expect(img).not.toHaveClass("object-contain");
      expect(thumb).toHaveClass("overflow-hidden");
    }
    expect(within(rows[2]).getByTestId("stop-thumb").querySelector("img")).toHaveAttribute("src", "/illustrations/categories/food.svg");
  });
});

describe("Udaipur and Varanasi Commons photos", () => {
  const credited = [
    { name: /Udaipur/, author: "Jakub Hałun", page: "https://commons.wikimedia.org/wiki/File:20191207_City_Palace,_Udaipur,_1422_7187.jpg" },
    { name: /Varanasi/, author: "Ravi Raj Gupta", page: "https://commons.wikimedia.org/wiki/File:Dashashwamedh_Ghat,_Ganga,_Varanasi.jpg" },
  ];
  it.each(credited)("the $name card shows a described Commons photo and its credit", ({ name, author, page }) => {
    const { container } = render(<Home />);
    const card = places(container).getByRole("button", { name });
    const img = card.querySelector("img")!;
    expect(img).not.toBeNull();
    expect(img.getAttribute("alt")?.trim()).not.toBe("");
    expect(img.getAttribute("src")).toMatch(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/thumb\//);
    const credit = within(card.parentElement!).getByRole("link", { name: new RegExp(`Photo: ${author}, CC BY-SA 4\\.0 · Wikimedia Commons`) });
    expect(credit).toHaveAttribute("href", page);
    expect(credit).toHaveAttribute("target", "_blank");
    expect(credit).toHaveAttribute("rel", expect.stringContaining("noopener"));
    // The caption is not inside the button and does not hold the city name.
    expect(card).not.toContainElement(credit);
    expect(credit).not.toHaveTextContent(/Udaipur|Varanasi/);
  });
  it("credits are shown only for credited photos", () => {
    const { container } = render(<Home />);
    expect(places(container).getAllByRole("link", { name: /Wikimedia Commons/ })).toHaveLength(2);
  });
});

describe("destination card icon fallback", () => {
  const base = { name: "Testcity", country: "Somewhere", city: "Testcity", icon: "sailing" };
  it("shows the icon when there is no photo", () => {
    render(<DestinationCard d={{ ...base, img: null, alt: "" }} onPlan={() => {}} />);
    const card = screen.getByRole("button", { name: /Testcity/ });
    expect(card.querySelector("img")).toBeNull();
    expect(screen.getByTestId("destination-icon")).toBeInTheDocument();
  });
  it("swaps to the icon and drops the credit when the photo fails to load", () => {
    const credit = { author: "A. Author", licence: "CC BY 4.0", page: "https://commons.wikimedia.org/wiki/File:Test.jpg" };
    render(<DestinationCard d={{ ...base, img: "https://upload.wikimedia.org/wikipedia/commons/thumb/x/xx/Test.jpg/960px-Test.jpg", alt: "A test view", credit }} onPlan={() => {}} />);
    expect(screen.getByRole("link", { name: /Photo: A. Author, CC BY 4.0/ })).toBeInTheDocument();
    fireEvent.error(screen.getByRole("img", { name: "A test view" }));
    expect(screen.queryByRole("img", { name: "A test view" })).not.toBeInTheDocument();
    expect(screen.getByTestId("destination-icon")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Wikimedia Commons/ })).not.toBeInTheDocument();
  });
  it("still opens the planner", () => {
    const onPlan = vi.fn();
    render(<DestinationCard d={{ ...base, img: null, alt: "" }} onPlan={onPlan} />);
    fireEvent.click(screen.getByRole("button", { name: /Testcity/ }));
    expect(onPlan).toHaveBeenCalledOnce();
  });
});

describe("new trip from a landing card", () => {
  const open = (query: string) => { navigation.query = query; return renderPage(<NewTrip />); };
  beforeEach(() => vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "!any_city_mode"));

  it("selects a curated city without a search and prefills the note", async () => {
    open("city=Sampleton&note=with+family");
    await waitFor(() => expect(screen.getByRole("button", { name: /^Sampleton/ })).toHaveAttribute("aria-pressed", "true"));
    expect(screen.getByRole("searchbox", { name: "Where do you want to go?" })).toHaveValue("Sampleton");
    expect(screen.getByLabelText(/Anything the AI should know/)).toHaveValue("with family");
  });
  it("searches any city at once and imports the single match", async () => {
    apiMock.searchCities.mockResolvedValue({ results: [city("Jaipur", "R1")] });
    open("city=Jaipur");
    expect(await screen.findByDisplayValue("Jaipur")).toHaveRole("searchbox");
    await waitFor(() => expect(apiMock.resolveCity).toHaveBeenCalledWith("R1"));
    expect(apiMock.searchCities).toHaveBeenCalledWith("Jaipur");
    expect(await screen.findByText(/Building your city/)).toBeVisible();
  });
  it("lists several matches to pick from", async () => {
    apiMock.searchCities.mockResolvedValue({ results: [city("Jaipur", "R1"), city("Jaipur", "R2", { region: "Odisha" })] });
    open("city=Jaipur");
    const list = await screen.findByRole("list", { name: "Destination suggestions" });
    expect(within(list).getAllByRole("button")).toHaveLength(2);
    expect(apiMock.resolveCity).not.toHaveBeenCalled();
  });
  it("maps Goa to Panaji and picks the result with that name", async () => {
    apiMock.searchCities.mockResolvedValue({ results: [city("Panaji", "R7"), city("Panaji Hills", "R8")] });
    open("city=Panaji%2C+Goa");
    expect(await screen.findByDisplayValue("Panaji, Goa")).toHaveRole("searchbox");
    await waitFor(() => expect(apiMock.resolveCity).toHaveBeenCalledWith("R7"));
  });
  it("says so when the city is not curated and any-city mode is off", async () => {
    vi.stubEnv("NEXT_PUBLIC_FEATURES_DISABLED", "any_city_mode");
    open("city=Kochi%2C+Kerala");
    expect(await screen.findByText(/“Kochi, Kerala” is not one of our curated destinations/)).toBeVisible();
    // Only curated names are offered, and nothing is sent to the city search.
    expect(screen.getByRole("searchbox", { name: "Where do you want to go?" })).toHaveValue("Kochi, Kerala");
    expect(screen.getByText(/No destination matches “Kochi, Kerala”/)).toBeVisible();
    expect(apiMock.searchCities).not.toHaveBeenCalled();
  });
  it("sends a signed-out traveller to sign in and back to the same URL", async () => {
    window.history.replaceState({}, "", "/trips/new/?city=Jaipur&note=with+family");
    render(<AuthGate><p>form</p></AuthGate>);
    await waitFor(() => expect(navigation.router.replace).toHaveBeenCalledWith(`/sign-in/?next=${encodeURIComponent("/trips/new/?city=Jaipur&note=with+family")}`));
  });
});

describe("autoPick", () => {
  it("opens the only result or the only one named like the query", () => {
    expect(autoPick([city("Jaipur", "R1")], "Jaipur")?.osm_ref).toBe("R1");
    expect(autoPick([city("Kochi", "R1"), city("Kochi Port", "R2")], "Kochi, Kerala")?.osm_ref).toBe("R1");
    expect(autoPick([city("Kochi", "R1"), city("Kochi", "R2")], "Kochi")).toBeNull();
    expect(autoPick([], "Kochi")).toBeNull();
  });
});

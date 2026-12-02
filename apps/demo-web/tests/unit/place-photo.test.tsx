import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Explore from "@/app/(app)/trips/[tripId]/explore/page";
import Itinerary from "@/app/(app)/trips/[tripId]/itinerary/page";
import Summary from "@/app/(app)/trips/[tripId]/summary/page";
import { PhotoCredit, PhotoRow, PlacePhoto, usableImage } from "@/components/place-photo";
import type { PlaceImage } from "@/lib/api";
import { apiMock, resetApi } from "../helpers/api-mock";
import * as fixture from "../helpers/fixtures";
import { renderTrip } from "../helpers/render";

vi.mock("@/lib/api", async (original) => ({ ...await original<typeof import("@/lib/api")>(), api: (await import("../helpers/api-mock")).apiMock }));
vi.mock("@/components/map", () => ({ TripMap: () => <div role="region" aria-label="Map stops" /> }));

// IMD-230: Wikimedia Commons place photos and their credits (SAMPLE data).
const image: PlaceImage = {
  url: "https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Sample.jpg/640px-Sample.jpg",
  credit: "Sample Photographer",
  license: "CC BY-SA 4.0",
  license_url: "https://creativecommons.org/licenses/by-sa/4.0",
  source_url: "https://commons.wikimedia.org/wiki/File:Sample.jpg",
};
// The credit's links carry screen-reader text ("… (opens in a new tab)") between the parts.
const CREDIT = /^Photo: Sample Photographer, CC BY-SA 4\.0.* · Wikimedia Commons/;
const credits = () => screen.queryAllByText((_, el) => el?.tagName === "P" && CREDIT.test(el.textContent ?? ""));
const cls = "h-full w-full object-cover";

describe("PlacePhoto", () => {
  it("shows the Commons photo, lazy and sized, named after the place, with its credit", () => {
    const { container } = render(<div className="group relative"><PlacePhoto place={{ name: "City Palace", category: "sight", image }} className={cls} /></div>);
    const img = screen.getByRole("img", { name: "City Palace" });
    expect(img).toHaveAttribute("src", image.url);
    expect(img).toHaveAttribute("loading", "lazy");
    expect(img).toHaveAttribute("width", "640");
    expect(img).toHaveAttribute("height", "427");
    expect(img).toHaveClass("object-cover");
    expect(img).toHaveAttribute("title", "Photo: Sample Photographer, CC BY-SA 4.0 · Wikimedia Commons");
    const credit = container.querySelector("p")!;
    expect(credit).toHaveTextContent(CREDIT);
    expect(credit).toHaveClass("opacity-0", "group-hover:opacity-100", "group-focus-within:opacity-100");
    expect(within(credit).getByRole("link", { name: /CC BY-SA 4\.0/ })).toHaveAttribute("href", image.license_url);
    expect(within(credit).getByRole("link", { name: /Wikimedia Commons/ })).toHaveAttribute("href", image.source_url);
    for (const link of within(credit).getAllByRole("link")) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
  });

  it("falls back to the category illustration without a photo", () => {
    const { container } = render(<PlacePhoto place={{ name: "Lake", category: "nature", image: null }} className={cls} />);
    const img = container.querySelector("img")!;
    expect(img).toHaveAttribute("src", "/illustrations/categories/nature.svg");
    expect(img).toHaveAttribute("alt", "");
    expect(screen.queryByText(/Photo:/)).toBeNull();
  });

  it("never shows an image from another host", () => {
    expect(usableImage({ ...image, url: "https://example.test/x.jpg" })).toBeNull();
    expect(usableImage({ ...image, source_url: "https://example.test/File:x" })).toBeNull();
    expect(usableImage(undefined)).toBeNull();
    const { container } = render(<PlacePhoto place={{ name: "Fort", category: "sight", image: { ...image, url: "http://upload.wikimedia.org/x.jpg" } }} className={cls} />);
    expect(container.querySelector("img")).toHaveAttribute("src", "/illustrations/categories/sight.svg");
  });

  it("keeps a licence without a URL as plain text", () => {
    render(<PhotoCredit image={{ ...image, license: "Public domain", license_url: null }} />);
    expect(screen.getByText((_, el) => el?.tagName === "P" && /^Photo: Sample Photographer, Public domain · Wikimedia Commons/.test(el.textContent ?? ""))).toBeVisible();
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("moves keyboard focus into the credit links, which reveals the credit", async () => {
    const user = userEvent.setup();
    const { container } = render(<div className="group relative"><PlacePhoto place={{ name: "City Palace", category: "sight", image }} className={cls} /></div>);
    await user.tab();
    const licence = screen.getByRole("link", { name: /CC BY-SA 4\.0/ });
    expect(licence).toHaveFocus();
    expect(licence.closest(".group")).toBe(container.firstChild);
    expect(licence.closest("p")).toHaveClass("group-focus-within:opacity-100");
    await user.tab();
    expect(screen.getByRole("link", { name: /Wikimedia Commons/ })).toHaveFocus();
  });

  it("PhotoRow shows a small photo with its credit, or nothing", () => {
    const { rerender, container } = render(<PhotoRow place={{ name: "City Palace", image }} />);
    expect(screen.getByRole("img", { name: "City Palace" })).toHaveAttribute("loading", "lazy");
    expect(credits()).toHaveLength(1);
    rerender(<PhotoRow place={{ name: "City Palace", image: null }} />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("pages show place photos with credits", () => {
  beforeEach(() => resetApi());
  const withPhoto = { ...fixture.place, image };

  it("Explore cards and place details", async () => {
    apiMock.places.mockResolvedValue({ items: [withPhoto], total: 1, limit: 40, offset: 0 });
    apiMock.place.mockResolvedValue({ ...fixture.placeDetail, image });
    renderTrip(<Explore />, "explore");
    const card = (await screen.findByText(fixture.place.name, { selector: "article p" })).closest("article")!;
    expect(within(card).getByRole("img", { name: fixture.place.name })).toHaveAttribute("src", image.url);
    expect(card).toHaveTextContent(CREDIT);
    fireEvent.click(within(card).getByRole("button", { name: `Details of ${fixture.place.name}` }));
    const caption = await vi.waitFor(() => {
      const found = credits().find((el) => el.closest("figcaption"));
      if (!found) throw new Error("no place-details credit yet");
      return found;
    });
    expect(caption).toBeVisible();
    expect(caption).not.toHaveClass("opacity-0");
  });

  it("itinerary stops and the More places strip, with the icon where there is no photo", async () => {
    const [first, second] = fixture.days[0].items;
    apiMock.itinerary.mockResolvedValue({ ...fixture.itinerary, days: [{ ...fixture.days[0], items: [{ ...first, place: { ...first.place, image } }, second] }, fixture.days[1]] });
    apiMock.places.mockResolvedValue({ items: [withPhoto], total: 1, limit: 40, offset: 0 });
    renderTrip(<Itinerary />);
    expect(await screen.findByRole("img", { name: first.place.name })).toHaveAttribute("src", image.url);
    expect(await screen.findByRole("img", { name: fixture.place.name })).toHaveAttribute("src", image.url);
    expect(screen.queryByRole("img", { name: second.place.name })).toBeNull(); // decorative icon, alt=""
    expect(document.querySelector('img[src="/illustrations/categories/nature.svg"]')).not.toBeNull();
  });

  it("trip summary", async () => {
    const [first, second] = fixture.days[0].items;
    apiMock.summary.mockResolvedValue({ ...fixture.summary, days: [{ ...fixture.days[0], items: [{ ...first, place: { ...first.place, image } }, second] }, fixture.days[1]] });
    renderTrip(<Summary />, "summary");
    expect(await screen.findByRole("img", { name: first.place.name })).toHaveAttribute("src", image.url);
    const [credit] = credits();
    expect(credit).toBeVisible();
    expect(credit).not.toHaveClass("opacity-0");
  });
});

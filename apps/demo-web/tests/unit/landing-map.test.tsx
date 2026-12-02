import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import Home from "@/app/page";
import type { Pin } from "@/components/map";

type MapProps = { pins: Pin[]; selected?: string; onSelect?: (id: string) => void; cooperativeGestures?: boolean };
const seen = vi.hoisted(() => ({ props: [] as MapProps[] }));
// The real map is covered in map.test.tsx; here the landing page's wiring to it is checked.
vi.mock("@/components/map", () => ({
  TripMap: (props: MapProps) => {
    seen.props.push(props);
    return <div role="region" aria-label="Preview map">{props.pins.map((pin) => <button key={pin.id} type="button" aria-current={pin.id === props.selected} onClick={() => props.onSelect?.(pin.id)}>{pin.label}</button>)}</div>;
  },
}));
beforeEach(() => { seen.props.length = 0; });
const last = () => seen.props[seen.props.length - 1];
const rows = () => within(screen.getByRole("group", { name: "Example stops" })).getAllByRole("button");

it("passes stable example pins with cooperative gestures and no auto-cycling selection", () => {
  vi.useFakeTimers();
  render(<Home />);
  const first = last();
  expect(first.cooperativeGestures).toBe(true);
  expect(first.pins.length).toBeGreaterThan(1);
  vi.advanceTimersByTime(8000);
  expect(last().pins).toBe(first.pins);
  expect(last().selected).toBe(first.selected);
});
it("selects the matching row when a marker is clicked, and the marker when a row is clicked", () => {
  render(<Home />);
  const map = screen.getByRole("region", { name: "Preview map" });
  const markers = within(map).getAllByRole("button");
  fireEvent.click(markers[2]);
  expect(rows()[2]).toHaveAttribute("aria-pressed", "true");
  expect(within(rows()[2]).getByText("Selected")).toBeVisible();
  expect(rows()[0]).toHaveAttribute("aria-pressed", "false");
  fireEvent.click(rows()[1]);
  expect(last().selected).toBe(last().pins[1].id);
  expect(within(map).getAllByRole("button")[1]).toHaveAttribute("aria-current", "true");
});
it("makes the stop rows keyboard buttons and keeps the floating cards out of the way of clicks", () => {
  const { container } = render(<Home />);
  for (const row of rows()) expect(row).toHaveAttribute("type", "button");
  const cards = [...container.querySelectorAll(".glass")].filter((el) => /Cost estimates|Review your draft/.test(el.textContent ?? ""));
  expect(cards).toHaveLength(2);
  for (const card of cards) expect(card).toHaveClass("pointer-events-none");
});

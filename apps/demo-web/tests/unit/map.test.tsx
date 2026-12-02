import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it, type Mock, vi } from "vitest";
import { createRef } from "react";
import { type MapHandle, TripMap, type Pin } from "@/components/map";

type MapInstance = { options: { container: HTMLElement; style: string; attributionControl: { customAttribution: string }; cooperativeGestures?: boolean }; load: () => void; error: () => void; remove: Mock; fitBounds: Mock; panTo: Mock; flyTo: Mock; addControl: Mock };
const engine = vi.hoisted(() => ({ maps: [] as MapInstance[], worker: vi.fn(), data: vi.fn(), fail: false }));
vi.mock("maplibre-gl", () => {
  class Map {
    load = () => {}; error = () => {};
    remove = vi.fn(); fitBounds = vi.fn(); panTo = vi.fn(); flyTo = vi.fn(); getZoom = () => 12; addControl = vi.fn(); addSource = vi.fn(); addLayer = vi.fn();
    getSource = () => ({ setData: engine.data });
    constructor(public options: MapInstance["options"]) { if (engine.fail) throw new Error("No graphics context"); engine.maps.push(this); }
    on(event: string, callback: () => void) { if (event === "error") this.error = callback; return this; }
    once(event: string, callback: () => void) { if (event === "load") this.load = callback; return this; }
  }
  class Marker {
    position: number[] = [];
    constructor(private options: { element: HTMLElement }) {}
    setLngLat(position: number[]) { this.position = position; return this; }
    addTo(map: MapInstance) { map.options.container.append(this.options.element); return this; }
    remove() { this.options.element.remove(); }
  }
  class LngLatBounds { points: number[][] = []; extend(point: number[]) { this.points.push(point); return this; } }
  class NavigationControl { constructor(public options: unknown) {} }
  return { Map, Marker, LngLatBounds, NavigationControl, setWorkerUrl: engine.worker };
});
const pins: Pin[] = [{ id: "museum", label: "Museum", lat: 26.9, lon: 75.8 }, { id: "garden", label: "Garden", lat: 26.91, lon: 75.81 }];
beforeEach(() => { engine.maps.length = 0; engine.fail = false; engine.worker.mockClear(); engine.data.mockClear(); });
it("keeps the stop list and selection usable without WebGL", () => {
  const select = vi.fn(); render(<TripMap pins={pins} selected="museum" onSelect={select} />);
  expect(screen.getByText(/Map unavailable/)).toBeVisible();
  expect(screen.getByRole("button", { name: "Museum" })).toHaveAttribute("aria-current", "true");
  fireEvent.click(screen.getByRole("button", { name: "Garden" })); expect(select).toHaveBeenCalledWith("garden");
  expect(screen.getByRole("link", { name: "© OpenStreetMap contributors" })).toHaveAttribute("href", "https://www.openstreetmap.org/copyright");
  expect(engine.maps).toHaveLength(0);
});
it("uses the reference OpenFreeMap style/credit and supplied visit-order coordinates", () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as WebGLRenderingContext);
  const select = vi.fn(); const { rerender, unmount } = render(<TripMap pins={pins} selected="museum" onSelect={select} />);
  const map = engine.maps[0];
  expect(map.options.style).toBe("https://tiles.openfreemap.org/styles/liberty");
  expect(map.options.attributionControl.customAttribution).toContain("© OpenStreetMap contributors");
  expect(map.options.attributionControl.customAttribution).toContain('rel="noopener noreferrer"');
  act(() => map.load());
  expect(engine.data).toHaveBeenLastCalledWith(expect.objectContaining({ geometry: { type: "LineString", coordinates: [[75.8, 26.9], [75.81, 26.91]] } }));
  fireEvent.click(screen.getByRole("button", { name: "Garden" })); expect(select).toHaveBeenCalledWith("garden");
  rerender(<TripMap pins={pins} selected="garden" onSelect={select} route={false} />);
  expect(screen.getByRole("button", { name: "Garden" })).toHaveAttribute("aria-current", "true");
  expect(engine.data).toHaveBeenLastCalledWith(expect.objectContaining({ geometry: { type: "LineString", coordinates: [] } }));
  fireEvent.click(screen.getByRole("button", { name: "Fit all stops" })); expect(map.fitBounds).toHaveBeenLastCalledWith(expect.objectContaining({ points: [[75.8, 26.9], [75.81, 26.91]] }), expect.any(Object));
  unmount(); expect(map.remove).toHaveBeenCalledOnce();
});
it("falls back after a style/tile error and removes the map", () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as WebGLRenderingContext);
  render(<TripMap pins={pins} />); const map = engine.maps[0]; act(() => map.error());
  expect(screen.getByText(/Map unavailable/)).toBeVisible(); expect(map.remove).toHaveBeenCalledOnce();
});
it("handles a failed graphics constructor without breaking the rest of the page", () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as WebGLRenderingContext);
  engine.fail = true; render(<TripMap pins={[]} />); expect(screen.getByText(/Map unavailable/)).toBeVisible();
});
it("keeps zoom buttons, and asks for Ctrl/Cmd + wheel only where cooperative gestures are requested", () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as WebGLRenderingContext);
  const { unmount } = render(<TripMap pins={pins} cooperativeGestures />);
  expect(engine.maps[0].options.cooperativeGestures).toBe(true);
  expect(engine.maps[0].addControl).toHaveBeenCalledWith(expect.objectContaining({ options: { showCompass: false } }), "top-right");
  unmount(); render(<TripMap pins={pins} />);
  expect(engine.maps[1].options.cooperativeGestures).toBe(false);
});
it("keeps the user's view when the parent re-renders with the same pins", () => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as WebGLRenderingContext);
  const { rerender } = render(<TripMap pins={pins} selected="museum" />);
  const map = engine.maps[0]; act(() => map.load());
  const fits = map.fitBounds.mock.calls.length;
  rerender(<TripMap pins={pins} selected="museum" />);
  expect(map.fitBounds).toHaveBeenCalledTimes(fits);
  // Overlapping stops: the selected marker is drawn on top.
  expect(screen.getByRole("button", { name: "Museum" }).style.zIndex).toBe("1");
  expect(screen.getByRole("button", { name: "Garden" }).style.zIndex).toBe("");
});
it("focuses a stop: flies to its marker, zooms in and highlights it briefly", () => {
  vi.useFakeTimers();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({} as WebGLRenderingContext);
  const ref = createRef<MapHandle>();
  render(<TripMap ref={ref} pins={pins} />);
  const map = engine.maps[0]; act(() => map.load());
  act(() => ref.current!.focus("garden"));
  expect(map.flyTo).toHaveBeenCalledWith({ center: [75.81, 26.91], zoom: 15, duration: 600 });
  const marker = screen.getByRole("button", { name: "Garden" });
  expect(marker.style.boxShadow).not.toBe(""); expect(marker.style.zIndex).toBe("2");
  act(() => vi.advanceTimersByTime(1600));
  expect(marker.style.boxShadow).toBe(""); expect(marker.style.zIndex).toBe("");
  act(() => ref.current!.focus("missing")); expect(map.flyTo).toHaveBeenCalledOnce();
});

"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import { type GeoJSONSource, LngLatBounds, Map as MapLibreMap, Marker, NavigationControl, setWorkerUrl } from "maplibre-gl";
import { type Ref, useEffect, useEffectEvent, useImperativeHandle, useMemo, useRef, useState, useSyncExternalStore } from "react";

export type Pin = { id: string; lat: number; lon: number; label?: string; color?: string };
/** `focus` pans and zooms to a stop's marker and briefly highlights it. */
export type MapHandle = { focus: (id: string) => void };

// Match apps/web/lib/map.ts and MapPanel's contributor credit; style attributions stay enabled.
const STYLE = "https://tiles.openfreemap.org/styles/liberty";
const WORKER = new URL("../node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href;
const OSM_CREDIT = '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap contributors</a>';
const LINE = "visit-order";

type Props = {
  pins: Pin[]; selected?: string; onSelect?: (id: string) => void; route?: boolean;
  /** Wheel zoom needs Ctrl/Cmd and touch panning two fingers, so the page around the map still scrolls. */
  cooperativeGestures?: boolean;
  ref?: Ref<MapHandle>;
};

function fitPins(map: MapLibreMap, pins: Pin[]) {
  if (!pins.length) return;
  const bounds = new LngLatBounds();
  pins.forEach((pin) => bounds.extend([pin.lon, pin.lat]));
  map.fitBounds(bounds, { padding: 48, maxZoom: 15, duration: 0 });
}

function webglAvailable() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

const subscribe = () => () => {};

/** Keep server and initial hydration markup alike before checking the browser's WebGL support. */
export function TripMap(props: Props) {
  const client = useSyncExternalStore(subscribe, () => true, () => false);
  return client ? <BrowserMap {...props} /> : <div role="status" className="grid h-full place-items-center bg-canvas text-sm text-muted">Loading map…</div>;
}

/** OpenFreeMap map of supplied stop coordinates; straight lines show visit order, not directions. */
function BrowserMap(props: Props) {
  const [failed, setFailed] = useState(() => !webglAvailable());
  if (failed) {
    return (
      <div className="flex h-full flex-col justify-center overflow-auto bg-canvas p-4">
        <p className="text-sm font-semibold">Map unavailable. Your itinerary is still available in the stop list.</p>
        <ol className="mt-3 space-y-2">
          {props.pins.map((pin, index) => (
            <li key={pin.id}><button type="button" onClick={() => props.onSelect?.(pin.id)} aria-current={pin.id === props.selected ? "true" : undefined} className="text-sm font-semibold text-coral underline">{pin.label ?? `Stop ${index + 1}`}</button></li>
          ))}
        </ol>
        <a href="https://www.openstreetmap.org/copyright" className="mt-3 text-xs text-muted">© OpenStreetMap contributors</a>
      </div>
    );
  }
  return <LiveMap {...props} onFail={() => setFailed(true)} />;
}

function LiveMap({ pins, selected, onSelect, route = true, cooperativeGestures = false, ref, onFail }: Props & { onFail: () => void }) {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const markers = useRef(new Map<string, HTMLButtonElement>());
  const fail = useEffectEvent(onFail);
  const select = useEffectEvent((id: string) => onSelect?.(id));
  const coordinates = useMemo(() => pins.map((pin) => [pin.lon, pin.lat]), [pins]);
  const cooperative = useRef(cooperativeGestures);

  useEffect(() => {
    if (!container.current) return;
    let instance: MapLibreMap;
    try {
      setWorkerUrl(WORKER);
      instance = new MapLibreMap({ container: container.current, style: STYLE, attributionControl: { compact: false, customAttribution: OSM_CREDIT }, cooperativeGestures: cooperative.current });
      instance.addControl(new NavigationControl({ showCompass: false }), "top-right");
      instance.on("error", () => fail());
      instance.once("load", () => {
        instance.addSource(LINE, { type: "geojson", data: { type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: [] } } });
        instance.addLayer({ id: LINE, type: "line", source: LINE, paint: { "line-color": "#0f172a", "line-width": 3, "line-dasharray": [2, 2] } });
        setMap(instance);
      });
    } catch {
      fail();
      return;
    }
    return () => instance.remove();
  }, []);

  useEffect(() => {
    if (!map) return;
    const owned = markers.current;
    const added = pins.map((pin, index) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = String(index + 1);
      button.className = "grid h-8 w-8 place-items-center rounded-full border-2 border-white text-xs font-bold text-white shadow-lg";
      button.style.backgroundColor = pin.color ?? "#c93816";
      button.setAttribute("aria-label", pin.label ?? `Stop ${index + 1}`);
      button.addEventListener("click", () => select(pin.id));
      owned.set(pin.id, button);
      return new Marker({ element: button }).setLngLat([pin.lon, pin.lat]).addTo(map);
    });
    map.getSource<GeoJSONSource>(LINE)?.setData({ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: route ? coordinates : [] } });
    fitPins(map, pins);
    return () => { added.forEach((marker) => marker.remove()); owned.clear(); };
  }, [map, pins, coordinates, route]);

  useImperativeHandle(ref, () => ({
    focus(id: string) {
      const pin = pins.find((candidate) => candidate.id === id);
      if (!map || !pin) return;
      map.flyTo({ center: [pin.lon, pin.lat], zoom: Math.max(map.getZoom(), 15), duration: 600 });
      const button = markers.current.get(id);
      if (!button) return;
      button.style.boxShadow = "0 0 0 6px rgba(201, 56, 22, 0.45)";
      button.style.zIndex = "2";
      setTimeout(() => { button.style.boxShadow = ""; button.style.zIndex = button.getAttribute("aria-current") === "true" ? "1" : ""; }, 1600);
    },
  }), [map, pins]);

  useEffect(() => {
    markers.current.forEach((button, id) => {
      button.setAttribute("aria-current", String(id === selected));
      button.style.outline = id === selected ? "3px solid #0f172a" : "";
      // Stops a few metres apart overlap; the selected one is drawn on top.
      button.style.zIndex = id === selected ? "1" : "";
    });
    const pin = pins.find((candidate) => candidate.id === selected);
    if (map && pin) map.panTo([pin.lon, pin.lat], { duration: 0 });
  }, [map, pins, selected]);

  return (
    <div className="relative h-full w-full">
      <div ref={container} className="h-full w-full overflow-hidden bg-canvas" aria-label="Itinerary map" />
      <button type="button" onClick={() => map && fitPins(map, pins)} className="absolute right-3 top-24 rounded-lg bg-white px-2 py-1 text-xs font-semibold shadow" aria-label="Fit all stops">Fit all</button>
    </div>
  );
}

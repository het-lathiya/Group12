import type { ImportStatus, LiveDestination } from "@/lib/api";

// The import of a live destination as words (Amendment A2 §9.1). Pure, so it is unit tested.

/** The generation poll delays (A2 §9.1): 2, 3, 4, then every 5 s. */
export const POLL_DELAYS_MS = [2000, 3000, 4000, 5000] as const;

export function pollDelay(attempt: number): number {
  return POLL_DELAYS_MS[Math.min(Math.max(attempt, 0), POLL_DELAYS_MS.length - 1)];
}

const TERMINAL: ReadonlySet<ImportStatus> = new Set(["completed", "insufficient_data", "failed"]);
export const isTerminal = (status: ImportStatus) => TERMINAL.has(status);

export const BUILDING_TEXT = "Building your city: finding places…";
export const FAILED_TEXT = "We could not reach the map data service. Try again in a few minutes.";
export const BUSY_TEXT = "The service is busy.";

export type ImportView =
  | { phase: "running"; text: string }
  | { phase: "ready"; text: string }
  | { phase: "insufficient"; text: string; nearby: string | null }
  | { phase: "failed"; text: string };

export function importView(live: LiveDestination): ImportView {
  const s = live.import;
  switch (s.status) {
    case "queued":
    case "running":
      return { phase: "running", text: BUILDING_TEXT };
    case "completed":
      return { phase: "ready", text: `Ready: ${s.places_usable ?? 0} places from OpenStreetMap` };
    case "insufficient_data": {
      const first = `We could not find enough places for ${live.name} yet.`;
      // The API never names the city itself, but guard anyway so the button can't loop.
      const nearby = s.nearby_city && s.nearby_city !== live.name ? s.nearby_city : null;
      return { phase: "insufficient", nearby, text: nearby ? `${first} Try ${nearby}, a larger city nearby.` : `${first} No larger city nearby.` };
    }
    default:
      return { phase: "failed", text: s.failure_reason === "rate_limited" ? `${FAILED_TEXT} ${BUSY_TEXT}` : FAILED_TEXT };
  }
}

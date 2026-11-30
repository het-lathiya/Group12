import { describe, expect, it } from "vitest";

import type { ImportState, LiveDestination } from "@/lib/api";
import { BUILDING_TEXT, BUSY_TEXT, FAILED_TEXT, importView, isTerminal, pollDelay } from "@/lib/import-progress";

function live(state: Partial<ImportState>): LiveDestination {
  return {
    destination_id: "d1", slug: "liveton", name: "Liveton", region: null, country_code: "IN", timezone: "Asia/Kolkata", currency: "INR", data_tier: "live",
    import: { status: "queued", failure_reason: null, places_found: null, places_usable: null, nearby_city: null, started_at: null, imported_at: null, expires_at: null, ...state },
  };
}

describe("import progress state machine (A2 §9.1)", () => {
  it("polls at 2, 3, 4, then every 5 seconds", () => {
    expect([0, 1, 2, 3, 4, 10].map(pollDelay)).toEqual([2000, 3000, 4000, 5000, 5000, 5000]);
    expect(pollDelay(-1)).toBe(2000);
  });

  it("stops only at completed, insufficient_data or failed", () => {
    expect(isTerminal("queued")).toBe(false);
    expect(isTerminal("running")).toBe(false);
    expect(isTerminal("completed")).toBe(true);
    expect(isTerminal("insufficient_data")).toBe(true);
    expect(isTerminal("failed")).toBe(true);
  });

  it("queued and running read as building", () => {
    expect(importView(live({ status: "queued" }))).toEqual({ phase: "running", text: BUILDING_TEXT });
    expect(importView(live({ status: "running" }))).toEqual({ phase: "running", text: BUILDING_TEXT });
  });

  it("completed names the usable place count", () => {
    expect(importView(live({ status: "completed", places_usable: 52 }))).toEqual({ phase: "ready", text: "Ready: 52 places from OpenStreetMap" });
    expect(importView(live({ status: "completed" })).text).toBe("Ready: 0 places from OpenStreetMap");
  });

  it("insufficient_data suggests the nearby city, or says there is none", () => {
    expect(importView(live({ status: "insufficient_data", nearby_city: "Bigtown" }))).toEqual({
      phase: "insufficient", nearby: "Bigtown", text: "We could not find enough places for Liveton yet. Try Bigtown, a larger city nearby.",
    });
    expect(importView(live({ status: "insufficient_data" }))).toEqual({
      phase: "insufficient", nearby: null, text: "We could not find enough places for Liveton yet. No larger city nearby.",
    });
    // Never suggests the city itself, so the button cannot loop.
    expect(importView(live({ status: "insufficient_data", nearby_city: "Liveton" }))).toMatchObject({ nearby: null });
  });

  it("failed says the service is busy only when rate limited", () => {
    expect(importView(live({ status: "failed", failure_reason: "timeout" }))).toEqual({ phase: "failed", text: FAILED_TEXT });
    expect(importView(live({ status: "failed", failure_reason: "rate_limited" })).text).toBe(`${FAILED_TEXT} ${BUSY_TEXT}`);
  });
});

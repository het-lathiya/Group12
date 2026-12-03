import { type Mock, vi } from "vitest";
import type { api as realApi } from "@/lib/api";
import * as fixture from "./fixtures";

const names: (keyof typeof realApi)[] = ["me", "updateMe", "destinations", "places", "trips", "trip", "createTrip", "deleteTrip", "savePreferences", "startGeneration", "regenerateItinerary", "generation", "regenerateDay", "itinerary", "moveItem", "deleteItem", "addItem", "validate", "costs", "updateBudget", "transport", "chooseTransport", "clearTransport", "versions", "saveVersion", "restoreVersion", "summary", "duplicate", "searchCities", "resolveCity", "importStatus", "destination", "savedPlaces", "savePlace", "unsavePlace", "place", "updateTrip", "preferences", "latestItinerary"];
export const apiMock = Object.fromEntries(names.map((name) => [name, vi.fn()])) as Record<keyof typeof realApi, Mock>;
export function resetApi() {
  names.forEach((name) => apiMock[name].mockReset().mockRejectedValue(new Error(`Unexpected API call: ${name}`)));
  const defaults = {
    me: fixture.profile, updateMe: fixture.profile, destinations: [fixture.destination], places: { items: [fixture.place], total: 1, limit: 40, offset: 0 },
    trips: { items: [fixture.trip], total: 1, limit: 50, offset: 0 }, trip: fixture.trip, createTrip: fixture.trip, deleteTrip: undefined,
    savePreferences: fixture.preferences, preferences: fixture.preferences, updateTrip: fixture.trip, place: fixture.placeDetail, latestItinerary: { trip_id: "trip-1" }, startGeneration: fixture.generation, regenerateItinerary: fixture.generation, generation: fixture.generation, regenerateDay: fixture.generation,
    itinerary: fixture.itinerary, moveItem: { changed_days: fixture.days, findings: [], plan_revision: 8, totals: fixture.itinerary.totals },
    deleteItem: { changed_days: [{ ...fixture.days[0], items: [fixture.days[0].items[1]] }], findings: [], plan_revision: 8, totals: fixture.itinerary.totals },
    addItem: { changed_days: fixture.days, findings: [], plan_revision: 9, totals: fixture.itinerary.totals }, validate: { findings: [], plan_revision: 8, validation_summary: { errors: 0, warnings: 0, infos: 0 } },
    costs: fixture.costs, updateBudget: fixture.costs, transport: fixture.transport, chooseTransport: fixture.costs, clearTransport: fixture.costs, versions: fixture.versions, saveVersion: fixture.versions[1], restoreVersion: fixture.itinerary,
    summary: fixture.summary, duplicate: { ...fixture.trip, id: "copied-trip" }, searchCities: { results: [] }, resolveCity: fixture.live("queued"), importStatus: fixture.live("completed", { places_usable: 45 }),
    destination: { ...fixture.liveDetail, data_tier: "curated", attribution: [] }, savedPlaces: [], savePlace: undefined, unsavePlace: undefined,
  };
  for (const [name, value] of Object.entries(defaults)) apiMock[name as keyof typeof realApi].mockImplementation(async () => value === undefined ? undefined : structuredClone(value));
}

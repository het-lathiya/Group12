"use client";

// Typed client for the Group12 API (contracts/openapi.v1.json). Every call carries the Supabase
// access token. The browser only ever calls same-origin /api/v1 (proxied to staging).
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/* ---------------- Supabase ---------------- */
let sb: SupabaseClient | undefined;
let refreshInFlight: Promise<string | null> | null = null;

export function supabaseConfigError(): string | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  if (!url || !key || /[<>]/.test(url) || /[<>]/.test(key)) {
    return "Supabase is not configured. Replace the placeholder NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY values in apps/demo-web/.env.local.";
  }
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return "NEXT_PUBLIC_SUPABASE_URL must be an http:// or https:// URL.";
    }
  } catch {
    return "NEXT_PUBLIC_SUPABASE_URL is not a valid URL.";
  }
  return null;
}

export function isSupabaseConfigured(): boolean {
  return supabaseConfigError() === null;
}

export function supabase(): SupabaseClient {
  if (!sb) {
    const err = supabaseConfigError();
    if (err) throw new Error(err);
    sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(), process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!.trim(), {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: "tripbook-demo-auth" },
    });
  }
  return sb;
}

/* ---------------- Types (subset of the contract) ---------------- */
export type Money = { amount: string; currency: string };
export type TripStatus = "draft" | "ready" | "archived";
export type Trip = {
  id: string; title: string; destination_id: string;
  destination: { id: string; name: string; currency: string; timezone: string; is_sample: boolean };
  start_date: string; end_date: string; num_days: number; adults: number; children: number;
  budget: Money | null; status: TripStatus; has_itinerary: boolean; plan_revision: number; plan_stale: boolean;
  group_needs: string[]; created_at: string; updated_at: string;
};
export type Destination = { id: string; name: string; slug: string; region: string | null; country_code: string; currency: string; timezone: string; is_sample: boolean; center: { lat: number; lon: number } };
export type Category = "sight" | "museum" | "nature" | "food" | "shopping" | "entertainment" | "religious" | "activity" | "stay";
export type SourceLabel = "curated" | "estimate" | "unavailable";
export type TravelLeg = { distance_m: number; minutes: number; mode: "walking" | "local_transport" | "car"; source: string };
export type SourceRef = { title: string; source_name: string; url: string | null; kind: "place" | "guide"; licence?: string | null; attribution_text?: string | null };
export type PlaceImage = { url: string; credit: string; license: string; license_url: string | null; source_url: string };
export type Item = {
  id: string; position: number; start_time: string; end_time: string; duration_min: number;
  slot_type: "activity" | "meal" | "rest"; is_locked: boolean; must_visit: boolean;
  note: string | null; note_origin: string; origin: string;
  place: { id: string; name: string; category: Category; lat: number; lon: number; hours_label: SourceLabel; image?: PlaceImage | null };
  cost: { currency: string; min: string; max: string; label: SourceLabel } | null;
  travel_from_previous: TravelLeg | null; sources: SourceRef[];
};
export type Day = { day_number: number; date: string; theme: string | null; items: Item[]; day_cost: { currency: string; min: string; max: string; complete: boolean } };
export type Finding = { id: string; code: string; severity: "error" | "warning" | "info"; message: string; day_number: number | null; item_id: string | null; suggested_fix: string | null };
export type Totals = { currency: string; planning_total: string; estimate: { min: string; max: string }; complete: boolean; incomplete_count: number };
export type Itinerary = { trip_id: string; version_id: string | null; plan_revision: number; plan_stale: boolean; is_current: boolean; days: Day[]; findings: Finding[]; totals: Totals; source: { outcome: string; provider: string } | null };
export type EditResult = { changed_days: Day[]; findings: Finding[]; plan_revision: number; totals: Totals };
export type Generation = {
  id: string; trip_id: string; status: "queued" | "running" | "validating" | "repairing" | "completed" | "failed";
  mode: "ai" | "rule_based"; outcome: string | null; failure_message: string | null; next_action: string | null;
  plan_revision: number | null; validation_summary: { errors: number; warnings: number; infos: number };
};
export type CostSummary = {
  currency: string; planning_total: string; estimate: { min: string; max: string }; complete: boolean;
  budget: { amount: string | null; excess: string | null; ratio_pct: number | null; status: "none" | "near" | "exceeded" };
  by_category: { category: string; label: string; min: string; max: string }[];
  by_day: { day_number: number; min: string; max: string; contingency_share: string }[];
  contingency: { amount: string; pct: number }; per_traveller: { label: string; largest_share: string; travellers: number };
  alerts: Finding[]; incomplete_items: string[]; settings: { contingency_pct: number; stay_budget_per_night: string | null; transport_allowance_per_day: string | null; intercity?: IntercityChoice | null };
};
// Intercity fares (Yaanmitra): "listed" is the travel site's price for that date, "estimated" is indicative; neither is a quote.
export type FareLabel = "listed" | "estimated";
export type IntercityChoice = { origin: string; amount: string; currency: "INR"; fare: FareLabel; summary: string; read_at: string | null };
export type TransportOption = {
  option_id: string; mode: string; title: string; operator: string | null; subtitle: string | null; depart: string; arrive: string; duration_min: number; stops: number | null;
  price: string; price_per: "person" | "vehicle"; fare: FareLabel; price_note: string | null; source_name: string | null; source_url: string | null; read_at: string | null; booking_url: string | null;
};
export type TransportSearch = {
  origin: { id: string; name: string; state: string | null }; destination: { id: string; name: string; state: string | null }; date: string; passengers: number; currency: "INR";
  data: "snapshot" | "live" | "none"; read_at: string | null; retrieved_at: string; modes: { mode: string; count: number; options: TransportOption[] }[]; notes: string[]; attribution: string; chosen: IntercityChoice | null;
};
export type Version = { id: string; version_no: number; kind: string; name: string | null; reason: string; created_at: string; plan_revision: number; generation_id: string | null; validation_summary: { errors: number; warnings: number; infos: number } };
export type Place = {
  id: string; name: string; category: Category; lat: number; lon: number; typical_duration_min: number;
  price: { currency: string; min: string; max: string | null; label: SourceLabel } | null; price_label: SourceLabel;
  tags: string[]; verification_status: string; source_name?: string | null; suitability: { step_free: boolean | null; child_friendly: boolean | null; indoor: boolean | null };
  distance_m?: number | null; image?: PlaceImage | null;
};
export type PlaceDetail = Place & {
  description: string | null; address: string | null; hours_label: SourceLabel; hours_checked_on: string | null;
  hours: { weekday: number; is_closed: boolean; open_time: string | null; close_time: string | null; closes_next_day: boolean }[];
  source: { name: string; licence: string; attribution_text: string | null; url: string | null; retrieved_on: string | null };
};
export type PlaceQuery = { destination_id: string; q?: string; category?: string; price_max?: string; near_lat?: number; near_lon?: number; max_distance_m?: number; limit?: number; offset?: number };
export type TripInput = { title: string; destination_id: string; start_date: string; end_date: string; adults: number; children: number; budget?: Money | null; group_needs?: string[] };
export type PreferencesInput = { interests: string[]; pace: string; budget_priority: string; transport_pref?: string; accommodation_type?: string; step_free_required?: boolean; notes?: string | null; must_visit_place_ids?: string[] };
export type Preferences = Required<PreferencesInput> & { must_visit_places: { id: string; name: string }[]; effects: { field: string; effect: "filter" | "rank" | "note" }[]; saved: boolean };
export type Profile = { id: string; email: string | null; display_name: string | null; home_country: string | null; preferred_currency: string | null; ai_notice_ack_at: string | null; default_preferences: Record<string, unknown> };
export type Summary = { trip: Trip; days: Day[]; costs: CostSummary; unresolved_findings: Finding[]; generated_at: string };
type Page<T> = { items: T[]; total: number; limit: number; offset: number };

/* Any-city types (Amendment A2 §5), copied from contracts/openapi.any-city.v1.json. */
export type DataTier = "curated" | "live";
export type CityCandidate = { osm_ref: string; name: string; display_name: string; region: string | null; country_code: string; lat: number; lon: number; kind: "city" | "town" | "village" | "municipality"; destination_id: string | null; data_tier: DataTier | null };
export type ImportStatus = "queued" | "running" | "completed" | "insufficient_data" | "failed";
export type ImportState = {
  status: ImportStatus; failure_reason: "provider_unavailable" | "rate_limited" | "timeout" | "internal" | null;
  places_found: number | null; places_usable: number | null; nearby_city: string | null;
  started_at: string | null; imported_at: string | null; expires_at: string | null;
};
export type LiveDestination = { destination_id: string; slug: string; name: string; region: string | null; country_code: string; timezone: string; currency: string; data_tier: "live"; import: ImportState };
export type Attribution = { source_name: string; licence: string; attribution_text: string | null; url: string | null };
export type DestinationDetail = Destination & { data_tier: DataTier; imported_at: string | null; attribution: Attribution[]; import: ImportState | null };

/* ---------------- Errors ---------------- */
export class ApiError extends Error {
  constructor(readonly status: number, readonly code: string, message: string, readonly details: { field?: string; message: string }[] = []) { super(message); }
}

export function formatApiError(err: unknown): string {
  if (err instanceof ApiError && err.details.length > 0) {
    const parts = err.details.map((d) => (d.field ? `${d.field}: ${d.message}` : d.message));
    return `${err.message} (${parts.join("; ")})`;
  }
  return err instanceof Error ? err.message : "Something went wrong. Please try again.";
}

const BASE = process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api/v1";

async function token(): Promise<string | null> {
  const { data } = await supabase().auth.getSession();
  return data.session?.access_token ?? null;
}

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = supabase().auth.refreshSession()
      .then(({ data }) => data.session?.access_token ?? null)
      .catch(() => null)
      .finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  const doFetch = async (t: string | null) => {
    const headers: Record<string, string> = {
      "X-Request-ID": crypto.randomUUID(),
      ...(t ? { Authorization: `Bearer ${t}` } : {}),
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    };
    try {
      return await fetch(BASE + path, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new ApiError(0, "OFFLINE", "The server could not be reached. Check your connection and try again.");
    }
  };
  let res = await doFetch(await token());
  if (res.status === 401) {
    const refreshed = await refreshAccessToken();
    if (refreshed) res = await doFetch(refreshed);
    if (res.status === 401) {
      await supabase().auth.signOut({ scope: "local" });
      if (typeof window !== "undefined") {
        const next = location.pathname + location.search;
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- A document reload clears private client state after session expiry.
        window.location.assign(`/sign-in/?next=${encodeURIComponent(next)}`);
      }
      throw new ApiError(401, "UNAUTHENTICATED", "Please sign in again.");
    }
  }
  if (res.status === 204) return undefined as T;
  const json = await res.json().catch(() => undefined);
  if (!res.ok) {
    const e = json?.error;
    throw new ApiError(res.status, e?.code ?? "INTERNAL", e?.message ?? "Something went wrong. Please try again.", e?.details ?? []);
  }
  return json as T;
}

/* ---------------- Endpoints ---------------- */
const q = (o: Record<string, string | number | boolean | undefined>) => {
  const s = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => v !== undefined && v !== "" && s.set(k, String(v)));
  const str = s.toString(); return str ? "?" + str : "";
};

export type ValidateResult = { plan_revision: number; findings: Finding[]; validation_summary: { errors: number; warnings: number; infos: number } };

export const api = {
  me: () => call<Profile>("GET", "/me"),
  updateMe: (b: Partial<{ display_name: string | null; home_country: string | null; preferred_currency: string | null; ai_notice_acknowledged: boolean }>) => call<Profile>("PATCH", "/me", b),

  destinations: () => call<Destination[]>("GET", "/destinations"),
  places: (p: PlaceQuery) => call<Page<Place>>("GET", "/places" + q({ limit: 30, ...p })),
  place: (id: string) => call<PlaceDetail>("GET", `/places/${id}`),

  // shortcut: the 50 most recently updated trips, archived ones included; page when someone has more.
  trips: () => call<Page<Trip>>("GET", "/trips" + q({ limit: 50, include_archived: true })),
  trip: (id: string) => call<Trip>("GET", `/trips/${id}`),
  createTrip: (b: TripInput) => call<Trip>("POST", "/trips", b),
  updateTrip: (id: string, b: Partial<TripInput> & { status?: "archived" | "ready" }) => call<Trip>("PATCH", `/trips/${id}`, b),
  deleteTrip: (id: string) => call<void>("DELETE", `/trips/${id}`),
  preferences: (id: string) => call<Preferences>("GET", `/trips/${id}/preferences`),
  savePreferences: (id: string, b: PreferencesInput) => call<Preferences>("PUT", `/trips/${id}/preferences`, b),
  latestItinerary: () => call<{ trip_id: string | null }>("GET", "/itineraries/latest"),

  startGeneration: (id: string, mode: "ai" | "rule_based" = "ai") => call<Generation>("POST", `/trips/${id}/generations`, { mode }),
  regenerateItinerary: (id: string, plan_revision: number, mode: "ai" | "rule_based" = "ai") => call<Generation>("POST", `/trips/${id}/itinerary/regenerate`, { plan_revision, mode }),
  generation: (gid: string) => call<Generation>("GET", `/generations/${gid}`),
  regenerateDay: (id: string, day: number, plan_revision: number) => call<Generation>("POST", `/trips/${id}/itinerary/days/${day}/regenerate`, { plan_revision, mode: "ai" }),

  itinerary: (id: string) => call<Itinerary>("GET", `/trips/${id}/itinerary`),
  moveItem: (itemId: string, b: { plan_revision: number; position?: number; day_number?: number; start_time?: string; is_locked?: boolean; duration_min?: number }) => call<EditResult>("PATCH", `/itinerary/items/${itemId}`, b),
  deleteItem: (itemId: string, plan_revision: number) => call<EditResult>("DELETE", `/itinerary/items/${itemId}?plan_revision=${plan_revision}`),
  addItem: (id: string, b: { day_number: number; place_id: string; plan_revision: number }) => call<EditResult>("POST", `/trips/${id}/itinerary/items`, b),
  validate: (id: string, plan_revision: number) => call<ValidateResult>("POST", `/trips/${id}/itinerary/validate`, { plan_revision }),

  costs: (id: string) => call<CostSummary>("GET", `/trips/${id}/costs`),
  updateBudget: (id: string, b: { contingency_pct?: number; stay_budget_per_night?: string | null; transport_allowance_per_day?: string | null }) => call<CostSummary>("PATCH", `/trips/${id}/budget-settings`, b),
  transport: (id: string, origin: string, date?: string) => call<TransportSearch>("GET", `/trips/${id}/transport` + q({ origin: origin.trim(), date })),
  chooseTransport: (id: string, b: { origin: string; date: string; option_id: string }) => call<CostSummary>("PUT", `/trips/${id}/transport/choice`, b),
  clearTransport: (id: string) => call<CostSummary>("DELETE", `/trips/${id}/transport/choice`),
  versions: (id: string) => call<Version[]>("GET", `/trips/${id}/versions`),
  saveVersion: (id: string, name: string, plan_revision: number) => call<Version>("POST", `/trips/${id}/versions`, { name, plan_revision }),
  restoreVersion: (id: string, vid: string, plan_revision: number) => call<Itinerary>("POST", `/trips/${id}/versions/${vid}/restore`, { plan_revision }),
  summary: (id: string) => call<Summary>("GET", `/trips/${id}/summary`),
  duplicate: (id: string) => call<Trip>("POST", `/trips/${id}/duplicate`),

  // API-76 to API-79: mounted only while the API's any_city_mode is ON (Amendment A2 §5).
  searchCities: (text: string) => call<{ results: CityCandidate[] }>("GET", "/destinations/search" + q({ q: text.trim() })),
  resolveCity: (osm_ref: string) => call<LiveDestination>("POST", "/destinations/resolve", { osm_ref }),
  importStatus: (destinationId: string) => call<LiveDestination>("GET", `/destinations/${destinationId}/import`),
  destination: (destinationId: string) => call<DestinationDetail>("GET", `/destinations/${destinationId}`),

  savedPlaces: (id: string) => call<Place[]>("GET", `/trips/${id}/saved-places`),
  savePlace: (id: string, pid: string) => call<void>("PUT", `/trips/${id}/saved-places/${pid}`),
  unsavePlace: (id: string, pid: string) => call<void>("DELETE", `/trips/${id}/saved-places/${pid}`),
};

/* ---------------- Helpers ---------------- */
export function localIsoDate(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addLocalDays(isoDate: string, n: number): string {
  const [y, m, day] = isoDate.split("-").map(Number);
  return localIsoDate(new Date(y, m - 1, day + n));
}

export function money(v: string | number | null | undefined, currency = "INR") {
  if (v === null || v === undefined || v === "") return "—";
  const n = typeof v === "string" ? parseFloat(v) : v;
  if (!Number.isFinite(n)) return "—";
  const sym: Record<string, string> = { INR: "₹", USD: "$", EUR: "€", GBP: "£" };
  const sign = n < 0 ? "-" : "";
  return sign + (sym[currency] ?? currency + " ") + Math.round(Math.abs(n)).toLocaleString("en-IN");
}

export function range(min: string, max: string, currency: string) {
  const a = parseFloat(min);
  const b = parseFloat(max);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return money(Number.isFinite(a) ? a : b, currency);
  if (Math.round(a) === Math.round(b)) return money(a, currency);
  const maxStr = b < 0 ? money(b, currency) : Math.round(b).toLocaleString("en-IN");
  return `${money(a, currency)}–${maxStr}`;
}
export function fmtTime(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}
export function fmtDate(iso: string, opts: Intl.DateTimeFormatOptions = { weekday: "long", month: "short", day: "numeric" }) {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-IN", opts);
}

const photo = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=800&q=70`;
// Udaipur and Varanasi have no checked photo, so they use the neutral fallback.
const destPhotos: [RegExp, string][] = [
  [/jaipur/i, "photo-1477587458883-47145ed94245"], [/goa/i, "photo-1512343879784-a960bf40e7f2"],
  [/kerala|kochi|alleppey/i, "photo-1602216056096-3b40cc0c9944"], [/manali|himachal/i, "photo-1626621341517-bbf3d9990a23"],
  [/mumbai/i, "photo-1529253355930-ddbe423a2ac7"], [/delhi/i, "photo-1587474260584-136574528ed5"],
];
export function destinationPhoto(name: string) {
  return photo(destPhotos.find(([r]) => r.test(name))?.[1] ?? "photo-1500530855697-b586d89ba3ee");
}
// Decorative, locally drawn category icons; these never imply a photo of a particular place.
const categoryIllustrations: Record<Category, string> = {
  sight: "/illustrations/categories/sight.svg",
  museum: "/illustrations/categories/museum.svg",
  nature: "/illustrations/categories/nature.svg",
  food: "/illustrations/categories/food.svg",
  shopping: "/illustrations/categories/shopping.svg",
  entertainment: "/illustrations/categories/entertainment.svg",
  religious: "/illustrations/categories/religious.svg",
  activity: "/illustrations/categories/activity.svg",
  stay: "/illustrations/categories/stay.svg",
};
export function placePhoto(category: Category) {
  return categoryIllustrations[category] ?? categoryIllustrations.sight;
}
export const categoryIcon: Record<string, string> = {
  sight: "photo_camera", museum: "museum", nature: "park", food: "restaurant", shopping: "shopping_bag",
  entertainment: "theater_comedy", religious: "temple_hindu", activity: "local_activity", stay: "hotel",
  activities: "local_activity", transport: "train", accommodation: "hotel", other: "category", contingency: "savings",
};
export const legIcon = { walking: "directions_walk", local_transport: "directions_bus", car: "local_taxi" } as const;
export function legText(leg: TravelLeg) {
  return `${leg.minutes} min ${leg.mode.replace("_", " ")} (${(leg.distance_m / 1000).toFixed(1)} km)${leg.source === "fallback_estimate" ? " • estimate" : ""}`;
}

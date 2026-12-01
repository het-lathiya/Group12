import { money, range } from "@/lib/api";

// IMD-227: a live place's price can only come from OpenStreetMap fee/charge tags, never inferred.
export const OSM_PRICE_SOURCE = "OpenStreetMap (not checked)";

/** The price chip text; `osm` marks a price from OpenStreetMap (a live place), shown with its source. */
export function priceText(min: string, max: string | null | undefined, currency: string, osm: boolean): string {
  if (parseFloat(min) === 0 && (!max || parseFloat(max) === 0)) return osm ? "Free · OpenStreetMap" : "Free";
  const amount = max && max !== min ? range(min, max, currency) : money(min, currency);
  return osm ? `${amount} · ${OSM_PRICE_SOURCE}` : amount;
}

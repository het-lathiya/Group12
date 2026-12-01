import { describe, expect, it } from "vitest";

import { priceText } from "@/lib/price-label";

describe("price chip text (IMD-227)", () => {
  it.each([
    ["0.00", null, true, "Free · OpenStreetMap"],
    ["0.00", "0.00", true, "Free · OpenStreetMap"],
    ["50.00", null, true, "₹50 · OpenStreetMap (not checked)"],
    ["100.00", "100.00", true, "₹100 · OpenStreetMap (not checked)"],
    ["50.00", null, false, "₹50"],
    ["0.00", null, false, "Free"],
    ["0", "0.00", false, "Free"],
    ["0.00", "0", true, "Free · OpenStreetMap"],
    ["0.00", "50.00", false, "₹0–50"],
    ["0.00", "50.00", true, "₹0–50 · OpenStreetMap (not checked)"],
    ["50.00", "80.00", false, "₹50–80"],
  ])("%s–%s osm=%s → %s", (min, max, osm, text) => {
    expect(priceText(min, max, "INR", osm)).toBe(text);
  });
});

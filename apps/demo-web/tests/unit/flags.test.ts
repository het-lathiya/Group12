import { describe, expect, it } from "vitest";

import { anyCityOn } from "@/lib/flags";

describe("any_city_mode switch (A2 §3.1, same rule as apps/web)", () => {
  it.each([
    ["", false],
    [undefined, false],
    ["versions,wishlist", false],
    ["!any_city_mode", true],
    ["versions, !any_city_mode", true],
    ["!any_city_mode,any_city_mode", false],
    ["any_city_mode", false],
  ])("%j → %s", (raw, on) => {
    expect(anyCityOn(raw)).toBe(on);
  });
});

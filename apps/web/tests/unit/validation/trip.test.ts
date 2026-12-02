import { describe, expect, it } from "vitest";

import { fieldErrors } from "@/lib/validation/trip";

describe("fieldErrors", () => {
  it("maps known fields, dotted child paths, and unknown fields to root", () => {
    expect(
      fieldErrors(
        [
          { field: "title", message: "Title required" },
          { field: "interests.0", message: "Bad interest" },
          { field: "unexpected_field", message: "General error" },
        ],
        ["title", "interests"] as const,
      ),
    ).toEqual([
      { field: "title", message: "Title required" },
      { field: "interests", message: "Bad interest" },
      { field: "root", message: "General error" },
    ]);
  });
});

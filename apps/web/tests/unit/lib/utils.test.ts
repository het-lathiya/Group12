import { describe, expect, it } from "vitest";

import { cn } from "@/lib/utils";

describe("cn re-export", () => {
  it("merges class names via lib/utils", () => {
    expect(cn("a", false && "b", "c")).toBe("a c");
  });
});

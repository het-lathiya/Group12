import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Providers } from "@/components/shell/Providers";

describe("Providers", () => {
  it("renders children inside QueryClientProvider and Toaster", () => {
    render(
      <Providers>
        <span>Hello world</span>
      </Providers>,
    );
    expect(screen.getByText("Hello world")).toBeInTheDocument();
  });
});

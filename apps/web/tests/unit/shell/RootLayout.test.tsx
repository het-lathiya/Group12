import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({
  Inter: () => ({ variable: "--font-inter" }),
}));

vi.mock("@/components/shell/Providers", () => ({
  Providers: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="providers">{children}</div>
  ),
}));

import RootLayout, { metadata } from "@/app/layout";

describe("RootLayout", () => {
  it("exports metadata and wraps children in Providers inside html/body", () => {
    expect(metadata.title).toBe("AI Travel Planner");
    const element = RootLayout({
      children: <span>App child</span>,
      params: Promise.resolve({}),
    });
    expect(element.type).toBe("html");
    expect(element.props.lang).toBe("en");
    expect(element.props.className).toContain("--font-inter");
    const body = element.props.children;
    expect(body.type).toBe("body");
    render(body.props.children);
    expect(screen.getByTestId("providers")).toHaveTextContent("App child");
  });
});

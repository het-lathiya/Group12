import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/components/shell/AuthGuard", () => ({
  AuthGuard: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="guard">{children}</div>
  ),
}));

vi.mock("@/components/shell/AppShell", () => ({
  AppShell: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="shell">{children}</div>
  ),
}));

import SignedInLayout from "@/app/(app)/layout";

describe("SignedInLayout", () => {
  it("wraps children in AuthGuard and AppShell inside Suspense", () => {
    render(
      <SignedInLayout>
        <p>Inner page</p>
      </SignedInLayout>,
    );
    expect(screen.getByTestId("guard")).toBeInTheDocument();
    expect(screen.getByTestId("shell")).toHaveTextContent("Inner page");
  });
});

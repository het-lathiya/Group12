import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useParams: () => ({ tripId: "trip-edit-1" }),
}));

vi.mock("@/components/trips/TripWizard", () => ({
  TripWizard: ({
    draftId,
    editId,
  }: {
    draftId?: string;
    editId?: string;
  }) => (
    <div
      data-testid="wizard"
      data-draft={draftId ?? ""}
      data-edit={editId ?? ""}
    />
  ),
}));

import EditTripPage from "@/app/(app)/trips/[tripId]/edit/page";
import NewTripPage, { metadata } from "@/app/(app)/trips/new/page";

describe("NewTripPage and EditTripPage", () => {
  it("NewTripPage passes string draftId and ignores non-string draft", async () => {
    expect(metadata.title).toContain("Plan a new trip");
    const first = render(
      await NewTripPage({ searchParams: Promise.resolve({ draft: "d-1" }) }),
    );
    expect(screen.getByTestId("wizard")).toHaveAttribute("data-draft", "d-1");
    first.unmount();

    render(
      await NewTripPage({
        searchParams: Promise.resolve({ draft: ["d-1", "d-2"] }),
      }),
    );
    expect(screen.getByTestId("wizard")).toHaveAttribute("data-draft", "");
  });

  it("EditTripPage passes editId from route params", () => {
    render(<EditTripPage />);
    expect(screen.getByTestId("wizard")).toHaveAttribute(
      "data-edit",
      "trip-edit-1",
    );
  });
});

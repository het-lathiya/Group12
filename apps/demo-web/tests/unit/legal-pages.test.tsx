import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import Privacy from "@/app/privacy/page";
import Support from "@/app/support/page";
import Terms from "@/app/terms/page";

const CONTACT = "https://github.com/het-lathiya/Group12/issues";

it.each([
  ["Privacy", Privacy],
  ["Terms", Terms],
  ["Support", Support],
] as const)("renders the %s page without sign-in, with its heading, the contact link and the footer", (title, Page) => {
  const { container } = render(<Page />);
  expect(screen.getByRole("heading", { level: 1, name: title })).toBeVisible();
  for (const link of screen.getAllByRole("link", { name: "github.com/het-lathiya/Group12/issues" })) expect(link).toHaveAttribute("href", CONTACT);
  expect(screen.getByText(/course project of Group 12 for IT314 \(Software Engineering\), Autumn 2026-27/)).toBeVisible();
  // next/link drops the trailing slash without the app's trailingSlash config (the build keeps it).
  expect(within(screen.getByRole("navigation", { name: "Information" })).getByRole("link", { name: "Terms" }).getAttribute("href")).toBe("/terms");
  // Facts only: no company name, address or booking/payment offer.
  expect(container).not.toHaveTextContent(/Pvt|Ltd|Inc\.|LLC|we accept payment|book now/i);
});

it("lists what is stored, the outside services and what TripBook does not do", () => {
  render(<Privacy />);
  for (const text of [/Supabase Auth/, /Google/, /project database/, /Gemini/, /Groq/, /Nominatim/, /Overpass/, /Wikivoyage, Wikipedia and Wikimedia Commons/, /OpenRouteService/, /No payments, no bookings and no live prices/, /do not sell your data/, /may be taken offline/]) {
    expect(screen.getAllByText(text).length).toBeGreaterThan(0);
  }
  expect(screen.getByRole("heading", { name: "Deleting your account" })).toBeVisible();
});

import { expect, expectNoSeriousA11y, generateWithAi, signIn, test } from "./fixtures";

// Any-city in demo-web (IMD-225, Amendment A2 §9): needs the API and the demo-web build with
// `!any_city_mode` and LIVE_DATA_PROVIDER=FAKE (fake cities "Liveton (SAMPLE)" and "Tinyham (SAMPLE)").
const LIVE_ON = [process.env.FEATURES_DISABLED, process.env.NEXT_PUBLIC_FEATURES_DISABLED].every((raw) =>
  (raw ?? "").split(",").some((t) => t.trim() === "!any_city_mode"),
);

test.describe("@live any-city mode", () => {
  test.skip(!LIVE_ON, "needs the API and demo-web build with any_city_mode ON");

  test("search → import → completed → selected, then live labels and attribution on the itinerary", async ({ page, user }) => {
    test.setTimeout(180_000);
    await signIn(page, user, "/trips/new/");
    await page.getByLabel("Where do you want to go?").fill("Liveton");
    const results = page.getByRole("list", { name: "Destination suggestions" });
    await expect(page.getByText("Search by Nominatim · © OpenStreetMap contributors")).toBeVisible();
    await results.getByRole("button", { name: /^Liveton \(SAMPLE\)/ }).click();
    await expect(page.getByText(/^(Building your city: finding places…|Ready: \d+ places from OpenStreetMap)$/)).toBeVisible();
    await expect(page.getByText(/^Ready: \d+ places from OpenStreetMap$/)).toBeVisible({ timeout: 60_000 });
    await expect(page.getByText("Live data from OpenStreetMap and Wikivoyage, not checked by our team; hours and prices may be unknown.")).toBeVisible();
    await expectNoSeriousA11y(page);

    // The completed city is the trip's destination.
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("Liveton (SAMPLE)", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Create & generate" }).click();
    await expect(page).toHaveURL(/\/generate\//, { timeout: 20_000 });
    await generateWithAi(page);
    await expect(page).toHaveURL(/\/itinerary\/$/, { timeout: 90_000 });

    // The badge reads "Source: OpenStreetMap" to screen readers ("Source:" is visually hidden; the
    // icon ligature text before it is aria-hidden but still in textContent).
    await expect(page.getByText(/Source: OpenStreetMap$/).first()).toBeVisible();
    await expect(page.getByText("Price unknown").first()).toBeVisible();
    await expect(page.getByText("More places from OpenStreetMap")).toBeVisible();
    await expect(page.getByText("Curated places not in your plan")).toHaveCount(0);
    await expect(page.getByText("Free / unknown")).toHaveCount(0);
    const footer = page.locator("footer").filter({ has: page.getByRole("heading", { name: "Data sources" }) });
    await expect(footer).toContainText("Place data © OpenStreetMap contributors");
    await expect(footer).toContainText("Wikivoyage");
    await expectNoSeriousA11y(page);
  });

  test("a city with too few places suggests a nearby city", async ({ page, user }) => {
    await signIn(page, user, "/trips/new/");
    await page.getByLabel("Where do you want to go?").fill("Tinyham");
    await page.getByRole("list", { name: "Destination suggestions" }).getByRole("button", { name: /^Tinyham \(SAMPLE\)/ }).click();
    await expect(page.getByText("We could not find enough places for Tinyham (SAMPLE) yet. Try Bigtown (SAMPLE), a larger city nearby.")).toBeVisible({ timeout: 60_000 });
    await expect(page.getByRole("button", { name: "Search Bigtown (SAMPLE)" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  });
});

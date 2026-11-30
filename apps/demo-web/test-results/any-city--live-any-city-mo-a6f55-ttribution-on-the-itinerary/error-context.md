# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: any-city.spec.ts >> @live any-city mode >> search → import → completed → selected, then live labels and attribution on the itinerary
- Location: e2e/any-city.spec.ts:12:3

# Error details

```
Error: expect(locator).toBeVisible() failed

Locator: getByText(/^Ready: \d+ places from OpenStreetMap$/)
Expected: visible
Timeout: 60000ms
Error: element(s) not found

Call log:
  - Expect "toBeVisible" getByText(/^Ready: \d+ places from OpenStreetMap$/) with timeout 60000ms
  - waiting for getByText(/^Ready: \d+ places from OpenStreetMap$/)

```

```yaml
- banner:
  - link "TripBook":
    - /url: /
  - navigation:
    - link "My Trips":
      - /url: /dashboard/
    - link "New Trip":
      - /url: /trips/new/
    - link "Profile":
      - /url: /profile/
  - text: Live • staging API
  - button "Account menu E2": E2
- main:
  - paragraph: New trip
  - heading "Let's plan something great" [level=1]
  - button "Where" [disabled]
  - button "When & who" [disabled]
  - button "Your vibe" [disabled]
  - button "Review" [disabled]
  - heading "Where do you want to go?" [level=2]
  - textbox "Search curated destinations":
    - /placeholder: Search destinations
  - button "Ahmedabad Gujarat"
  - button "Sampleton (sample) Sample region (synthetic) • sample"
  - text: Any city (live data)
  - searchbox "Any city (live data)": Liveton
  - paragraph: "Live data comes from OpenStreetMap and Wikivoyage. It is not checked by our team: opening hours and prices are unknown."
  - list "City search results":
    - listitem:
      - button "Liveton (SAMPLE), Sample State, India · city Live data" [pressed]
  - paragraph: Search by Nominatim · © OpenStreetMap contributors
  - status: We could not reach the map data service. Try again in a few minutes.
  - button "Try again"
  - text: Anything the AI should know? (optional)
  - textbox "Anything the AI should know? (optional)":
    - /placeholder: e.g. We love old forts and street food, no early mornings
  - button "Back" [disabled]
  - button "Continue" [disabled]
- contentinfo:
  - paragraph: TripBook © 2026 Group 12. Travel planned with AI.
  - button "Privacy"
  - button "Terms"
  - button "Support"
- alert
```

# Test source

```ts
  1  | import { expect, expectNoSeriousA11y, generateWithAi, signIn, test } from "./fixtures";
  2  | 
  3  | // Any-city in demo-web (IMD-225, Amendment A2 §9): needs the API and the demo-web build with
  4  | // `!any_city_mode` and LIVE_DATA_PROVIDER=FAKE (fake cities "Liveton (SAMPLE)" and "Tinyham (SAMPLE)").
  5  | const LIVE_ON = [process.env.FEATURES_DISABLED, process.env.NEXT_PUBLIC_FEATURES_DISABLED].every((raw) =>
  6  |   (raw ?? "").split(",").some((t) => t.trim() === "!any_city_mode"),
  7  | );
  8  | 
  9  | test.describe("@live any-city mode", () => {
  10 |   test.skip(!LIVE_ON, "needs the API and demo-web build with any_city_mode ON");
  11 | 
  12 |   test("search → import → completed → selected, then live labels and attribution on the itinerary", async ({ page, user }) => {
  13 |     test.setTimeout(180_000);
  14 |     await signIn(page, user, "/trips/new/");
  15 |     await page.getByLabel("Any city (live data)").fill("Liveton");
  16 |     const results = page.getByRole("list", { name: "City search results" });
  17 |     await expect(page.getByText("Search by Nominatim · © OpenStreetMap contributors")).toBeVisible();
  18 |     await results.getByRole("button", { name: /^Liveton \(SAMPLE\)/ }).click();
  19 |     await expect(page.getByText(/^(Building your city: finding places…|Ready: \d+ places from OpenStreetMap)$/)).toBeVisible();
> 20 |     await expect(page.getByText(/^Ready: \d+ places from OpenStreetMap$/)).toBeVisible({ timeout: 60_000 });
     |                                                                            ^ Error: expect(locator).toBeVisible() failed
  21 |     await expectNoSeriousA11y(page);
  22 | 
  23 |     // The completed city is the trip's destination.
  24 |     await page.getByRole("button", { name: "Continue" }).click();
  25 |     await page.getByRole("button", { name: "Continue" }).click();
  26 |     await page.getByRole("button", { name: "Continue" }).click();
  27 |     await expect(page.getByText("Liveton (SAMPLE)", { exact: true })).toBeVisible();
  28 |     await page.getByRole("button", { name: "Create & generate" }).click();
  29 |     await expect(page).toHaveURL(/\/generate\//, { timeout: 20_000 });
  30 |     await generateWithAi(page);
  31 |     await expect(page).toHaveURL(/\/itinerary\/$/, { timeout: 90_000 });
  32 | 
  33 |     await expect(page.getByText("OpenStreetMap", { exact: true }).first()).toBeVisible();
  34 |     await expect(page.getByText("Price unknown").first()).toBeVisible();
  35 |     const footer = page.locator("footer").filter({ has: page.getByRole("heading", { name: "Data sources" }) });
  36 |     await expect(footer).toContainText("Place data © OpenStreetMap contributors");
  37 |     await expect(footer).toContainText("Wikivoyage");
  38 |     await expectNoSeriousA11y(page);
  39 |   });
  40 | 
  41 |   test("a city with too few places suggests a nearby city", async ({ page, user }) => {
  42 |     await signIn(page, user, "/trips/new/");
  43 |     await page.getByLabel("Any city (live data)").fill("Tinyham");
  44 |     await page.getByRole("list", { name: "City search results" }).getByRole("button", { name: /^Tinyham \(SAMPLE\)/ }).click();
  45 |     await expect(page.getByText("We could not find enough places for Tinyham (SAMPLE) yet. Try Bigtown (SAMPLE), a larger city nearby.")).toBeVisible({ timeout: 60_000 });
  46 |     await expect(page.getByRole("button", { name: "Search Bigtown (SAMPLE)" })).toBeVisible();
  47 |     await expect(page.getByRole("button", { name: "Continue" })).toBeDisabled();
  48 |   });
  49 | });
  50 | 
```
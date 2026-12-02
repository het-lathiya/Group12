import { expect, expectNoSeriousA11y, generateWithAi, signIn, test } from "./fixtures";

// demo-web smoke (IMD-225): needs the local Supabase stack, `make seed` (Sampleton) and the API
// with AI_PROVIDER=MOCK behind demo-web's /api proxy (the E2E workflow's demo-web job).

test("GET /health/ready is proxied to the API and is ready", async ({ request }) => {
  const res = await request.get("/health/ready");
  expect(res.status()).toBe(200);
  expect(await res.json()).toMatchObject({ status: "ready" });
});

test("landing and sign-up pages have no serious or critical axe violations", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: /TripBook/ }).first()).toBeVisible();
  await expectNoSeriousA11y(page);
  await page.goto("/sign-up/");
  await expect(page.getByRole("paragraph").filter({ hasText: "Already have an account?" }).getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
  await expectNoSeriousA11y(page);
});

test("sign in → dashboard → new trip with a curated city → generate → itinerary", async ({ page, user }) => {
  test.setTimeout(150_000);
  await signIn(page, user);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectNoSeriousA11y(page);

  await page.getByRole("link", { name: "New trip", exact: true }).click();
  await expect(page).toHaveURL(/\/trips\/new\/$/);
  await page.getByRole("button", { name: /Sampleton \(sample\)/ }).click();
  await expectNoSeriousA11y(page);
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Looks good?" })).toBeVisible();
  await page.getByRole("button", { name: "Create & generate" }).click();

  await expect(page).toHaveURL(/\/trips\/[0-9a-f-]+\/generate\//, { timeout: 20_000 });
  await generateWithAi(page);

  await expect(page).toHaveURL(/\/trips\/[0-9a-f-]+\/itinerary\/$/, { timeout: 90_000 });
  await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
  await expect(page.getByText(/^Day 1$/).first()).toBeVisible();
  await expect(page.getByText("Curated places not in your plan")).toBeVisible();
  await expectNoSeriousA11y(page);
});

test("landing Jaipur card → sign in → new trip searches Jaipur", async ({ page, user }) => {
  const liveOn = (process.env.NEXT_PUBLIC_FEATURES_DISABLED ?? "").split(",").some((t) => t.trim() === "!any_city_mode");
  await page.goto("/");
  await page.locator("#places").getByRole("button", { name: /Jaipur/ }).click();
  // Signed out: sign in, then back to the same planner URL.
  await expect(page).toHaveURL(/\/sign-in\/\?next=/, { timeout: 20_000 });
  await page.getByPlaceholder("you@example.com").fill(user.email);
  await page.getByPlaceholder("At least 8 characters").fill(user.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/trips\/new\/\?city=Jaipur$/, { timeout: 20_000 });
  if (liveOn) {
    await expect(page.getByLabel("Any city (live data)")).toHaveValue("Jaipur");
    await expect(page.getByText(/^(Searching cities…|No city, town or village matches “Jaipur”\.)$|Jaipur, /).first()).toBeVisible();
  } else {
    await expect(page.getByText(/“Jaipur” is not one of our curated destinations/)).toBeVisible();
  }
  await expectNoSeriousA11y(page);
});

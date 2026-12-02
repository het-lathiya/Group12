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

  // IMD-230: a MOCK place with a Commons photo. The places response and the image host are
  // intercepted, so nothing leaves the runner.
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
  await page.route("https://upload.wikimedia.org/**", (route) => route.fulfill({ contentType: "image/png", body: png }));
  let photographed = "";
  await page.route(/\/api\/v1\/places\?/, async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { items: { name: string; image?: unknown }[] };
    if (body.items[0]) {
      photographed = body.items[0].name;
      body.items[0].image = {
        url: "https://upload.wikimedia.org/wikipedia/commons/thumb/0/00/Mock.png/640px-Mock.png",
        credit: "Sample Photographer (MOCK)",
        license: "CC BY-SA 4.0",
        license_url: "https://creativecommons.org/licenses/by-sa/4.0",
        source_url: "https://commons.wikimedia.org/wiki/File:Mock.png",
      };
    }
    await route.fulfill({ response, json: body });
  });
  await page.goto(page.url().replace(/itinerary\/$/, "explore/"));
  await expect.poll(() => photographed, { timeout: 20_000 }).not.toBe("");
  const photo = page.locator("article").getByRole("img", { name: photographed }).first();
  await expect(photo).toBeVisible({ timeout: 20_000 });
  const credit = page.locator("article p").filter({ hasText: "Photo: Sample Photographer (MOCK), CC BY-SA 4.0" }).first();
  await expect(credit).toHaveCSS("opacity", "0");
  await photo.hover();
  await expect(credit).toHaveCSS("opacity", "1");
  await expect(credit.getByRole("link", { name: /Wikimedia Commons/ })).toHaveAttribute("href", "https://commons.wikimedia.org/wiki/File:Mock.png");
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

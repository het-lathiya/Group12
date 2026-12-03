import { expect, expectNoSeriousA11y, generateWithAi, signIn, test } from "./fixtures";

// demo-web smoke (IMD-225): needs the local Supabase stack, `make seed` (Sampleton) and the API
// with AI_PROVIDER=MOCK behind demo-web's /api proxy (the E2E workflow's demo-web job).

test("GET /health/ready is proxied to the API and is ready", async ({ request }) => {
  const res = await request.get("/health/ready");
  expect(res.status()).toBe(200);
  expect(await res.json()).toMatchObject({ status: "ready" });
});

test("the tab icon is the TripBook logo, not the template favicon (RUN-145)", async ({ request }) => {
  const html = await (await request.get("/")).text();
  const icon = /<link rel="icon" href="([^"]+)"[^>]*type="image\/svg\+xml"/.exec(html);
  expect(icon?.[1]).toMatch(/^\/icon\.svg(\?|$)/);
  expect(html).not.toMatch(/favicon/i);
  expect(html).toMatch(/<link rel="apple-touch-icon" href="\/apple-icon\.png[^"]*" sizes="180x180"/);
  const res = await request.get(icon![1]);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/svg+xml");
  expect((await request.get("/favicon.ico")).status()).toBe(404);
});

test("landing and sign-up pages have no serious or critical axe violations", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: /TripBook/ }).first()).toBeVisible();
  await expectNoSeriousA11y(page);
  await page.goto("/sign-up/");
  await expect(page.getByRole("paragraph").filter({ hasText: "Already have an account?" }).getByRole("link", { name: "Sign in", exact: true })).toBeVisible();
  await expectNoSeriousA11y(page);
});

test("sign-in and sign-up offer Google and no magic link (IMD-232)", async ({ page }) => {
  for (const path of ["/sign-in/", "/sign-up/"]) {
    await page.goto(path);
    const google = page.getByRole("button", { name: "Continue with Google", exact: true });
    await expect(google).toBeVisible();
    await expect(page.getByText(/magic link/i)).toHaveCount(0);
    await expectNoSeriousA11y(page);
  }
  // At 375 px the button keeps its text on one line inside the form.
  await page.setViewportSize({ width: 375, height: 800 });
  const box = await page.getByRole("button", { name: "Continue with Google", exact: true }).boundingBox();
  expect(box && box.width <= 375 && box.height < 60).toBe(true);
});

test("Privacy, Terms and Support are public pages linked from the footer and sign-in", async ({ page, request }) => {
  for (const [path, title] of [["/privacy/", "Privacy"], ["/terms/", "Terms"], ["/support/", "Support"]] as const) {
    expect((await request.get(path)).status()).toBe(200);
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();
    await expect(page.getByRole("link", { name: "github.com/het-lathiya/Group12/issues" }).first()).toHaveAttribute("href", "https://github.com/het-lathiya/Group12/issues");
    await expectNoSeriousA11y(page);
  }
  await page.goto("/");
  await page.getByRole("navigation", { name: "Information" }).getByRole("link", { name: "Terms" }).click();
  await expect(page).toHaveURL(/\/terms\/$/);
  await page.goto("/sign-in/");
  await page.getByText("By continuing you agree to the").getByRole("link", { name: "Privacy" }).click();
  await expect(page).toHaveURL(/\/privacy\/$/);
});

test("the landing preview map and its stop list select each other", async ({ page }) => {
  await page.goto("/");
  const preview = page.locator(".card").filter({ hasText: "Illustrative preview" });
  const rows = preview.getByRole("group", { name: "Example stops" }).getByRole("button");
  await rows.nth(1).click();
  await expect(rows.nth(1)).toHaveAttribute("aria-pressed", "true");
  await expect(rows.nth(1).getByText("Selected")).toBeVisible();
  // With WebGL the numbered markers are buttons; without it the map's fallback list is. Stops 1 to 3
  // share Amber Fort, so their markers overlap; stop 4 (Nahargarh) stands apart.
  await preview.getByRole("button", { name: /^4\. / }).first().click();
  await expect(rows.nth(3)).toHaveAttribute("aria-pressed", "true");
  await expect(rows.nth(1)).toHaveAttribute("aria-pressed", "false");
  await expectNoSeriousA11y(page);
});

test("sign in → dashboard → new trip with a curated city → generate → itinerary", async ({ page, user }) => {
  test.setTimeout(150_000);
  await signIn(page, user);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectNoSeriousA11y(page);

  await page.getByRole("link", { name: "New trip", exact: true }).click();
  await expect(page).toHaveURL(/\/trips\/new\/$/);
  // IMD-233: one Where field; the curated match is listed first.
  await page.getByLabel("Where do you want to go?").fill("Sampleton");
  await page.getByRole("list", { name: "Destination suggestions" }).getByRole("button", { name: /^Sampleton \(sample\)/ }).click();
  await expect(page.getByText(/Any city \(live data\)/i)).toHaveCount(0);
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

  // Focus brings the selected stop's card into view and highlights it.
  await page.getByRole("button", { name: /^Focus / }).click();
  await expect(page.locator("article[data-flash=true]")).toBeVisible();

  // At 1440 px the "More to see" strip never overlaps the sticky map column, however far it scrolls.
  await page.setViewportSize({ width: 1440, height: 900 });
  const strip = page.getByRole("region", { name: /^Recommended places in / });
  const column = page.getByRole("complementary", { name: "Map and plan checks" });
  await strip.scrollIntoViewIfNeeded();
  for (const dy of [0, 300, 600]) {
    await page.mouse.wheel(0, dy);
    const [a, b] = [await strip.boundingBox(), await column.boundingBox()];
    expect(a && b).toBeTruthy();
    const overlap = a!.x < b!.x + b!.width && b!.x < a!.x + a!.width && a!.y < b!.y + b!.height && b!.y < a!.y + a!.height;
    expect(overlap, `strip ${JSON.stringify(a)} column ${JSON.stringify(b)} after scrolling ${dy}px`).toBe(false);
  }
  await page.setViewportSize({ width: 1280, height: 900 });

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
    await expect(page.getByLabel("Where do you want to go?")).toHaveValue("Jaipur");
    await expect(page.getByText(/^(Searching cities…|No destination matches “Jaipur”\.)$|Jaipur, /).first()).toBeVisible();
  } else {
    await expect(page.getByText(/“Jaipur” is not one of our curated destinations/)).toBeVisible();
  }
  await expectNoSeriousA11y(page);
});

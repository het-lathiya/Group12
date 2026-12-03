import { randomUUID } from "node:crypto";

import AxeBuilder from "@axe-core/playwright";
import { expect, test as base, type Page } from "@playwright/test";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Confirmed test users from the local Supabase stack's admin API (SUPABASE_SERVICE_ROLE_KEY comes
// only from `supabase status -o env` in the e2e run); each is deleted when its test ends.
function admin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from `supabase status -o env`.");
  if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) throw new Error("The user fixture only runs against the local Supabase stack.");
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

export type TestUser = { id: string; email: string; password: string };

export const test = base.extend<{ user: TestUser }>({
  user: async ({}, provide) => {
    const client = admin();
    const email = `e2e-demo-${randomUUID()}@example.test`;
    const password = `Pw-${randomUUID()}`; // upper, lower, digit (UUID version "4") and symbol
    const { data, error } = await client.auth.admin.createUser({ email, password, email_confirm: true });
    if (error || !data.user) throw new Error(`Could not create the test user: ${error?.message}`);
    await provide({ id: data.user.id, email, password });
    await client.auth.admin.deleteUser(data.user.id);
  },
});
export { expect };

export async function signIn(page: Page, user: TestUser, next = "/dashboard/") {
  await page.goto(`/sign-in/?next=${encodeURIComponent(next)}`);
  await page.getByPlaceholder("you@example.com").fill(user.email);
  await page.getByPlaceholder("At least 8 characters").fill(user.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(new RegExp(next.replace(/\//g, "\\/") + "$"), { timeout: 20_000 });
}

/** The AI notice must be accepted once per new user before "Generate with AI" is enabled. */
export async function generateWithAi(page: Page) {
  const button = page.getByRole("button", { name: "Generate with AI" });
  await expect(button).toBeVisible({ timeout: 20_000 });
  if (await button.isDisabled()) await page.getByRole("checkbox").check();
  await button.click();
}

/** axe on the page as it is now: serious and critical violations fail the test. */
export async function expectNoSeriousA11y(page: Page) {
  // Let entry animations finish; looping decorations never do, so scan after 3 s regardless.
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== "running"), undefined, { timeout: 3000 }).catch(() => undefined);
  const { violations } = await new AxeBuilder({ page }).analyze();
  const bad = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  for (const v of bad) for (const n of v.nodes) console.log(`axe ${v.id} ${new URL(page.url()).pathname} ${n.target.join(" ")} :: ${n.failureSummary?.replace(/\s+/g, " ")} :: ${n.html.slice(0, 160)}`);
  expect(bad.map((v) => `${v.impact} ${v.id}: ${v.help} → ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`), `axe on ${new URL(page.url()).pathname}`).toEqual([]);
}

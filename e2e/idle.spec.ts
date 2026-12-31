import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, seed, test } from "./fixtures.ts";

const warning = (page: Page) => page.getByRole("alertdialog", { name: "Still there?" });

test.beforeEach(async ({ page }) => {
  // Answered here: a real sign-out would end the session the other tests share.
  await page.route("**/auth/v1/logout**", (route) => route.fulfill({ status: 204 }));
  await page.clock.install();
});

test("warns, and staying signed in restarts the clock", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await page.clock.fastForward("28:01");
  await expect(warning(page)).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((v) => v.id)).toEqual([]);

  await page.getByRole("button", { name: "Stay signed in" }).click();
  await expect(warning(page)).toBeHidden();
  await page.clock.fastForward("27:00");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(warning(page)).toBeHidden();
});

test("signs out at the limit, even with unsaved changes", async ({ page }) => {
  await page.goto(`/grades?section=${seed.section}&tab=attendance`);
  await page.getByLabel("School days in Jun").fill("20");
  await page.clock.fastForward("30:01");
  await expect(page).toHaveURL(/\/login\?/);
  await expect(page.getByRole("status")).toContainText("30 minutes");
  await expect(page.getByRole("table")).toHaveCount(0);
});

test("a session left overnight is signed out before any data loads", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  const reads: string[] = [];
  await page.goto("/login");
  await page.evaluate(() =>
    localStorage.setItem("last-activity", String(Date.now() - 12 * 3_600_000)),
  );
  page.on("request", (r) => {
    if (r.url().includes("/rest/v1/")) reads.push(r.url());
  });
  await page.goto("/students");
  await expect(page).toHaveURL(/\/login\?/);
  expect(reads).toEqual([]);
});

import { expect, test } from "@playwright/test";

/** Local seed login (supabase/seed.sql). It exists only on a developer machine or in CI. */
test("sign in", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Email").fill("staff@example.com");
  await page.getByLabel("Password", { exact: true }).fill("password123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await page.context().storageState({ path: "e2e/.auth/staff.json" });
});

import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, seed, test } from "./fixtures.ts";

const publicRoutes = ["/login", "/forgot-password"];
const staffRoutes = [
  "/",
  "/students",
  "/students/new",
  `/students/${seed.student}`,
  "/enrollments",
  "/sections",
  `/sections/${seed.section}`,
  "/documents",
  "/grades",
  `/grades?section=${seed.section}&tab=attendance`,
  `/grades?section=${seed.section}&tab=values`,
  `/report-cards?section=${seed.section}`,
  "/subjects",
  "/personnel",
  "/school-years",
  "/reports",
  "/reports/master-list",
  "/reports/orientation",
  "/settings",
  "/backup",
  "/reset-password",
];

async function audit(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator("h1").first()).toBeVisible();
  const light = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  // The theme changes colours only, so dark needs just the colour rule.
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("html")).toHaveClass(/dark/);
  const dark = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
  const list = (theme: string, { violations }: typeof light) =>
    violations.map((v) => `${theme} ${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`);
  expect([...list("light", light), ...list("dark", dark)]).toEqual([]);

  // WCAG 1.4.10: at 320 px (400% zoom) only tables may scroll sideways.
  await page.setViewportSize({ width: 320, height: 640 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(320);
}

test.use({ colorScheme: "light" });

for (const path of staffRoutes) {
  test(`axe ${path}`, ({ page }) => audit(page, path));
}

test("axe /no-access", async ({ page }) => {
  await page.route("**/rpc/is_staff*", (route) => route.fulfill({ json: false }));
  await audit(page, "/no-access");
});

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  for (const path of publicRoutes) {
    test(`axe ${path}`, ({ page }) => audit(page, path));
  }
});

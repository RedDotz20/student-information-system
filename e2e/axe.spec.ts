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
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  const found = violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`);
  expect(found).toEqual([]);
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(colorScheme, () => {
    test.use({ colorScheme });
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
  });
}

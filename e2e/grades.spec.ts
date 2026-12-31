import type { Page } from "@playwright/test";
import { expect, seed, test } from "./fixtures.ts";

const sheet = `/grades?section=${seed.section}&tab=attendance`;
const june = (page: Page) => page.getByLabel("School days in Jun");

test.beforeEach(async ({ page }) => {
  await page.goto(sheet);
  await june(page).fill("20");
});

test("changing the sheet asks before dropping unsaved cells", async ({ page }) => {
  await page.getByRole("button", { name: "Core values" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Leave without saving?" });
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(june(page)).toHaveValue("20");

  await page.getByRole("button", { name: "Core values" }).click();
  await dialog.getByRole("button", { name: "Leave" }).click();
  await expect(page).toHaveURL(/tab=values/);
});

test("following a link asks first", async ({ page }) => {
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Students" })
    .click();
  await expect(page.getByRole("alertdialog", { name: "Leave without saving?" })).toBeVisible();
});

test("reloading asks first", async ({ page }) => {
  const asked = page.waitForEvent("dialog");
  const reload = page.reload().catch(() => undefined);
  const dialog = await asked;
  expect(dialog.type()).toBe("beforeunload");
  await dialog.accept();
  await reload;
});

test("Enter moves down the column", async ({ page }) => {
  await june(page).press("Enter");
  await expect(page.getByLabel(/santos.*days present in Jun/i)).toBeFocused();
  await page.keyboard.press("Shift+Enter");
  await expect(june(page)).toBeFocused();
});

test("a refused save explains itself and focuses the cell", async ({ page }) => {
  await june(page).fill("99");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(june(page)).toBeFocused();
  await expect(june(page)).toHaveAccessibleDescription(/whole numbers/);
  await expect(page.getByRole("alert")).toContainText("whole numbers");
});

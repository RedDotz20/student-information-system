import { expect, seed, test } from "./fixtures.ts";

test("the first Tab reaches a skip link that moves focus to the page", async ({ page }) => {
  await page.goto("/students");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("main")).toBeFocused();
});

test("each page has its own title and takes focus on navigation", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Dashboard · Student Information System");
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Students" })
    .click();
  await expect(page).toHaveTitle("Students · Student Information System");
  await expect(page.getByRole("heading", { level: 1, name: "Students" })).toBeFocused();
});

test("record titles leave out the learner's name", async ({ page }) => {
  await page.goto(`/students/${seed.student}`);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Santos");
  await expect(page).toHaveTitle("Student record · Student Information System");
});

test("filtering a list keeps focus in the search box", async ({ page }) => {
  await page.goto("/students");
  const search = page.getByRole("combobox", { name: /search/i });
  await search.fill("Santos");
  await expect(page).toHaveURL(/Santos/);
  await expect(search).toBeFocused();
});

test("the phone menu hands focus to the new page", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Sections" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("heading", { level: 1, name: "Sections" })).toBeFocused();
});

test("accent colors are menu options reachable with the arrow keys", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Appearance" }).press("Enter");
  await page.keyboard.press("End");
  const teal = page.getByRole("menuitemradio", { name: "Teal" });
  await expect(teal).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(teal).toBeChecked();
  await expect(page.locator("html")).toHaveAttribute("data-accent", "teal");
});

test("printing from dark mode uses the light colors", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.locator("html")).toHaveClass(/dark/);
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const onScreen = await background();
  await page.emulateMedia({ colorScheme: "dark", media: "print" });
  expect(await background()).not.toBe(onScreen);
});

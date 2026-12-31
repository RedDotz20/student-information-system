import { expect, test } from "./fixtures.ts";

test("errors are linked to their fields, and the first invalid field takes focus", async ({
  page,
}) => {
  await page.goto("/students/new");
  await page.getByRole("button", { name: /add|save|create/i }).click();
  const surname = page.getByLabel("Surname");
  await expect(surname).toBeFocused();
  await expect(surname).toHaveAttribute("aria-invalid", "true");
  await expect(surname).toHaveAttribute("aria-required", "true");
  await expect(surname).toHaveAccessibleDescription("Surname is required");
});

test("an invalid select takes focus and names its error", async ({ page }) => {
  await page.goto("/students/new");
  await page.getByLabel("Surname").fill("Example");
  await page.getByLabel("First name").fill("Learner");
  await page.getByLabel("Date of birth").fill("2015-01-01");
  await page.getByRole("button", { name: /add|save|create/i }).click();
  const sex = page.getByRole("combobox", { name: "Sex" });
  await expect(sex).toBeFocused();
  await expect(sex).toHaveAccessibleDescription("Select male or female");
});

test.describe("signed out", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("a failed sign-in stays on the page as an alert", async ({ page }) => {
    await page.route("**/auth/v1/token**", (route) =>
      route.fulfill({
        status: 400,
        json: { code: "invalid_credentials", message: "Invalid login credentials" },
      }),
    );
    await page.goto("/login");
    await page.getByLabel("Email").fill("someone@example.com");
    const password = page.getByLabel("Password", { exact: true });
    await password.fill("wrong-password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(password).toHaveAttribute("type", "text");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toHaveText("Invalid login credentials");
  });
});

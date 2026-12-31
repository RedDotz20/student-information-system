import { test as base, expect } from "@playwright/test";

/** Synthetic ids from supabase/seed.sql. */
export const seed = {
  student: "00000000-0000-4000-8000-000000000001",
  section: "00000000-0000-4000-b000-000000000003",
};

/** Every test is read-only: writes to the tables are refused before they leave the browser. */
export const test = base.extend<{ readOnly: undefined }>({
  readOnly: [
    async ({ page }, use) => {
      await page.route("**/rest/v1/**", (route) => {
        const request = route.request();
        const isRead = ["GET", "HEAD", "OPTIONS"].includes(request.method());
        const isRpcCheck = /\/rpc\/is_(staff|admin)/.test(request.url());
        return isRead || isRpcCheck ? route.fallback() : route.abort();
      });
      await use(undefined);
    },
    { auto: true },
  ],
});

export { expect };

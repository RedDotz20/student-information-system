import { defineConfig, devices } from "@playwright/test";
import { loadEnv } from "vite";

const port = 5199;
const env = loadEnv("production", import.meta.dirname, "VITE_");
const host = URL.canParse(env.VITE_SUPABASE_URL ?? "")
  ? new URL(env.VITE_SUPABASE_URL).hostname
  : "";

// These tests sign in with the public seed password: never point them at a hosted project.
if (!["127.0.0.1", "localhost"].includes(host)) {
  throw new Error("End-to-end tests run only against local Supabase. Check VITE_SUPABASE_URL.");
}

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  forbidOnly: !!process.env.CI,
  reporter: "list",
  use: { baseURL: `http://localhost:${port}`, ...devices["Desktop Chrome"] },
  projects: [
    { name: "setup", testMatch: "auth.setup.ts" },
    {
      name: "chromium",
      testMatch: "*.spec.ts",
      dependencies: ["setup"],
      use: { storageState: "e2e/.auth/staff.json" },
    },
  ],
  webServer: {
    command: `pnpm exec vite build --outDir node_modules/.e2e-dist --emptyOutDir && pnpm exec vite preview --outDir node_modules/.e2e-dist --port ${port} --strictPort`,
    url: `http://localhost:${port}`,
    reuseExistingServer: false,
  },
});

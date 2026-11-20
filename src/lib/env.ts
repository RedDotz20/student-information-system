import { z } from "zod";

/**
 * Runtime-validated environment. Works for both local (`supabase start`) and
 * hosted Supabase — only the values in `.env.local` change.
 */
const envSchema = z.object({
  VITE_SUPABASE_URL: z.url("VITE_SUPABASE_URL must be a valid URL"),
  VITE_SUPABASE_PUBLISHABLE_KEY: z.string().min(1, "VITE_SUPABASE_PUBLISHABLE_KEY is required"),
});

const parsed = envSchema.safeParse(import.meta.env);

if (!parsed.success) {
  throw new Error(
    `Invalid environment variables:\n${z.prettifyError(parsed.error)}\n\n` +
      "Copy .env.example to .env.local and fill in the values (see README).",
  );
}

export const env = parsed.data;

import { createClient, type PostgrestError } from "@supabase/supabase-js";
import type { Database } from "@/types/database.types";
import { env } from "./env";

export const supabase = createClient<Database>(
  env.VITE_SUPABASE_URL,
  env.VITE_SUPABASE_PUBLISHABLE_KEY,
);

const friendlyMessages: Record<string, string> = {
  "23505": "A record with the same unique value already exists.",
  "23503": "This record is referenced by, or references, a missing record.",
  "23514": "One of the values is out of the allowed range.",
  "42501": "You don't have permission to do that.",
  // `.single()` matched no row: Row Level Security hid it, or it was deleted.
  PGRST116: "This record no longer exists, or you don't have permission to change it.",
};

/** Turn a Supabase/PostgREST error into a thrown Error with a readable message. */
export function toError(error: PostgrestError): Error {
  return new Error(friendlyMessages[error.code] ?? error.message, { cause: error });
}

type SupabaseResult = { data: unknown; error: PostgrestError | null };

/** Unwrap a Supabase response, throwing on error. Data is non-null on success. */
export function unwrap<R extends SupabaseResult>(result: R): NonNullable<R["data"]> {
  if (result.error) throw toError(result.error);
  return result.data as NonNullable<R["data"]>;
}

/** Like `unwrap`, for `.maybeSingle()` queries where "no row" is a valid result. */
export function unwrapMaybe<R extends SupabaseResult>(result: R): R["data"] {
  if (result.error) throw toError(result.error);
  return result.data;
}

/** Strip characters that have meaning in PostgREST `or()` filter strings. */
export function sanitizeSearch(term: string): string {
  return term.replace(/[,()*%\\]/g, " ").trim();
}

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
  return term.replace(/[,()*%"\\]/g, " ").trim();
}

/**
 * One PostgREST `or()` filter per word of `term`: every word must match at least one column,
 * so "dela cruz juan" finds "DELA CRUZ, Juan". Capped at 5 words to bound the query.
 */
export function searchFilters(term: string, columns: readonly string[]): string[] {
  return sanitizeSearch(term)
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 5)
    .map((word) => columns.map((col) => `${col}.ilike.%${word}%`).join(","));
}

/** A page of rows plus the total number of rows that match the filters. */
export type Page<T> = { rows: T[]; total: number };

type CountedResult<T> = { data: T[] | null; error: PostgrestError | null; count: number | null };

/** Unwrap a `{ count: "exact" }` + `.range()` response. A page past the end comes back empty. */
export function unwrapPage<T>(result: CountedResult<T>): Page<T> {
  // PGRST103: the requested range starts after the last row (e.g. a stale page in the URL).
  if (result.error?.code === "PGRST103") return { rows: [], total: 0 };
  if (result.error) throw toError(result.error);
  return { rows: result.data ?? [], total: result.count ?? 0 };
}

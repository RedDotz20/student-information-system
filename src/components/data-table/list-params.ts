import { z } from "zod";

export const pageSizes = [10, 25, 50, 100] as const;
export type PageSize = (typeof pageSizes)[number];
export const defaultPageSize: PageSize = 10;

/**
 * URL search params shared by every server-paginated list. Each list extends this with its
 * own filters. Invalid values fall back to defaults instead of erroring the route.
 */
export const listSearchSchema = z.object({
  q: z.string().trim().max(100).optional().catch(undefined),
  page: z.number().int().min(1).optional().catch(undefined),
  size: z.literal(pageSizes).optional().catch(undefined),
  sort: z
    .string()
    .regex(/^-?[a-z_]+$/)
    .optional()
    .catch(undefined),
});

export type Sort<K extends string = string> = { key: K; desc: boolean };

/** Read `"name"` / `"-name"` into a sort, accepting only whitelisted keys. */
export function parseSort<K extends string>(
  value: string | undefined,
  keys: readonly K[],
  fallback: Sort<K>,
): Sort<K> {
  if (!value) return fallback;
  const desc = value.startsWith("-");
  const key = desc ? value.slice(1) : value;
  return (keys as readonly string[]).includes(key) ? { key: key as K, desc } : fallback;
}

/** Clicking a header: a new column sorts ascending; the current column flips direction. */
export function nextSort(current: Sort, key: string): string {
  return current.key === key && !current.desc ? `-${key}` : key;
}

/** Inclusive row range for PostgREST `.range(from, to)`. */
export function pageRange(page: number, size: number) {
  const from = (page - 1) * size;
  return { from, to: from + size - 1 };
}

export const pageCount = (total: number, size: number) => Math.max(1, Math.ceil(total / size));

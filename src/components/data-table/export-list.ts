import { type ExportColumn, exportXlsx } from "@/features/reports/export";
import { formatNumber } from "@/lib/format";
import type { Page } from "@/lib/supabase";
import type { Column } from "./data-table";

/** PostgREST returns at most 1000 rows per request by default. */
const BATCH = 1000;
/** Refuse exports past this size rather than hang the browser. */
const MAX_ROWS = 20_000;

/** Fetch every row matching the current filters, one server page at a time. */
export async function fetchAllPages<T>(
  fetchPage: (page: number, size: number) => Promise<Page<T>>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let page = 1; ; page++) {
    const { rows: batch, total } = await fetchPage(page, BATCH);
    if (total > MAX_ROWS) {
      throw new Error(
        `${formatNumber(total)} rows match. Narrow the filters to ${formatNumber(MAX_ROWS)} or fewer to export.`,
      );
    }
    rows.push(...batch);
    if (batch.length < BATCH || rows.length >= total) return rows;
  }
}

/** The table's columns that have a plain export value, in table order. */
export function exportColumns<T>(columns: readonly Column<T>[]): ExportColumn<T>[] {
  return columns.flatMap((c) =>
    c.exportValue ? [{ header: c.header, value: c.exportValue }] : [],
  );
}

/** Export everything that matches the current search and filters, not just the visible page. */
export async function exportList<T>(
  fileName: string,
  sheet: string,
  columns: readonly Column<T>[],
  fetchPage: (page: number, size: number) => Promise<Page<T>>,
) {
  const rows = await fetchAllPages(fetchPage);
  await exportXlsx(fileName, sheet, rows, exportColumns(columns));
}

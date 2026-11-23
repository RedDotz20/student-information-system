export type ExportValue = string | number | Date | null;

export type ExportColumn<T> = {
  header: string;
  value: (row: T, index: number) => ExportValue;
  width?: number;
};

/** A database date ("2026-06-15") as an Excel date cell. */
export const excelDate = (value: string | null) => (value ? new Date(`${value}T00:00:00Z`) : null);

/** Column definitions in the shape write-excel-file expects. Pure, so it is unit-tested. */
export function toSheetColumns<T>(columns: readonly ExportColumn<T>[]) {
  return columns.map((c) => ({
    header: { value: c.header, fontWeight: "bold" as const },
    width: c.width,
    cell: (row: T, index: number) => {
      const value = c.value(row, index);
      if (value instanceof Date) return { value, format: "yyyy-mm-dd" };
      // A dash stands for "no value" on screen; the spreadsheet gets an empty cell instead.
      return { value: value === null || value === "—" ? undefined : value };
    },
  }));
}

/** Download rows as an .xlsx file. The writer is loaded only when someone exports. */
export async function exportXlsx<T>(
  fileName: string,
  sheet: string,
  rows: readonly T[],
  columns: readonly ExportColumn<T>[],
) {
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  // Excel sheet names are limited to 31 characters and cannot contain []:*?/\
  const sheetName = sheet.replace(/[[\]:*?/\\]/g, " ").slice(0, 31);
  await writeXlsxFile([...rows], { sheet: sheetName, columns: toSheetColumns(columns) }).toFile(
    fileName,
  );
}

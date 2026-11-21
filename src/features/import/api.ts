import { z } from "zod";
import { supabase, unwrap } from "@/lib/supabase";
import type { Json } from "@/types/database.types";
import { buildImportPlan, type toImportPayload } from "./parse/plan";
import type { Sheet } from "./parse/sheets";

/** Read every sheet of an .xlsx file in the browser. The parser loads only when needed. */
export async function readWorkbook(file: File, today: Date) {
  const { default: readExcelFile } = await import("read-excel-file/browser");
  const sheets: Sheet[] = await readExcelFile(file);
  return buildImportPlan(sheets, today);
}

const importResultSchema = z.object({
  sections: z.number(),
  created: z.number(),
  updated: z.number(),
  staff: z.number(),
});

export type ImportResult = z.infer<typeof importResultSchema>;

export async function importSchoolYear(
  schoolYearId: string,
  payload: ReturnType<typeof toImportPayload>,
): Promise<ImportResult> {
  const result = unwrap(
    await supabase.rpc("import_school_year", {
      p_school_year_id: schoolYearId,
      p_payload: payload as unknown as Json,
    }),
  );
  return importResultSchema.parse(result);
}

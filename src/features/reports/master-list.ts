import { queryOptions } from "@tanstack/react-query";
import { enrollmentStatuses, studentTypes } from "@/features/enrollments/schema";
import { sexes } from "@/features/students/schema";
import { gradeLabel } from "@/lib/grade-levels";
import { supabase, unwrap } from "@/lib/supabase";
import { type ExportColumn, excelDate } from "./export";

async function listMasterList(schoolYearId: string) {
  return unwrap(
    await supabase
      .from("enrollments")
      .select(
        "id, grade, strand, registration_number, student_type, status, remarks, student:students(id, last_name, first_name, middle_name, sex, lrn, date_of_birth, contact_number, address, father_name, father_occupation, mother_name, mother_occupation, previous_school), section:sections!section_id(name)",
      )
      .eq("school_year_id", schoolYearId),
  );
}

export type MasterListRow = Awaited<ReturnType<typeof listMasterList>>[number];

export const masterListQueryOptions = (schoolYearId: string) =>
  queryOptions({
    queryKey: ["reports", "master-list", schoolYearId],
    queryFn: () => listMasterList(schoolYearId),
  });

const collator = new Intl.Collator("en", { sensitivity: "base" });

/** By grade, then section, then surname and first name, like the workbook's MASTER LIST. */
export function sortMasterList(rows: readonly MasterListRow[]) {
  return rows.toSorted(
    (a, b) =>
      a.grade - b.grade ||
      collator.compare(a.section?.name ?? "", b.section?.name ?? "") ||
      collator.compare(a.student?.last_name ?? "", b.student?.last_name ?? "") ||
      collator.compare(a.student?.first_name ?? "", b.student?.first_name ?? ""),
  );
}

const label = (options: Record<string, string>, value: string | null | undefined) =>
  value ? (options[value] ?? value) : null;

type MasterListColumn = ExportColumn<MasterListRow> & { onScreen?: boolean };

/** One list drives both the screen (columns marked onScreen) and the .xlsx export. */
export const masterListColumns: MasterListColumn[] = [
  { header: "No.", value: (_, i) => i + 1, width: 5, onScreen: true },
  { header: "Surname", value: (r) => r.student?.last_name ?? null, width: 18, onScreen: true },
  { header: "First name", value: (r) => r.student?.first_name ?? null, width: 20, onScreen: true },
  { header: "Middle name", value: (r) => r.student?.middle_name ?? null, width: 16 },
  { header: "Level", value: (r) => gradeLabel(r.grade), width: 10, onScreen: true },
  { header: "Section", value: (r) => r.section?.name ?? null, width: 16, onScreen: true },
  { header: "Strand", value: (r) => r.strand?.toUpperCase() ?? null, width: 8 },
  { header: "Sex", value: (r) => label(sexes, r.student?.sex), width: 8, onScreen: true },
  { header: "LRN", value: (r) => r.student?.lrn ?? null, width: 15, onScreen: true },
  { header: "Reg #", value: (r) => r.registration_number, width: 10, onScreen: true },
  { header: "Date of birth", value: (r) => excelDate(r.student?.date_of_birth ?? null), width: 12 },
  { header: "Contact no.", value: (r) => r.student?.contact_number ?? null, width: 15 },
  { header: "Address", value: (r) => r.student?.address ?? null, width: 36 },
  { header: "Father", value: (r) => r.student?.father_name ?? null, width: 24 },
  { header: "Occupation", value: (r) => r.student?.father_occupation ?? null, width: 16 },
  { header: "Mother", value: (r) => r.student?.mother_name ?? null, width: 24 },
  { header: "Occupation", value: (r) => r.student?.mother_occupation ?? null, width: 16 },
  {
    header: "New/Old",
    value: (r) => label(studentTypes, r.student_type),
    width: 10,
    onScreen: true,
  },
  { header: "Previous school", value: (r) => r.student?.previous_school ?? null, width: 28 },
  {
    header: "Status",
    value: (r) => label(enrollmentStatuses, r.status),
    width: 16,
    onScreen: true,
  },
  { header: "Remarks", value: (r) => r.remarks, width: 24 },
];

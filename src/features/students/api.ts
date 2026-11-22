import { pageRange, type Sort } from "@/components/data-table/list-params";
import { searchFilters, supabase, unwrap, unwrapMaybe, unwrapPage } from "@/lib/supabase";
import type { Tables, TablesInsert } from "@/types/database.types";
import { type Sex, type StudentFormValues, sexes } from "./schema";

export type Student = Tables<"students">;

const nullableKeys = [
  "lrn",
  "middle_name",
  "contact_number",
  "address",
  "father_name",
  "father_occupation",
  "mother_name",
  "mother_occupation",
  "previous_school",
  "remarks",
] as const satisfies readonly (keyof StudentFormValues)[];

// Blank optional fields are stored as null (an empty LRN would also break its unique constraint).
function toRow(values: StudentFormValues): TablesInsert<"students"> {
  const row: TablesInsert<"students"> = { ...values };
  for (const key of nullableKeys) row[key] = values[key] || null;
  return row;
}

/** `sex` is undefined for records created before it was required; the form then asks for it. */
export function toFormValues(s: Student): Omit<StudentFormValues, "sex"> & { sex?: Sex } {
  return {
    lrn: s.lrn ?? "",
    last_name: s.last_name,
    first_name: s.first_name,
    middle_name: s.middle_name ?? "",
    sex: s.sex && s.sex in sexes ? (s.sex as Sex) : undefined,
    date_of_birth: s.date_of_birth,
    contact_number: s.contact_number ?? "",
    address: s.address ?? "",
    father_name: s.father_name ?? "",
    father_occupation: s.father_occupation ?? "",
    mother_name: s.mother_name ?? "",
    mother_occupation: s.mother_occupation ?? "",
    previous_school: s.previous_school ?? "",
    remarks: s.remarks ?? "",
  };
}

export const studentSortKeys = ["last_name", "first_name", "lrn", "sex", "date_of_birth"] as const;
export type StudentSortKey = (typeof studentSortKeys)[number];

export type StudentListParams = {
  q: string;
  /** Grade of the enrollment in the school year. */
  grade?: number;
  /** Enrollment status in the school year, or "none" for learners not enrolled in it. */
  status?: string;
  sex?: string;
  studentType?: string;
  sort: Sort<StudentSortKey>;
  page: number;
  size: number;
};

/** One page of students, filtered, searched and sorted by the database. */
export async function listStudentsPage(schoolYearId: string, params: StudentListParams) {
  const { from, to } = pageRange(params.page, params.size);
  let query = supabase
    .from("students")
    .select(
      "*, enrollments(id, grade, status, student_type, registration_number, section:sections!section_id(name)), student_documents(type, for_grade, copy, status)",
      { count: "exact" },
    )
    .eq("enrollments.school_year_id", schoolYearId);

  if (params.status === "none") {
    // No enrollment in this school year; grade and type filters can't apply.
    query = query.is("enrollments", null);
  } else {
    const filtersEnrollment =
      params.grade !== undefined || params.status !== undefined || params.studentType !== undefined;
    if (params.grade !== undefined) query = query.eq("enrollments.grade", params.grade);
    if (params.status) query = query.eq("enrollments.status", params.status);
    if (params.studentType) query = query.eq("enrollments.student_type", params.studentType);
    // Embedded filters only trim the embed; this drops students left with no matching enrollment.
    if (filtersEnrollment) query = query.not("enrollments", "is", null);
  }
  if (params.sex) query = query.eq("sex", params.sex);
  for (const filter of searchFilters(params.q, ["first_name", "middle_name", "last_name", "lrn"])) {
    query = query.or(filter);
  }

  const { key, desc } = params.sort;
  query = query.order(key, { ascending: !desc, nullsFirst: false });
  if (key !== "last_name") query = query.order("last_name");
  if (key !== "first_name") query = query.order("first_name");
  // Unique tiebreaker keeps rows from repeating or vanishing between pages.
  return unwrapPage(await query.order("id").range(from, to));
}

export type StudentListRow = Awaited<ReturnType<typeof listStudentsPage>>["rows"][number];

export async function deleteStudents(ids: string[]) {
  unwrap(await supabase.from("students").delete().in("id", ids));
}

export async function getStudent(id: string) {
  return unwrapMaybe(
    await supabase
      .from("students")
      .select(
        "*, enrollments(*, school_year:school_years(id, name, is_current), section:sections!section_id(id, name), sned_section:sections!sned_section_id(id, name))",
      )
      .eq("id", id)
      .maybeSingle(),
  );
}

export async function createStudent(values: StudentFormValues) {
  return unwrap(await supabase.from("students").insert(toRow(values)).select().single());
}

export async function updateStudent(id: string, values: StudentFormValues) {
  return unwrap(
    await supabase.from("students").update(toRow(values)).eq("id", id).select().single(),
  );
}

export async function deleteStudent(id: string) {
  unwrap(await supabase.from("students").delete().eq("id", id));
}

/** At most this many search suggestions are fetched. */
const SUGGESTIONS = 8;

/** Search-box suggestions: learners whose name or LRN matches every typed word. */
export async function suggestStudents(term: string) {
  let query = supabase.from("students").select("last_name, first_name, middle_name, lrn");
  for (const filter of searchFilters(term, ["first_name", "middle_name", "last_name", "lrn"])) {
    query = query.or(filter);
  }
  const rows = unwrap(await query.order("last_name").order("first_name").limit(SUGGESTIONS));
  return rows.map((s) => ({
    value: `${s.last_name} ${s.first_name}`,
    label: `${s.last_name.toUpperCase()}, ${s.first_name}`,
    hint: s.lrn ? `LRN ${s.lrn}` : undefined,
  }));
}

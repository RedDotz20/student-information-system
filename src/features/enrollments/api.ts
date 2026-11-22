import { pageRange, type Sort } from "@/components/data-table/list-params";
import { gradeLabel } from "@/lib/grade-levels";
import { searchFilters, supabase, unwrap, unwrapPage } from "@/lib/supabase";
import type { Tables, TablesUpdate } from "@/types/database.types";
import {
  type EnrollmentFormValues,
  type EnrollmentStatus,
  enrollmentStatuses,
  isStrand,
  lisStatuses,
  type StudentType,
  studentTypes,
  subsidies,
  subsidyOrigins,
  subsidyStatuses,
} from "./schema";

const oneOf = <T extends object>(options: T, value: string | null): (keyof T & string) | "" =>
  value !== null && value in options ? (value as keyof T & string) : "";

export type Enrollment = Tables<"enrollments">;

function toRow(values: EnrollmentFormValues) {
  return {
    grade: values.grade,
    section_id: values.section_id || null,
    sned_section_id: values.sned_section_id || null,
    strand: values.strand || null,
    registration_number: values.registration_number || null,
    student_type: values.student_type,
    status: values.status,
    enrolled_on: values.enrolled_on,
    cancelled_on: values.cancelled_on || null,
    remarks: values.remarks || null,
    subsidy: values.subsidy || null,
    subsidy_status: values.subsidy_status || null,
    subsidy_origin: values.subsidy_origin || null,
    subsidy_application_submitted: values.subsidy !== "" && values.subsidy_application_submitted,
    subsidy_encoded: values.subsidy !== "" && values.subsidy_encoded,
    lis_status: values.lis_status || null,
    lis_remarks: values.lis_remarks || null,
  } satisfies TablesUpdate<"enrollments">;
}

export function toFormValues(e: Enrollment): EnrollmentFormValues {
  return {
    grade: e.grade,
    section_id: e.section_id ?? "",
    sned_section_id: e.sned_section_id ?? "",
    strand: isStrand(e.strand) ? e.strand : "",
    registration_number: e.registration_number ?? "",
    student_type: e.student_type in studentTypes ? (e.student_type as StudentType) : "old",
    status: e.status in enrollmentStatuses ? (e.status as EnrollmentStatus) : "enrolled",
    enrolled_on: e.enrolled_on,
    cancelled_on: e.cancelled_on ?? "",
    remarks: e.remarks ?? "",
    subsidy: oneOf(subsidies, e.subsidy),
    subsidy_status: oneOf(subsidyStatuses, e.subsidy_status),
    subsidy_origin: oneOf(subsidyOrigins, e.subsidy_origin),
    subsidy_application_submitted: e.subsidy_application_submitted,
    subsidy_encoded: e.subsidy_encoded,
    lis_status: oneOf(lisStatuses, e.lis_status),
    lis_remarks: e.lis_remarks ?? "",
  };
}

export async function listEnrollments(schoolYearId: string) {
  return unwrap(
    await supabase
      .from("enrollments")
      .select(
        "*, student:students(id, last_name, first_name, middle_name, sex, lrn), section:sections!section_id(id, name), sned_section:sections!sned_section_id(id, name)",
      )
      .eq("school_year_id", schoolYearId)
      .order("grade"),
  );
}

export type EnrollmentWithRelations = Awaited<ReturnType<typeof listEnrollments>>[number];

export const enrollmentSortKeys = [
  "learner",
  "grade",
  "status",
  "student_type",
  "registration_number",
] as const;
export type EnrollmentSortKey = (typeof enrollmentSortKeys)[number];

export type EnrollmentListParams = {
  q: string;
  grade?: number;
  status?: string;
  /** A section id, or "none" for learners without a homeroom section. */
  section?: string;
  studentType?: string;
  sort: Sort<EnrollmentSortKey>;
  page: number;
  size: number;
};

/** One page of a school year's enrollments, filtered, searched and sorted by the database. */
export async function listEnrollmentsPage(schoolYearId: string, params: EnrollmentListParams) {
  const { from, to } = pageRange(params.page, params.size);
  // `!inner`: every enrollment has a student, and searching on it must filter the enrollments.
  let query = supabase
    .from("enrollments")
    .select(
      "*, student:students!inner(id, last_name, first_name, middle_name, sex, lrn), section:sections!section_id(id, name), sned_section:sections!sned_section_id(id, name)",
      { count: "exact" },
    )
    .eq("school_year_id", schoolYearId);

  if (params.grade !== undefined) query = query.eq("grade", params.grade);
  if (params.status) query = query.eq("status", params.status);
  if (params.studentType) query = query.eq("student_type", params.studentType);
  if (params.section === "none") query = query.is("section_id", null);
  else if (params.section) query = query.eq("section_id", params.section);
  for (const filter of searchFilters(params.q, ["first_name", "middle_name", "last_name", "lrn"])) {
    query = query.or(filter, { referencedTable: "student" });
  }

  const { key, desc } = params.sort;
  const ascending = !desc;
  // "student(last_name)" orders the enrollments themselves by the learner, not just the embed.
  if (key === "learner") {
    query = query
      .order("student(last_name)", { ascending })
      .order("student(first_name)", { ascending });
  } else {
    query = query
      .order(key, { ascending, nullsFirst: false })
      .order("student(last_name)")
      .order("student(first_name)");
  }
  return unwrapPage(await query.order("id").range(from, to));
}

export type EnrollmentListRow = Awaited<ReturnType<typeof listEnrollmentsPage>>["rows"][number];

export async function deleteEnrollments(ids: string[]) {
  unwrap(await supabase.from("enrollments").delete().in("id", ids));
}

/** Set one status on many enrollments. Cancelling stamps today's date, which the table requires. */
export async function setEnrollmentsStatus(ids: string[], status: EnrollmentStatus, today: string) {
  unwrap(
    await supabase
      .from("enrollments")
      .update(status === "cancelled" ? { status, cancelled_on: today } : { status })
      .in("id", ids),
  );
}

export async function createEnrollment(
  studentId: string,
  schoolYearId: string,
  values: EnrollmentFormValues,
) {
  return unwrap(
    await supabase
      .from("enrollments")
      .insert({ ...toRow(values), student_id: studentId, school_year_id: schoolYearId })
      .select()
      .single(),
  );
}

export async function updateEnrollment(id: string, values: EnrollmentFormValues) {
  return unwrap(
    await supabase.from("enrollments").update(toRow(values)).eq("id", id).select().single(),
  );
}

export async function deleteEnrollment(id: string) {
  unwrap(await supabase.from("enrollments").delete().eq("id", id));
}

/** At most this many search suggestions are fetched. */
const SUGGESTIONS = 8;

/** Search-box suggestions: learners enrolled in the school year who match every typed word. */
export async function suggestEnrolledLearners(schoolYearId: string, term: string) {
  let query = supabase
    .from("enrollments")
    .select("grade, student:students!inner(last_name, first_name, lrn)")
    .eq("school_year_id", schoolYearId);
  for (const filter of searchFilters(term, ["first_name", "middle_name", "last_name", "lrn"])) {
    query = query.or(filter, { referencedTable: "student" });
  }
  const rows = unwrap(
    await query.order("student(last_name)").order("student(first_name)").limit(SUGGESTIONS),
  );
  return rows.map(({ student: s, grade }) => ({
    value: `${s.last_name} ${s.first_name}`,
    label: `${s.last_name.toUpperCase()}, ${s.first_name}`,
    hint: gradeLabel(grade),
  }));
}

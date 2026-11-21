import { supabase, unwrap } from "@/lib/supabase";
import type { Tables, TablesUpdate } from "@/types/database.types";
import {
  type EnrollmentFormValues,
  type EnrollmentStatus,
  enrollmentStatuses,
  isStrand,
  type StudentType,
  studentTypes,
} from "./schema";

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

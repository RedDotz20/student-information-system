import { supabase, unwrap } from "@/lib/supabase";
import type { EnrollmentFormValues } from "./schema";

/** Only completed enrollments have a grade; the form keeps the old one when the status changes. */
const toRow = (values: EnrollmentFormValues) => ({
  ...values,
  grade: values.status === "completed" ? (values.grade ?? null) : null,
});

const enrollmentSelect =
  "*, student:students(id, student_number, first_name, last_name), course:courses(id, code, title)";

export async function listEnrollments() {
  return unwrap(
    await supabase
      .from("enrollments")
      .select(enrollmentSelect)
      .order("created_at", { ascending: false }),
  );
}

export type EnrollmentWithRelations = Awaited<ReturnType<typeof listEnrollments>>[number];

export async function createEnrollment(values: EnrollmentFormValues) {
  return unwrap(await supabase.from("enrollments").insert(toRow(values)).select().single());
}

export async function updateEnrollment(id: string, values: EnrollmentFormValues) {
  return unwrap(
    await supabase.from("enrollments").update(toRow(values)).eq("id", id).select().single(),
  );
}

export async function deleteEnrollment(id: string) {
  unwrap(await supabase.from("enrollments").delete().eq("id", id).select("id").single());
}

import { sanitizeSearch, supabase, unwrap, unwrapMaybe } from "@/lib/supabase";
import type { Tables, TablesInsert } from "@/types/database.types";
import type { StudentFormValues } from "./schema";

export type Student = Tables<"students">;

function toRow(values: StudentFormValues): TablesInsert<"students"> {
  return { ...values, date_of_birth: values.date_of_birth || null };
}

const searchColumns = ["first_name", "last_name", "student_number", "email"];

export async function listStudents(search = "") {
  let query = supabase.from("students").select("*").order("last_name").order("first_name");
  // Each word may match a different column, so a full name finds its student.
  for (const word of sanitizeSearch(search).split(/\s+/).filter(Boolean)) {
    query = query.or(searchColumns.map((column) => `${column}.ilike.%${word}%`).join(","));
  }
  return unwrap(await query);
}

export async function getStudent(id: string) {
  return unwrapMaybe(
    await supabase
      .from("students")
      .select("*, enrollments(*, course:courses(id, code, title, units))")
      .eq("id", id)
      .maybeSingle(),
  );
}

export type StudentWithEnrollments = NonNullable<Awaited<ReturnType<typeof getStudent>>>;

export async function createStudent(values: StudentFormValues) {
  return unwrap(await supabase.from("students").insert(toRow(values)).select().single());
}

export async function updateStudent(id: string, values: StudentFormValues) {
  return unwrap(
    await supabase.from("students").update(toRow(values)).eq("id", id).select().single(),
  );
}

export async function deleteStudent(id: string) {
  unwrap(await supabase.from("students").delete().eq("id", id).select("id").single());
}

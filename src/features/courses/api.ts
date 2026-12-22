import { supabase, unwrap, unwrapMaybe } from "@/lib/supabase";
import type { Tables, TablesInsert } from "@/types/database.types";
import type { CourseFormValues } from "./schema";

export type Course = Tables<"courses">;

function toRow(values: CourseFormValues): TablesInsert<"courses"> {
  return { ...values, description: values.description || null };
}

export async function listCourses() {
  return unwrap(
    await supabase
      .from("courses")
      .select("*, enrollments(count), course_teachers(teacher_id)")
      .order("code"),
  );
}

export async function getCourse(id: string) {
  return unwrapMaybe(
    await supabase
      .from("courses")
      .select(
        "*, enrollments(*, student:students(id, student_number, first_name, last_name)), course_teachers(teacher:profiles(id, email, role))",
      )
      .eq("id", id)
      .maybeSingle(),
  );
}

export async function createCourse(values: CourseFormValues) {
  return unwrap(await supabase.from("courses").insert(toRow(values)).select().single());
}

export async function updateCourse(id: string, values: CourseFormValues) {
  return unwrap(
    await supabase.from("courses").update(toRow(values)).eq("id", id).select().single(),
  );
}

export async function deleteCourse(id: string) {
  unwrap(await supabase.from("courses").delete().eq("id", id).select("id").single());
}

export async function assignTeacher(courseId: string, teacherId: string) {
  unwrap(
    await supabase
      .from("course_teachers")
      .insert({ course_id: courseId, teacher_id: teacherId })
      .select()
      .single(),
  );
}

export async function unassignTeacher(courseId: string, teacherId: string) {
  unwrap(
    await supabase
      .from("course_teachers")
      .delete()
      .eq("course_id", courseId)
      .eq("teacher_id", teacherId)
      .select()
      .single(),
  );
}

import { supabase, unwrap, unwrapMaybe } from "@/lib/supabase";
import type { Tables } from "@/types/database.types";
import type { SectionFormValues } from "./schema";

export type Section = Tables<"sections">;

function toRow(values: SectionFormValues) {
  return {
    name: values.name,
    program: values.program,
    // A SNED section can mix grades; a regular section has exactly one.
    grade: values.grade,
    room: values.room || null,
    adviser_id: values.adviser_id || null,
    adviser_name: values.adviser_name || null,
    schedule: values.schedule || null,
  };
}

const enrolleeColumns =
  "id, grade, status, student_type, strand, student:students(id, last_name, first_name, middle_name, sex, lrn)";

export async function listSections(schoolYearId: string) {
  return unwrap(
    await supabase
      .from("sections")
      .select(
        "*, homeroom:enrollments!section_id(status, student:students(sex)), sned:enrollments!sned_section_id(status, student:students(sex))",
      )
      .eq("school_year_id", schoolYearId)
      .order("grade", { nullsFirst: true })
      .order("name"),
  );
}

export async function getSection(id: string) {
  return unwrapMaybe(
    await supabase
      .from("sections")
      .select(
        `*, school_year:school_years(name), homeroom:enrollments!section_id(${enrolleeColumns}), sned:enrollments!sned_section_id(${enrolleeColumns})`,
      )
      .eq("id", id)
      .maybeSingle(),
  );
}

export async function createSection(schoolYearId: string, values: SectionFormValues) {
  return unwrap(
    await supabase
      .from("sections")
      .insert({ ...toRow(values), school_year_id: schoolYearId })
      .select()
      .single(),
  );
}

export async function updateSection(id: string, values: SectionFormValues) {
  return unwrap(
    await supabase.from("sections").update(toRow(values)).eq("id", id).select().single(),
  );
}

export async function deleteSection(id: string) {
  unwrap(await supabase.from("sections").delete().eq("id", id));
}

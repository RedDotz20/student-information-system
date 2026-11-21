import { sanitizeSearch, supabase, unwrap, unwrapMaybe } from "@/lib/supabase";
import type { Tables, TablesInsert } from "@/types/database.types";
import {
  type Sex,
  type StudentDocument,
  type StudentFormValues,
  sexes,
  studentDocuments,
} from "./schema";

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
    submitted_documents: s.submitted_documents.filter(
      (doc): doc is StudentDocument => doc in studentDocuments,
    ),
    remarks: s.remarks ?? "",
  };
}

/** Students with their enrollment in `schoolYearId` (an empty array when not enrolled). */
export async function listStudents(schoolYearId: string, search = "") {
  let query = supabase
    .from("students")
    .select(
      "*, enrollments(id, grade, status, student_type, registration_number, section:sections!section_id(name))",
    )
    .eq("enrollments.school_year_id", schoolYearId)
    .order("last_name")
    .order("first_name");
  const term = sanitizeSearch(search);
  if (term) {
    query = query.or(
      ["first_name", "middle_name", "last_name", "lrn"]
        .map((col) => `${col}.ilike.%${term}%`)
        .join(","),
    );
  }
  return unwrap(await query);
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

import { supabase, unwrap } from "@/lib/supabase";
import type { Tables, TablesInsert } from "@/types/database.types";
import { type DocumentFormValues, type DocumentType, documentTypes } from "./schema";

export type StudentDocument = Tables<"student_documents">;

const bucket = "student-documents";

function toRow(values: DocumentFormValues) {
  return {
    ...values,
    received_on: values.received_on || null,
    notes: values.notes || null,
    imported: false,
  } satisfies Partial<TablesInsert<"student_documents">>;
}

export function toFormValues(d: StudentDocument): DocumentFormValues {
  return {
    type: d.type in documentTypes ? (d.type as DocumentType) : "psa_birth_certificate",
    status: d.status === "missing" ? "missing" : "submitted",
    copy: d.copy === "original" || d.copy === "photocopy" ? d.copy : null,
    for_grade: d.for_grade,
    received_on: d.received_on ?? "",
    notes: d.notes ?? "",
  };
}

export async function listStudentDocuments(studentId: string) {
  return unwrap(
    await supabase
      .from("student_documents")
      .select("*")
      .eq("student_id", studentId)
      .order("status")
      .order("type"),
  );
}

const safeName = (name: string) => name.replace(/[^\w.-]+/g, "_").slice(-100);

async function upload(doc: StudentDocument, file: File) {
  const path = `${doc.student_id}/${doc.id}/${Date.now()}-${safeName(file.name)}`;
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, file, { contentType: file.type });
  if (error) throw new Error(`The file could not be uploaded: ${error.message}`);
  return path;
}

async function removeFile(path: string | null) {
  if (!path) return;
  const { error } = await supabase.storage.from(bucket).remove([path]);
  // The row is already updated; an orphaned file is harmless and only costs storage.
  if (error) console.error("Could not remove stored file", path, error);
}

export async function createDocument(studentId: string, values: DocumentFormValues, file?: File) {
  const doc = unwrap(
    await supabase
      .from("student_documents")
      .insert({ ...toRow(values), student_id: studentId })
      .select()
      .single(),
  );
  if (!file) return doc;
  try {
    const storage_path = await upload(doc, file);
    return unwrap(
      await supabase
        .from("student_documents")
        .update({ storage_path })
        .eq("id", doc.id)
        .select()
        .single(),
    );
  } catch (error) {
    await supabase.from("student_documents").delete().eq("id", doc.id);
    throw error;
  }
}

export async function updateDocument(
  doc: StudentDocument,
  values: DocumentFormValues,
  file?: File,
) {
  const storage_path = file ? await upload(doc, file) : doc.storage_path;
  const updated = unwrap(
    await supabase
      .from("student_documents")
      .update({ ...toRow(values), storage_path: values.status === "missing" ? null : storage_path })
      .eq("id", doc.id)
      .select()
      .single(),
  );
  if (doc.storage_path && doc.storage_path !== updated.storage_path) {
    await removeFile(doc.storage_path);
  }
  return updated;
}

export async function deleteDocument(doc: StudentDocument) {
  unwrap(await supabase.from("student_documents").delete().eq("id", doc.id));
  await removeFile(doc.storage_path);
}

/** A link to the private file that works for one minute. */
export async function fileUrl(path: string) {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, 60);
  if (error) throw new Error(`The file could not be opened: ${error.message}`);
  return data.signedUrl;
}

/** Documents still owed by learners enrolled (or for confirmation) in the school year. */
export async function listMissingDocuments(schoolYearId: string) {
  const rows = unwrap(
    await supabase
      .from("student_documents")
      .select(
        "id, type, copy, for_grade, notes, student:students!inner(id, last_name, first_name, middle_name, sex, enrollments!inner(grade, status, student_type, section:sections!section_id(name)))",
      )
      .eq("status", "missing")
      .eq("student.enrollments.school_year_id", schoolYearId)
      .in("student.enrollments.status", ["enrolled", "for_confirmation"]),
  );
  return rows;
}

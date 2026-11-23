import { z } from "zod";
import { supabase, unwrap } from "@/lib/supabase";
import type { Tables } from "@/types/database.types";
import type { Rating, SubjectFormValues } from "./schema";

export type Subject = Tables<"subjects">;

export async function listSubjects(schoolYearId: string) {
  return unwrap(
    await supabase
      .from("subjects")
      .select("*")
      .eq("school_year_id", schoolYearId)
      .order("grade")
      .order("sort_order")
      .order("name"),
  );
}

function toRow(values: SubjectFormValues, grade: number) {
  const seniorHigh = grade >= 11;
  return {
    name: values.name,
    parent_id: values.parent_id || null,
    strand: seniorHigh ? values.strand || null : null,
    // Senior high subjects belong to a semester; the form requires one there.
    semester: seniorHigh ? Number(values.semester || 1) : null,
    sort_order: Number(values.sort_order),
  };
}

export async function createSubject(
  schoolYearId: string,
  grade: number,
  values: SubjectFormValues,
) {
  return unwrap(
    await supabase
      .from("subjects")
      .insert({ ...toRow(values, grade), school_year_id: schoolYearId, grade })
      .select()
      .single(),
  );
}

export async function updateSubject(id: string, grade: number, values: SubjectFormValues) {
  return unwrap(
    await supabase.from("subjects").update(toRow(values, grade)).eq("id", id).select().single(),
  );
}

export async function deleteSubject(id: string) {
  unwrap(await supabase.from("subjects").delete().eq("id", id));
}

export async function copySubjects(schoolYearId: string, fromGrade: number, toGrade: number) {
  return z.number().parse(
    unwrap(
      await supabase.rpc("copy_subjects", {
        p_from_year: schoolYearId,
        p_from_grade: fromGrade,
        p_to_year: schoolYearId,
        p_to_grade: toGrade,
      }),
    ),
  );
}

/** Everyone in a homeroom with their grades, attendance and core values, in one request. */
export async function getSectionRecords(sectionId: string) {
  return unwrap(
    await supabase
      .from("enrollments")
      .select(
        "id, grade, strand, status, student:students(id, last_name, first_name, middle_name, sex, lrn, date_of_birth), grades(subject_id, quarter, grade), attendance(month, days_present), core_value_ratings(statement, quarter, rating)",
      )
      .eq("section_id", sectionId),
  );
}

export type SectionRecord = Awaited<ReturnType<typeof getSectionRecords>>[number];

export async function listSchoolDays(schoolYearId: string) {
  return unwrap(
    await supabase.from("school_days").select("month, days").eq("school_year_id", schoolYearId),
  );
}

export type GradeChange = {
  enrollment_id: string;
  subject_id: string;
  quarter: number;
  grade: number | null;
};

/** Save changed cells: one upsert for the filled ones, deletes for the cleared ones. */
export async function saveGrades(changes: readonly GradeChange[]) {
  const filled = changes.filter((c) => c.grade !== null);
  if (filled.length > 0) {
    unwrap(
      await supabase.from("grades").upsert(filled as (GradeChange & { grade: number })[], {
        onConflict: "enrollment_id,subject_id,quarter",
      }),
    );
  }
  for (const c of changes.filter((c) => c.grade === null)) {
    unwrap(
      await supabase
        .from("grades")
        .delete()
        .match({ enrollment_id: c.enrollment_id, subject_id: c.subject_id, quarter: c.quarter }),
    );
  }
}

export type AttendanceChanges = {
  schoolYearId: string;
  schoolDays: { month: string; days: number | null }[];
  present: { enrollment_id: string; month: string; days_present: number | null }[];
};

/** School days first, so each learner's days present can be checked against them. */
export async function saveAttendance({ schoolYearId, schoolDays, present }: AttendanceChanges) {
  const days = schoolDays.filter((d) => d.days !== null);
  if (days.length > 0) {
    unwrap(
      await supabase.from("school_days").upsert(
        days.map((d) => ({ school_year_id: schoolYearId, month: d.month, days: d.days as number })),
        { onConflict: "school_year_id,month" },
      ),
    );
  }
  const filled = present.filter((p) => p.days_present !== null);
  if (filled.length > 0) {
    unwrap(
      await supabase
        .from("attendance")
        .upsert(filled as { enrollment_id: string; month: string; days_present: number }[], {
          onConflict: "enrollment_id,month",
        }),
    );
  }
  for (const p of present.filter((p) => p.days_present === null)) {
    unwrap(
      await supabase
        .from("attendance")
        .delete()
        .match({ enrollment_id: p.enrollment_id, month: p.month }),
    );
  }
  for (const d of schoolDays.filter((d) => d.days === null)) {
    unwrap(
      await supabase
        .from("school_days")
        .delete()
        .match({ school_year_id: schoolYearId, month: d.month }),
    );
  }
}

export type RatingChange = {
  enrollment_id: string;
  statement: number;
  quarter: number;
  rating: Rating | null;
};

export async function saveCoreValues(changes: readonly RatingChange[]) {
  const filled = changes.filter((c) => c.rating !== null);
  if (filled.length > 0) {
    unwrap(
      await supabase
        .from("core_value_ratings")
        .upsert(filled as (RatingChange & { rating: Rating })[], {
          onConflict: "enrollment_id,statement,quarter",
        }),
    );
  }
  for (const c of changes.filter((c) => c.rating === null)) {
    unwrap(
      await supabase
        .from("core_value_ratings")
        .delete()
        .match({ enrollment_id: c.enrollment_id, statement: c.statement, quarter: c.quarter }),
    );
  }
}

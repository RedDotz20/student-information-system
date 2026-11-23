import { pageRange, type Sort } from "@/components/data-table/list-params";
import { gradeLabel } from "@/lib/grade-levels";
import { searchFilters, supabase, unwrap, unwrapMaybe, unwrapPage } from "@/lib/supabase";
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

export const sectionSortKeys = ["grade", "name", "room", "adviser_name"] as const;
export type SectionSortKey = (typeof sectionSortKeys)[number];

export type SectionListParams = {
  q: string;
  grade?: number;
  program?: string;
  sort: Sort<SectionSortKey>;
  page: number;
  size: number;
};

/** One page of a school year's sections, with enrollees for the head counts. */
export async function listSectionsPage(schoolYearId: string, params: SectionListParams) {
  const { from, to } = pageRange(params.page, params.size);
  let query = supabase
    .from("sections")
    .select(
      "*, homeroom:enrollments!section_id(status, student:students(sex)), sned:enrollments!sned_section_id(status, student:students(sex))",
      { count: "exact" },
    )
    .eq("school_year_id", schoolYearId);
  if (params.grade !== undefined) query = query.eq("grade", params.grade);
  if (params.program) query = query.eq("program", params.program);
  for (const filter of searchFilters(params.q, ["name", "room", "adviser_name", "schedule"])) {
    query = query.or(filter);
  }

  const { key, desc } = params.sort;
  // SNED sections have no grade; keep them first when sorting by grade ascending.
  query = query.order(key, { ascending: !desc, nullsFirst: key === "grade" ? !desc : false });
  if (key !== "grade") query = query.order("grade", { nullsFirst: true });
  if (key !== "name") query = query.order("name");
  return unwrapPage(await query.order("id").range(from, to));
}

export type SectionListRow = Awaited<ReturnType<typeof listSectionsPage>>["rows"][number];

export async function deleteSections(ids: string[]) {
  unwrap(await supabase.from("sections").delete().in("id", ids));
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

/** At most this many search suggestions are fetched. */
const SUGGESTIONS = 8;

/** Search-box suggestions: the school year's sections whose name, room or adviser matches. */
export async function suggestSections(schoolYearId: string, term: string) {
  let query = supabase
    .from("sections")
    .select("id, name, grade, adviser_name")
    .eq("school_year_id", schoolYearId);
  for (const filter of searchFilters(term, ["name", "room", "adviser_name", "schedule"])) {
    query = query.or(filter);
  }
  const rows = unwrap(
    await query.order("grade", { nullsFirst: true }).order("name").limit(SUGGESTIONS),
  );
  return rows.map((s) => ({
    value: s.name,
    label: s.name,
    hint: [s.grade === null ? "SNED" : gradeLabel(s.grade), s.adviser_name]
      .filter(Boolean)
      .join(" · "),
  }));
}

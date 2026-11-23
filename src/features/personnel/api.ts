import { pageRange, type Sort } from "@/components/data-table/list-params";
import { searchFilters, supabase, unwrap, unwrapMaybe, unwrapPage } from "@/lib/supabase";
import type { Tables, TablesInsert } from "@/types/database.types";
import {
  type EmploymentStatus,
  employmentStatuses,
  type StaffCategory,
  type StaffMemberFormValues,
  staffCategories,
} from "./schema";

export type StaffMember = Tables<"staff_members">;

const optionalKeys = [
  "middle_name",
  "designation",
  "teaching_load",
  "degree",
  "prc_license_no",
  "average_working_days",
  "email",
  "mobile",
  "address",
  "date_of_birth",
  "date_hired",
  "remarks",
] as const satisfies readonly (keyof StaffMemberFormValues)[];

function toRow(values: StaffMemberFormValues): TablesInsert<"staff_members"> {
  const row: TablesInsert<"staff_members"> = { ...values };
  for (const key of optionalKeys) row[key] = values[key] || null;
  return row;
}

export function toFormValues(m: StaffMember): StaffMemberFormValues {
  return {
    last_name: m.last_name,
    first_name: m.first_name,
    middle_name: m.middle_name ?? "",
    category: m.category in staffCategories ? (m.category as StaffCategory) : "teaching",
    employment_status:
      m.employment_status in employmentStatuses
        ? (m.employment_status as EmploymentStatus)
        : "active",
    designation: m.designation ?? "",
    teaching_load: m.teaching_load ?? "",
    degree: m.degree ?? "",
    prc_license_no: m.prc_license_no ?? "",
    is_licensed: m.is_licensed,
    average_working_days: m.average_working_days ?? "",
    email: m.email ?? "",
    mobile: m.mobile ?? "",
    address: m.address ?? "",
    date_of_birth: m.date_of_birth ?? "",
    date_hired: m.date_hired ?? "",
    remarks: m.remarks ?? "",
  };
}

export async function listStaffMembers() {
  return unwrap(
    await supabase.from("staff_members").select("*").order("last_name").order("first_name"),
  );
}

export const staffSortKeys = ["name", "category", "designation", "date_hired"] as const;
export type StaffSortKey = (typeof staffSortKeys)[number];

export type StaffListParams = {
  q: string;
  category?: string;
  /** "all" includes resigned personnel. */
  status: EmploymentStatus | "all";
  sort: Sort<StaffSortKey>;
  page: number;
  size: number;
};

/** One page of personnel, filtered, searched and sorted by the database. */
export async function listStaffMembersPage(params: StaffListParams) {
  const { from, to } = pageRange(params.page, params.size);
  let query = supabase.from("staff_members").select("*", { count: "exact" });
  if (params.status !== "all") query = query.eq("employment_status", params.status);
  if (params.category) query = query.eq("category", params.category);
  const columns = ["last_name", "first_name", "middle_name", "designation", "email"];
  for (const filter of searchFilters(params.q, columns)) query = query.or(filter);

  const { key, desc } = params.sort;
  const ascending = !desc;
  if (key === "name") {
    query = query.order("last_name", { ascending }).order("first_name", { ascending });
  } else {
    query = query
      .order(key, { ascending, nullsFirst: false })
      .order("last_name")
      .order("first_name");
  }
  return unwrapPage(await query.order("id").range(from, to));
}

export async function setStaffMembersStatus(ids: string[], status: EmploymentStatus) {
  unwrap(await supabase.from("staff_members").update({ employment_status: status }).in("id", ids));
}

export async function deleteStaffMembers(ids: string[]) {
  unwrap(await supabase.from("staff_members").delete().in("id", ids));
}

export async function getStaffMember(id: string) {
  return unwrapMaybe(
    await supabase
      .from("staff_members")
      .select("*, sections(id, name, grade, program, school_year:school_years(name, is_current))")
      .eq("id", id)
      .maybeSingle(),
  );
}

export async function createStaffMember(values: StaffMemberFormValues) {
  return unwrap(await supabase.from("staff_members").insert(toRow(values)).select().single());
}

export async function updateStaffMember(id: string, values: StaffMemberFormValues) {
  return unwrap(
    await supabase.from("staff_members").update(toRow(values)).eq("id", id).select().single(),
  );
}

export async function deleteStaffMember(id: string) {
  unwrap(await supabase.from("staff_members").delete().eq("id", id));
}

/** At most this many search suggestions are fetched. */
const SUGGESTIONS = 8;

/** Search-box suggestions: personnel whose name, designation or email matches every typed word. */
export async function suggestStaffMembers(term: string) {
  let query = supabase.from("staff_members").select("last_name, first_name, designation");
  const columns = ["last_name", "first_name", "middle_name", "designation", "email"];
  for (const filter of searchFilters(term, columns)) query = query.or(filter);
  const rows = unwrap(await query.order("last_name").order("first_name").limit(SUGGESTIONS));
  return rows.map((m) => ({
    value: `${m.last_name} ${m.first_name}`,
    label: `${m.last_name}, ${m.first_name}`,
    hint: m.designation ?? undefined,
  }));
}

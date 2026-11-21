import { supabase, unwrap, unwrapMaybe } from "@/lib/supabase";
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

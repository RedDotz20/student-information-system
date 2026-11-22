import { supabase, unwrap } from "@/lib/supabase";
import type { Tables } from "@/types/database.types";
import type { SchoolProfileFormValues } from "./schema";

export type SchoolProfile = Tables<"school_profile">;

export async function getSchoolProfile() {
  return unwrap(await supabase.from("school_profile").select("*").eq("id", true).single());
}

export async function updateSchoolProfile(values: SchoolProfileFormValues) {
  const row = {
    name: values.name,
    address: values.address || null,
    phones: values.phones || null,
    emails: values.emails || null,
    prepared_by: values.prepared_by || null,
    principal_name: values.principal_name || null,
  };
  return unwrap(await supabase.from("school_profile").update(row).eq("id", true).select().single());
}

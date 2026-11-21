import { supabase, unwrap, unwrapMaybe } from "@/lib/supabase";
import type { Tables } from "@/types/database.types";
import type { SchoolYearFormValues } from "./schema";

export type SchoolYear = Tables<"school_years">;

function toRow(values: SchoolYearFormValues) {
  return {
    name: values.name,
    start_date: values.start_date || null,
    end_date: values.end_date || null,
  };
}

export async function listSchoolYears() {
  return unwrap(
    await supabase.from("school_years").select("*").order("name", { ascending: false }),
  );
}

export async function getCurrentSchoolYear() {
  return unwrapMaybe(
    await supabase.from("school_years").select("*").eq("is_current", true).maybeSingle(),
  );
}

export async function createSchoolYear(values: SchoolYearFormValues) {
  return unwrap(await supabase.from("school_years").insert(toRow(values)).select().single());
}

export async function setCurrentSchoolYear(id: string) {
  unwrap(await supabase.rpc("set_current_school_year", { p_id: id }));
}

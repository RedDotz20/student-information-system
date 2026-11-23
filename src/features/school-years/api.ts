import { z } from "zod";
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

/** The current school year; most screens are scoped to it. */
export async function requireCurrentSchoolYear() {
  const year = await getCurrentSchoolYear();
  if (!year) throw new Error("No current school year. Set one under School years.");
  return year;
}

export async function createSchoolYear(values: SchoolYearFormValues) {
  return unwrap(await supabase.from("school_years").insert(toRow(values)).select().single());
}

export async function setCurrentSchoolYear(id: string) {
  unwrap(await supabase.rpc("set_current_school_year", { p_id: id }));
}

const rolloverResultSchema = z.object({
  sections: z.number(),
  created: z.number(),
  graduated: z.number(),
});

export type RolloverResult = z.infer<typeof rolloverResultSchema>;

/** Copy sections and promote enrolled learners from one school year into the next. */
export async function rolloverSchoolYear(from: string, to: string): Promise<RolloverResult> {
  const data = unwrap(await supabase.rpc("rollover_school_year", { p_from: from, p_to: to }));
  return rolloverResultSchema.parse(data);
}

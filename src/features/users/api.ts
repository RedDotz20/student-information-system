import { supabase, unwrap, unwrapMaybe } from "@/lib/supabase";
import type { TablesUpdate } from "@/types/database.types";
import { NONE, type UserAccessFormValues } from "./schema";

function toRow({ role, student_id }: UserAccessFormValues): TablesUpdate<"profiles"> {
  return {
    role: role === NONE ? null : role,
    student_id: role === "student" && student_id !== NONE ? student_id : null,
  };
}

export async function getProfile(id: string) {
  return unwrapMaybe(await supabase.from("profiles").select("*").eq("id", id).maybeSingle());
}

export async function listUsers() {
  return unwrap(
    await supabase
      .from("profiles")
      .select("*, student:students(id, student_number, first_name, last_name)")
      .order("role", { nullsFirst: true })
      .order("email"),
  );
}

export type User = Awaited<ReturnType<typeof listUsers>>[number];

export async function updateUserAccess(id: string, values: UserAccessFormValues) {
  return unwrap(
    await supabase.from("profiles").update(toRow(values)).eq("id", id).select().single(),
  );
}

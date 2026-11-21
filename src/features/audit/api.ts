import { supabase, unwrap } from "@/lib/supabase";
import type { Tables } from "@/types/database.types";

export type AuditEntry = Tables<"audit_log">;

export async function listRecentAudit(limit = 50) {
  return unwrap(
    await supabase.from("audit_log").select("*").order("at", { ascending: false }).limit(limit),
  );
}

export async function listRowAudit(tableName: string, rowId: string) {
  return unwrap(
    await supabase
      .from("audit_log")
      .select("*")
      .eq("table_name", tableName)
      .eq("row_id", rowId)
      .order("at", { ascending: false }),
  );
}

/** Names of the fields an update changed, ignoring bookkeeping columns. */
export function changedFields(entry: Pick<AuditEntry, "old_data" | "new_data">): string[] {
  const before = asRecord(entry.old_data);
  const after = asRecord(entry.new_data);
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  return [...keys]
    .filter((k) => k !== "updated_at" && JSON.stringify(before[k]) !== JSON.stringify(after[k]))
    .sort();
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

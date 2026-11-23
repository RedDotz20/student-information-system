import { z } from "zod";
import { supabase, unwrap } from "@/lib/supabase";
import type { Json } from "@/types/database.types";

/** Tables in a backup, in restore order, with the names staff know them by. */
export const backupTables = {
  school_years: "School years",
  staff_members: "Personnel",
  students: "Learners",
  sections: "Sections",
  enrollments: "Enrollments",
  student_documents: "Documents",
  subjects: "Subjects",
  school_days: "School days",
  grades: "Grades",
  attendance: "Attendance",
  core_value_ratings: "Core value ratings",
} as const;

// Envelope only: the database checks every table and column on restore.
const backupSchema = z.object({
  format: z.literal("sis-backup"),
  version: z.literal(1),
  exported_at: z.string(),
  school_profile: z.record(z.string(), z.unknown()).nullable(),
  tables: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
});

export type Backup = z.infer<typeof backupSchema>;
export type RestoreMode = "replace" | "merge";

export async function exportBackup(): Promise<Backup> {
  return backupSchema.parse(unwrap(await supabase.rpc("export_backup")));
}

/** Save a backup as sis-backup-<UTC date and time>.json. Seconds keep a safety backup distinct. */
export function downloadBackup(backup: Backup) {
  const stamp = backup.exported_at.slice(0, 19).replaceAll(":", "");
  const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `sis-backup-${stamp}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url));
}

export function parseBackup(text: string): Backup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("The file is not valid JSON.");
  }
  const result = backupSchema.safeParse(data);
  if (!result.success) throw new Error("This file is not a backup from this system.");
  return result.data;
}

export async function readBackupFile(file: File): Promise<Backup> {
  return parseBackup(await file.text());
}

const restoreResultSchema = z.record(z.string(), z.number());

/** Records written per table. */
export type RestoreResult = z.infer<typeof restoreResultSchema>;

export async function restoreBackup(backup: Backup, mode: RestoreMode): Promise<RestoreResult> {
  const result = unwrap(
    await supabase.rpc("restore_backup", { p_backup: backup as unknown as Json, p_mode: mode }),
  );
  return restoreResultSchema.parse(result);
}

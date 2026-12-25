import { redirect } from "@tanstack/react-router";
import { Constants, type Enums } from "@/types/database.types";

export type AppRole = Enums<"app_role">;
export const appRoles = Constants.public.Enums.app_role;

/**
 * What the UI offers each role. The database enforces the same rules with Row Level Security, so
 * change both together (see `supabase/migrations`).
 */
const rolesByCapability = {
  viewStudents: ["admin", "registrar", "teacher"],
  viewEnrollments: ["admin", "registrar", "teacher"],
  /** Create and edit students, courses, enrollments, and teacher assignments. */
  manageRecords: ["admin", "registrar"],
  /** Deleting a student or course also deletes its enrollments and grades. */
  deleteRecords: ["admin"],
  manageUsers: ["admin"],
} satisfies Record<string, AppRole[]>;

export type Capability = keyof typeof rolesByCapability;

export function can(role: AppRole, capability: Capability): boolean {
  const allowed: AppRole[] = rolesByCapability[capability];
  return allowed.includes(role);
}

/** `beforeLoad` guard for routes under `_authed/`. */
export function requireCapability(capability: Capability) {
  return ({ context }: { context: { role: AppRole } }) => {
    if (!can(context.role, capability)) throw redirect({ to: "/" });
  };
}

import { z } from "zod";
import { appRoles } from "@/features/auth/permissions";

/** Select options can't have an empty value, so "nothing selected" needs its own. */
export const NONE = "none";

export const userAccessFormSchema = z.object({
  role: z.enum([NONE, ...appRoles]),
  student_id: z.union([z.literal(NONE), z.uuid("Select a student")]),
});

export type UserAccessFormValues = z.infer<typeof userAccessFormSchema>;

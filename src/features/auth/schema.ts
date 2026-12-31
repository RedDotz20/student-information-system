import { z } from "zod";

export const loginSchema = z.object({
  email: z.email("Enter a valid email"),
  password: z.string().min(1, "Password is required"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email: z.email("Enter a valid email"),
});
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;

export const newPasswordSchema = z
  .object({
    password: z
      .string()
      .min(12, "Use at least 12 characters")
      // bcrypt ignores everything after 72 bytes.
      .refine((v) => new TextEncoder().encode(v).length <= 72, "Use a shorter password"),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  });
export type NewPasswordInput = z.infer<typeof newPasswordSchema>;

/** Search params on invite / password-reset email links (see supabase/templates). */
export const emailLinkSearchSchema = z.object({
  token_hash: z.string().min(1).optional().catch(undefined),
  type: z.enum(["invite", "recovery"]).optional().catch(undefined),
});

/** Only allow same-origin relative redirects (e.g. "/students"), never "//evil.com" or "/\evil.com". */
export const redirectSearchSchema = z.object({
  redirect: z
    .string()
    .regex(/^\/(?!\/)[^\\\p{Cc}]*$/u)
    .optional()
    .catch(undefined),
});

export const loginSearchSchema = redirectSearchSchema.extend({
  /** Set when inactivity ended the session. */
  idle: z.boolean().optional().catch(undefined),
});

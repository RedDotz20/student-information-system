import { zodResolver } from "@hookform/resolvers/zod";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { AuthCard } from "@/features/auth/auth-card";
import { type ForgotPasswordInput, forgotPasswordSchema } from "@/features/auth/schema";
import { pageTitle } from "@/lib/page-title";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/forgot-password")({
  validateSearch: z.object({ expired: z.boolean().optional().catch(undefined) }),
  head: () => pageTitle("Reset your password"),
  component: ForgotPasswordPage,
});

function ForgotPasswordPage() {
  const { expired } = Route.useSearch();
  const [sent, setSent] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async ({ email }: ForgotPasswordInput) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      setError("root", { message: error.message });
      return;
    }
    setSent(true);
  };

  return (
    <AuthCard
      title="Reset your password"
      description="Student Information System"
      footer={
        <Link to="/login" className="underline underline-offset-4">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <p role="status" className="text-sm">
          If an account exists for that email, we've sent a link to reset the password.
        </p>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <FieldGroup>
            {expired && (
              <p role="alert" className="text-destructive text-sm">
                That link is invalid or has expired. Request a new one.
              </p>
            )}
            <FormField required id="email" label="Email" error={errors.email}>
              <Input type="email" autoComplete="email" {...register("email")} />
            </FormField>
            <FieldError errors={[errors.root]} />
            <Button
              type="submit"
              className="w-full"
              disabled={isSubmitting}
              aria-busy={isSubmitting}
            >
              {isSubmitting ? "Sending…" : "Send reset link"}
            </Button>
          </FieldGroup>
        </form>
      )}
    </AuthCard>
  );
}

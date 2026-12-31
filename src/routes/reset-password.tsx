import { zodResolver } from "@hookform/resolvers/zod";
import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { AuthCard } from "@/features/auth/auth-card";
import { recordActivity } from "@/features/auth/idle";
import { PasswordInput } from "@/features/auth/password-input";
import {
  emailLinkSearchSchema,
  type NewPasswordInput,
  newPasswordSchema,
} from "@/features/auth/schema";
import { getSession } from "@/features/auth/session";
import { pageTitle } from "@/lib/page-title";
import { supabase } from "@/lib/supabase";

/** Landing page for invite and password-recovery email links; also works for any signed-in user. */
export const Route = createFileRoute("/reset-password")({
  validateSearch: emailLinkSearchSchema,
  beforeLoad: async ({ search }) => {
    if (search.token_hash && search.type) {
      // Before signing in: an old time would end the new session at once.
      recordActivity();
      const { error } = await supabase.auth.verifyOtp({
        token_hash: search.token_hash,
        type: search.type,
      });
      if (error) throw redirect({ to: "/forgot-password", search: { expired: true } });
      // Drop the one-time token from the URL so a re-run of this guard doesn't verify it again.
      throw redirect({ to: "/reset-password", search: {}, replace: true });
    }
    const session = await getSession();
    if (!session) throw redirect({ to: "/forgot-password" });
    return { session };
  },
  head: () => pageTitle("Choose a password"),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const router = useRouter();
  const { session } = Route.useRouteContext();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<NewPasswordInput>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = async ({ password }: NewPasswordInput) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      const message =
        error.code === "reauthentication_needed"
          ? "You signed in too long ago to change your password here. Get a reset link by email instead."
          : error.message;
      setError("root", { message });
      return;
    }
    toast.success("Password saved");
    await router.navigate({ to: "/" });
  };

  return (
    <AuthCard
      title="Choose a password"
      description="Student Information System"
      footer={
        <>
          Signed in as {session.user.email}
          <br />
          <Link to="/forgot-password" className="underline underline-offset-4">
            Get a reset link by email
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <FieldGroup>
          <FormField
            required
            id="password"
            label="New password"
            description="At least 12 characters. A few unrelated words work well."
            error={errors.password}
          >
            <PasswordInput autoComplete="new-password" {...register("password")} />
          </FormField>
          <FormField
            required
            id="confirmPassword"
            label="Confirm password"
            error={errors.confirmPassword}
          >
            <PasswordInput autoComplete="new-password" {...register("confirmPassword")} />
          </FormField>
          <FieldError errors={[errors.root]} />
          <Button type="submit" className="w-full" disabled={isSubmitting} aria-busy={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save password"}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  );
}

import { zodResolver } from "@hookform/resolvers/zod";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { AuthCard } from "@/features/auth/auth-card";
import {
  emailLinkSearchSchema,
  type NewPasswordInput,
  newPasswordSchema,
} from "@/features/auth/schema";
import { getSession } from "@/features/auth/session";
import { supabase } from "@/lib/supabase";

/** Landing page for invite and password-recovery email links; also works for any signed-in user. */
export const Route = createFileRoute("/reset-password")({
  validateSearch: emailLinkSearchSchema,
  beforeLoad: async ({ search }) => {
    if (search.token_hash && search.type) {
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
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const router = useRouter();
  const { session } = Route.useRouteContext();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<NewPasswordInput>({
    resolver: zodResolver(newPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = async ({ password }: NewPasswordInput) => {
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Password saved");
    await router.navigate({ to: "/" });
  };

  return (
    <AuthCard
      title="Choose a password"
      description="Student Information System"
      footer={<>Signed in as {session.user.email}</>}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <FieldGroup>
          <FormField id="password" label="New password" error={errors.password}>
            <Input type="password" autoComplete="new-password" {...register("password")} />
          </FormField>
          <FormField id="confirmPassword" label="Confirm password" error={errors.confirmPassword}>
            <Input type="password" autoComplete="new-password" {...register("confirmPassword")} />
          </FormField>
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Saving…" : "Save password"}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  );
}

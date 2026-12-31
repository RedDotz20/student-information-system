import { zodResolver } from "@hookform/resolvers/zod";
import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { FieldError, FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { AuthCard } from "@/features/auth/auth-card";
import { recordActivity } from "@/features/auth/idle";
import { PasswordInput } from "@/features/auth/password-input";
import { type LoginInput, loginSchema, loginSearchSchema } from "@/features/auth/schema";
import { getSession } from "@/features/auth/session";
import { pageTitle } from "@/lib/page-title";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/login")({
  validateSearch: loginSearchSchema,
  beforeLoad: async ({ search }) => {
    if (await getSession()) throw redirect({ href: search.redirect ?? "/" });
  },
  head: () => pageTitle("Sign in"),
  component: LoginPage,
});

function LoginPage() {
  const router = useRouter();
  const search = Route.useSearch();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: LoginInput) => {
    // Before signing in: an old time would end the new session at once.
    recordActivity();
    const { error } = await supabase.auth.signInWithPassword(values);
    if (error) {
      setError("root", { message: error.message });
      return;
    }
    await router.navigate({ href: search.redirect ?? "/" });
  };

  return (
    <AuthCard
      title="Sign in"
      description="Student Information System"
      footer={
        <>
          <Link to="/forgot-password" className="underline underline-offset-4">
            Forgot your password?
          </Link>
          <br />
          Accounts are created by invitation.
        </>
      }
    >
      {search.idle && (
        <p role="status" className="text-sm">
          You were signed out because the app wasn't used for 30 minutes.
        </p>
      )}
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <FieldGroup>
          <FormField required id="email" label="Email" error={errors.email}>
            <Input type="email" autoComplete="email" {...register("email")} />
          </FormField>
          <FormField required id="password" label="Password" error={errors.password}>
            <PasswordInput autoComplete="current-password" {...register("password")} />
          </FormField>
          <FieldError errors={[errors.root]} />
          <Button type="submit" className="w-full" disabled={isSubmitting} aria-busy={isSubmitting}>
            {isSubmitting ? "Signing in…" : "Sign in"}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  );
}

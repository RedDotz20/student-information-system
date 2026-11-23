import { zodResolver } from "@hookform/resolvers/zod";
import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { AuthCard } from "@/features/auth/auth-card";
import { type LoginInput, loginSchema, redirectSearchSchema } from "@/features/auth/schema";
import { getSession } from "@/features/auth/session";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/login")({
  validateSearch: redirectSearchSchema,
  beforeLoad: async ({ search }) => {
    if (await getSession()) throw redirect({ href: search.redirect ?? "/" });
  },
  component: LoginPage,
});

function LoginPage() {
  const router = useRouter();
  const search = Route.useSearch();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = async (values: LoginInput) => {
    const { error } = await supabase.auth.signInWithPassword(values);
    if (error) {
      toast.error(error.message);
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
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <FieldGroup>
          <FormField id="email" label="Email" error={errors.email}>
            <Input type="email" autoComplete="email" {...register("email")} />
          </FormField>
          <FormField id="password" label="Password" error={errors.password}>
            <Input type="password" autoComplete="current-password" {...register("password")} />
          </FormField>
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Signing in…" : "Sign in"}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  );
}

import { zodResolver } from "@hookform/resolvers/zod";
import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { AuthCard } from "@/features/auth/auth-card";
import { type SignupInput, signupSchema } from "@/features/auth/schema";
import { getSession } from "@/features/auth/session";
import { supabase } from "@/lib/supabase";

export const Route = createFileRoute("/signup")({
  beforeLoad: async () => {
    if (await getSession()) throw redirect({ to: "/" });
  },
  component: SignupPage,
});

function SignupPage() {
  const router = useRouter();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupInput>({
    resolver: zodResolver(signupSchema),
    defaultValues: { email: "", password: "", confirmPassword: "" },
  });

  const onSubmit = async ({ email, password }: SignupInput) => {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) {
      toast.error(error.message);
      return;
    }
    if (!data.session) {
      // Email confirmation is on (default for hosted projects).
      toast.success("Check your email to confirm your account, then sign in.");
      await router.navigate({ to: "/login" });
      return;
    }
    toast.success("Account created");
    await router.navigate({ to: "/" });
  };

  return (
    <AuthCard
      title="Create an account"
      description="Student Information System"
      footer={
        <>
          Already have an account?{" "}
          <Link to="/login" className="underline underline-offset-4">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <FieldGroup>
          <FormField id="email" label="Email" error={errors.email}>
            <Input type="email" autoComplete="email" {...register("email")} />
          </FormField>
          <FormField id="password" label="Password" error={errors.password}>
            <Input type="password" autoComplete="new-password" {...register("password")} />
          </FormField>
          <FormField id="confirmPassword" label="Confirm password" error={errors.confirmPassword}>
            <Input type="password" autoComplete="new-password" {...register("confirmPassword")} />
          </FormField>
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? "Creating account…" : "Create account"}
          </Button>
        </FieldGroup>
      </form>
    </AuthCard>
  );
}

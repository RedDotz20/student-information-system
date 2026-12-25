import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/features/auth/auth-card";
import { getSession } from "@/features/auth/session";
import { profileQueryOptions } from "@/features/users/queries";
import { supabase } from "@/lib/supabase";

/** Where signed-in users wait until an admin gives them a role. */
export const Route = createFileRoute("/pending")({
  beforeLoad: async ({ context }) => {
    const session = await getSession();
    if (!session) throw redirect({ to: "/login" });
    const profile = await context.queryClient.fetchQuery({
      ...profileQueryOptions(session.user.id),
      staleTime: 0,
    });
    if (profile?.role) throw redirect({ to: "/" });
    return { session };
  },
  component: PendingPage,
});

function PendingPage() {
  const router = useRouter();
  const { session } = Route.useRouteContext();

  return (
    <AuthCard
      title="Waiting for access"
      description={`Signed in as ${session.user.email}`}
      footer={
        <button
          type="button"
          className="underline underline-offset-4"
          onClick={() => supabase.auth.signOut()}
        >
          Sign out
        </button>
      }
    >
      <p className="text-sm">
        Your account doesn't have a role yet. Ask an administrator to give you access.
      </p>
      <Button className="w-full" onClick={() => router.invalidate()}>
        Check again
      </Button>
    </AuthCard>
  );
}

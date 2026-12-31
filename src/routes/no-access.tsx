import { useQueryClient } from "@tanstack/react-query";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { AuthCard } from "@/features/auth/auth-card";
import { getSession } from "@/features/auth/session";
import { pageTitle } from "@/lib/page-title";
import { supabase } from "@/lib/supabase";

/** Signed in, but not on the staff list (public.staff). */
export const Route = createFileRoute("/no-access")({
  beforeLoad: async () => {
    const session = await getSession();
    if (!session) throw redirect({ to: "/login" });
    return { session };
  },
  head: () => pageTitle("No access yet"),
  component: NoAccessPage,
});

function NoAccessPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { session } = Route.useRouteContext();

  const checkAgain = async () => {
    // remove, not invalidate: ensureQueryData in _authed would still return a stale cached `false`.
    queryClient.removeQueries({ queryKey: ["auth", "isStaff"] });
    await router.navigate({ to: "/" });
  };

  return (
    <AuthCard
      title="No access yet"
      description="Student Information System"
      footer={<>Signed in as {session.user.email}</>}
    >
      <p className="text-sm">
        Your account isn't on the staff list. Ask an administrator to grant you access, then check
        again.
      </p>
      <div className="flex gap-2">
        <Button className="flex-1" onClick={checkAgain}>
          Check again
        </Button>
        <Button variant="outline" className="flex-1" onClick={() => supabase.auth.signOut()}>
          Sign out
        </Button>
      </div>
    </AuthCard>
  );
}

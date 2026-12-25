import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { GraduationCap, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { type Capability, can } from "@/features/auth/permissions";
import { getSession } from "@/features/auth/session";
import { profileQueryOptions } from "@/features/users/queries";
import { RoleBadge } from "@/features/users/role-badge";
import { supabase } from "@/lib/supabase";

/** Pathless layout: every route under `_authed/` requires a signed-in user with a role. */
export const Route = createFileRoute("/_authed")({
  beforeLoad: async ({ context, location }) => {
    const session = await getSession();
    if (!session) {
      throw redirect({ to: "/login", search: { redirect: location.href } });
    }
    const profile = await context.queryClient.ensureQueryData({
      ...profileQueryOptions(session.user.id),
      revalidateIfStale: true,
    });
    if (!profile?.role) throw redirect({ to: "/pending" });
    return { session, role: profile.role, studentId: profile.student_id };
  },
  component: AuthedLayout,
});

type NavItem = {
  to: "/" | "/students" | "/courses" | "/enrollments" | "/users";
  label: string;
  exact?: boolean;
  /** Omit for pages every role can open. */
  requires?: Capability;
};

const navItems: NavItem[] = [
  { to: "/", label: "Dashboard", exact: true },
  { to: "/students", label: "Students", requires: "viewStudents" },
  { to: "/courses", label: "Courses" },
  { to: "/enrollments", label: "Enrollments", requires: "viewEnrollments" },
  { to: "/users", label: "Users", requires: "manageUsers" },
];

function AuthedLayout() {
  const { session, role } = Route.useRouteContext();
  const visibleNavItems = navItems.filter((item) => !item.requires || can(role, item.requires));

  return (
    <div className="min-h-svh">
      <header className="border-b bg-background">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <GraduationCap className="size-5" />
            <span className="hidden sm:inline">SIS</span>
          </Link>
          <nav className="flex gap-1 overflow-x-auto text-sm">
            {visibleNavItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.exact ?? false }}
                className="rounded-md px-3 py-1.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                activeProps={{ className: "bg-muted text-foreground font-medium" }}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-muted-foreground text-sm md:inline">
              {session.user.email}
            </span>
            <RoleBadge role={role} />
            <Button variant="ghost" size="sm" onClick={() => supabase.auth.signOut()}>
              <LogOut />
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}

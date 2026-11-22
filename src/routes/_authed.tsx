import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { GraduationCap, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getSession, isStaffQueryOptions } from "@/features/auth/session";
import { supabase } from "@/lib/supabase";

/** Pathless layout: every route under `_authed/` requires a signed-in staff member. */
export const Route = createFileRoute("/_authed")({
  beforeLoad: async ({ location, context }) => {
    const session = await getSession();
    if (!session) {
      throw redirect({ to: "/login", search: { redirect: location.href } });
    }
    const isStaff = await context.queryClient.ensureQueryData(isStaffQueryOptions(session.user.id));
    if (!isStaff) throw redirect({ to: "/no-access" });
    return { session };
  },
  component: AuthedLayout,
});

const navItems = [
  { to: "/", label: "Dashboard", exact: true },
  { to: "/students", label: "Students", exact: false },
  { to: "/enrollments", label: "Enrollment", exact: false },
  { to: "/sections", label: "Sections", exact: false },
  { to: "/grades", label: "Grades", exact: false },
  { to: "/personnel", label: "Personnel", exact: false },
  { to: "/reports", label: "Reports", exact: false },
  { to: "/import", label: "Import", exact: false },
  { to: "/school-years", label: "School years", exact: false },
  { to: "/settings", label: "Settings", exact: false },
] as const;

function AuthedLayout() {
  const { session } = Route.useRouteContext();

  return (
    <div className="min-h-svh">
      <header className="border-b bg-background print:hidden">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-6 px-4">
          <Link to="/" className="flex items-center gap-2 font-semibold">
            <GraduationCap className="size-5" />
            <span className="hidden sm:inline">SIS</span>
          </Link>
          <nav className="flex gap-1 overflow-x-auto text-sm">
            {navItems.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                activeOptions={{ exact: item.exact }}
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
            <Button variant="ghost" size="sm" onClick={() => supabase.auth.signOut()}>
              <LogOut />
              Sign out
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 print:max-w-none print:p-0">
        <Outlet />
      </main>
    </div>
  );
}

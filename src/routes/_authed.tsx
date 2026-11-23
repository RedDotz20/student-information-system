import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { AppSidebar } from "@/components/app-sidebar";
import { getSession, isAdminQueryOptions, isStaffQueryOptions } from "@/features/auth/session";

/** Pathless layout: every route under `_authed/` requires a signed-in staff member. */
export const Route = createFileRoute("/_authed")({
  beforeLoad: async ({ location, context }) => {
    const session = await getSession();
    if (!session) {
      throw redirect({ to: "/login", search: { redirect: location.href } });
    }
    const isStaff = await context.queryClient.ensureQueryData(isStaffQueryOptions(session.user.id));
    if (!isStaff) throw redirect({ to: "/no-access" });
    const isAdmin = await context.queryClient.ensureQueryData(isAdminQueryOptions(session.user.id));
    return { session, isAdmin };
  },
  component: AuthedLayout,
});

function AuthedLayout() {
  const { session, isAdmin } = Route.useRouteContext();
  const isNavigating = useRouterState({ select: (s) => s.status === "pending" });

  return (
    <div className="min-h-svh">
      <AppSidebar email={session.user.email ?? ""} isAdmin={isAdmin} />
      <div className="lg:pl-60 print:pl-0">
        <div
          aria-hidden
          className="pointer-events-none fixed top-0 right-0 left-0 z-40 h-0.5 overflow-hidden lg:left-60 print:hidden"
        >
          {isNavigating && (
            <div className="h-full w-1/3 animate-[route-progress_1s_ease-in-out_infinite] bg-primary motion-reduce:w-full motion-reduce:animate-none motion-reduce:opacity-60" />
          )}
        </div>
        <main className="mx-auto max-w-[90rem] px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:max-w-none print:p-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { AppSidebar } from "@/components/app-sidebar";
import { currentIdleState } from "@/features/auth/idle";
import { IdleSignOut } from "@/features/auth/idle-sign-out";
import { getSession, isAdminQueryOptions, isStaffQueryOptions } from "@/features/auth/session";

/** Pathless layout: every route under `_authed/` requires a signed-in staff member. */
export const Route = createFileRoute("/_authed")({
  beforeLoad: async ({ location, context }) => {
    const session = await getSession();
    if (!session) {
      const idle = currentIdleState() === "idle" || undefined;
      throw redirect({ to: "/login", search: { redirect: location.href, idle } });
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
      {/* biome-ignore lint/a11y/useValidAnchor: a real in-page link; see onClick */}
      <a
        href="#main"
        className="sr-only z-50 rounded-md bg-primary px-4 py-2 font-medium text-primary-foreground text-sm outline-2 outline-ring outline-offset-2 focus:not-sr-only focus:fixed focus:top-3 focus:left-3 print:hidden"
        onClick={(e) => {
          // Focus directly: a #main hash would become part of the URL that filters write to.
          e.preventDefault();
          document.getElementById("main")?.focus();
        }}
      >
        Skip to main content
      </a>
      <IdleSignOut />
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
        <main
          id="main"
          tabIndex={-1}
          className="outline-none mx-auto max-w-[90rem] px-4 py-6 sm:px-6 lg:px-8 lg:py-8 print:max-w-none print:p-0"
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
}

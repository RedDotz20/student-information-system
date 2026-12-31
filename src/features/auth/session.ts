import { type QueryClient, queryOptions } from "@tanstack/react-query";
import type { AnyRouter } from "@tanstack/react-router";
import { supabase, unwrap } from "@/lib/supabase";
import { clearActivity, currentIdleState } from "./idle";

/** The current session. One left idle too long is signed out here, before any page loads data. */
export async function getSession() {
  const { data } = await supabase.auth.getSession();
  if (data.session && currentIdleState() === "idle") {
    // local: the user's other devices stay signed in.
    await supabase.auth.signOut({ scope: "local" });
    return null;
  }
  return data.session;
}

/** UX only: RLS (public.is_staff) is what actually blocks non-staff from data. */
export const isStaffQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: ["auth", "isStaff", userId],
    queryFn: async () => unwrap(await supabase.rpc("is_staff")),
    staleTime: Number.POSITIVE_INFINITY,
  });

/** UX only: backup and restore RPCs check public.is_admin themselves. */
export const isAdminQueryOptions = (userId: string) =>
  queryOptions({
    queryKey: ["auth", "isAdmin", userId],
    queryFn: async () => unwrap(await supabase.rpc("is_admin")),
    staleTime: Number.POSITIVE_INFINITY,
  });

/**
 * Re-run route guards whenever the user signs in or out (in this tab or another).
 * Work is deferred with setTimeout because Supabase recommends not calling other
 * Supabase methods synchronously inside the onAuthStateChange callback.
 */
export function syncAuthWithRouter(router: AnyRouter, queryClient: QueryClient) {
  const { data } = supabase.auth.onAuthStateChange((event) => {
    if (event !== "SIGNED_IN" && event !== "SIGNED_OUT") return;
    setTimeout(() => {
      if (event === "SIGNED_OUT") {
        queryClient.clear();
        // After a normal sign-out, the login page must not blame inactivity.
        if (currentIdleState() !== "idle") clearActivity();
      }
      void router.invalidate();
    }, 0);
  });
  return () => data.subscription.unsubscribe();
}

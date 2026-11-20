import type { QueryClient } from "@tanstack/react-query";
import type { AnyRouter } from "@tanstack/react-router";
import { supabase } from "@/lib/supabase";

export async function getSession() {
  const { data } = await supabase.auth.getSession();
  return data.session;
}

/**
 * Re-run route guards whenever the user signs in or out (in this tab or another).
 * Work is deferred with setTimeout because Supabase recommends not calling other
 * Supabase methods synchronously inside the onAuthStateChange callback.
 */
export function syncAuthWithRouter(router: AnyRouter, queryClient: QueryClient) {
  const { data } = supabase.auth.onAuthStateChange((event) => {
    if (event !== "SIGNED_IN" && event !== "SIGNED_OUT") return;
    setTimeout(() => {
      if (event === "SIGNED_OUT") queryClient.clear();
      void router.invalidate();
    }, 0);
  });
  return () => data.subscription.unsubscribe();
}

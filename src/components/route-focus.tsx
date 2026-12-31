import { useRouter } from "@tanstack/react-router";
import { useEffect } from "react";

/**
 * After moving to another page, focuses its heading so screen readers announce the page and
 * keyboard users start at its top. Search changes (filters, paging) leave focus alone.
 */
export function RouteFocus() {
  const router = useRouter();
  useEffect(
    () =>
      router.subscribe("onRendered", ({ fromLocation, pathChanged }) => {
        if (!fromLocation || !pathChanged) return;
        const target =
          document.querySelector<HTMLElement>("main h1") ?? document.querySelector("main");
        if (!target) return;
        target.tabIndex = -1;
        target.focus({ preventScroll: true });
      }),
    [router],
  );
  return null;
}

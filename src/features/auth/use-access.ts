import { getRouteApi } from "@tanstack/react-router";
import { type Capability, can } from "./permissions";

const authedRoute = getRouteApi("/_authed");

/** The signed-in user's role and permissions. Only for components under `_authed/`. */
export function useAccess() {
  const { session, role, studentId } = authedRoute.useRouteContext();
  return {
    userId: session.user.id,
    role,
    studentId,
    can: (capability: Capability) => can(role, capability),
  };
}

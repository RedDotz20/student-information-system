/** Signed out after this long without activity in any tab. */
export const IDLE_LIMIT_MS = 30 * 60_000;
/** The "Still there?" dialog opens this long before the limit. */
export const IDLE_WARNING_MS = 2 * 60_000;

const STORAGE_KEY = "last-activity";

export type IdleState = "active" | "warning" | "idle";

/** `abs`: a time far in the future (the clock was changed) must not keep a session open. */
export function idleState(lastActivity: number | null, now: number): IdleState {
  if (lastActivity === null) return "active";
  const elapsed = Math.abs(now - lastActivity);
  if (elapsed >= IDLE_LIMIT_MS) return "idle";
  return elapsed >= IDLE_LIMIT_MS - IDLE_WARNING_MS ? "warning" : "active";
}

/** localStorage, so every tab shares one clock and it survives closing the browser. */
export function currentIdleState(): IdleState {
  const saved = Number(localStorage.getItem(STORAGE_KEY));
  return idleState(saved > 0 ? saved : null, Date.now());
}

export function recordActivity() {
  localStorage.setItem(STORAGE_KEY, String(Date.now()));
}

export function clearActivity() {
  localStorage.removeItem(STORAGE_KEY);
}

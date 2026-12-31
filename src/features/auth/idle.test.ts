import { describe, expect, it } from "vitest";
import { IDLE_LIMIT_MS, IDLE_WARNING_MS, idleState } from "./idle";

describe("idleState", () => {
  const now = 1_800_000_000_000;
  const warnAt = IDLE_LIMIT_MS - IDLE_WARNING_MS;

  it.each([
    [0, "active"],
    [warnAt - 1, "active"],
    [warnAt, "warning"],
    [IDLE_LIMIT_MS - 1, "warning"],
    [IDLE_LIMIT_MS, "idle"],
    [IDLE_LIMIT_MS * 100, "idle"],
  ])("after %d ms is %s", (elapsed, state) => {
    expect(idleState(now - elapsed, now)).toBe(state);
  });

  it("is active when nothing was recorded yet", () => {
    expect(idleState(null, now)).toBe("active");
  });

  it("does not trust a time far in the future", () => {
    expect(idleState(now + IDLE_LIMIT_MS, now)).toBe("idle");
  });
});

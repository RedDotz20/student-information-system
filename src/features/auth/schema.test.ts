import { describe, expect, it } from "vitest";
import { redirectSearchSchema, signupSchema } from "./schema";

describe("signupSchema", () => {
  const valid = { email: "a@b.co", password: "12345678", confirmPassword: "12345678" };

  it("accepts matching passwords", () => {
    expect(signupSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects mismatched passwords on confirmPassword", () => {
    const r = signupSchema.safeParse({ ...valid, confirmPassword: "x" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["confirmPassword"]);
  });

  it("rejects short passwords", () => {
    expect(
      signupSchema.safeParse({ ...valid, password: "1234567", confirmPassword: "1234567" }).success,
    ).toBe(false);
  });
});

describe("redirectSearchSchema", () => {
  it.each(["//evil.com", "https://evil.com", "evil"])("drops unsafe redirect %s", (redirect) => {
    expect(redirectSearchSchema.parse({ redirect }).redirect).toBeUndefined();
  });

  it("keeps same-origin path", () => {
    expect(redirectSearchSchema.parse({ redirect: "/students" }).redirect).toBe("/students");
  });
});

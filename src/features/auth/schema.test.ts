import { describe, expect, it } from "vitest";
import { emailLinkSearchSchema, newPasswordSchema, redirectSearchSchema } from "./schema";

describe("newPasswordSchema", () => {
  const valid = { password: "12345678", confirmPassword: "12345678" };

  it("accepts matching passwords", () => {
    expect(newPasswordSchema.safeParse(valid).success).toBe(true);
  });

  it("rejects mismatched passwords on confirmPassword", () => {
    const r = newPasswordSchema.safeParse({ ...valid, confirmPassword: "x" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["confirmPassword"]);
  });

  it("rejects short passwords", () => {
    expect(
      newPasswordSchema.safeParse({ password: "1234567", confirmPassword: "1234567" }).success,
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

describe("emailLinkSearchSchema", () => {
  it("keeps invite and recovery links", () => {
    expect(emailLinkSearchSchema.parse({ token_hash: "abc", type: "invite" })).toEqual({
      token_hash: "abc",
      type: "invite",
    });
  });

  it("drops other OTP types", () => {
    expect(
      emailLinkSearchSchema.parse({ token_hash: "abc", type: "email_change" }).type,
    ).toBeUndefined();
  });
});

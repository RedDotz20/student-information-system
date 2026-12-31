import { describe, expect, it } from "vitest";
import { emailLinkSearchSchema, newPasswordSchema, redirectSearchSchema } from "./schema";

describe("newPasswordSchema", () => {
  const valid = { password: "long enough 1", confirmPassword: "long enough 1" };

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
      newPasswordSchema.safeParse({ password: "12345678901", confirmPassword: "12345678901" })
        .success,
    ).toBe(false);
  });

  it.each([
    ["a".repeat(72), true],
    ["a".repeat(73), false],
    ["ñ".repeat(37), false], // 74 bytes
  ])("limits passwords to 72 bytes (%s)", (password, ok) => {
    expect(newPasswordSchema.safeParse({ password, confirmPassword: password }).success).toBe(ok);
  });
});

describe("redirectSearchSchema", () => {
  it.each(["//evil.com", "https://evil.com", "evil", "/\\evil.com", "/\t/evil.com"])(
    "drops unsafe redirect %s",
    (redirect) => {
      expect(redirectSearchSchema.parse({ redirect }).redirect).toBeUndefined();
    },
  );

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

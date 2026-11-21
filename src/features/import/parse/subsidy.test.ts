import { describe, expect, it } from "vitest";
import { parseSubsidy } from "./subsidy";

describe("parseSubsidy", () => {
  it.each([
    ["ESC-Private", 8, { subsidy: "esc", subsidy_status: "grantee", subsidy_origin: "private" }],
    ["ESC", 10, { subsidy: "esc", subsidy_status: "grantee", subsidy_origin: null }],
    ["not ESC", 7, { subsidy: "esc", subsidy_status: "not_qualified", subsidy_origin: null }],
    ["ESC-verify", 7, { subsidy: "esc", subsidy_status: "for_verification", subsidy_origin: null }],
    ["VMS-Public", 11, { subsidy: "shs_vp", subsidy_status: "grantee", subsidy_origin: "public" }],
    ["For QVR", 11, { subsidy: "shs_vp", subsidy_status: "qvr", subsidy_origin: null }],
    ["STEM-SHS-VP", 12, { subsidy: "shs_vp", subsidy_status: "grantee", subsidy_origin: null }],
    ["NOT VMS", 12, { subsidy: "shs_vp", subsidy_status: "not_qualified", subsidy_origin: null }],
  ])("%s", (cell, grade, expected) => expect(parseSubsidy(cell, grade).value).toEqual(expected));

  it("ignores remarks without a subsidy", () => {
    expect(parseSubsidy("SNED", 3)).toEqual({ value: null });
    expect(parseSubsidy(null, 3)).toEqual({ value: null });
  });

  it("flags a subsidy that does not fit the level", () => {
    expect(parseSubsidy("ESC-Sned", 4)).toMatchObject({ value: null, issue: expect.any(String) });
    expect(parseSubsidy("VMS", 9).value).toBeNull();
  });
});

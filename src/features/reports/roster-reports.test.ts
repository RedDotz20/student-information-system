import { describe, expect, it } from "vitest";
import type { EnrollmentWithRelations } from "@/features/enrollments/api";
import { rosterReports, rosterRows } from "./roster-reports";

const enrollment = (
  last: string,
  grade: number,
  extra: Partial<EnrollmentWithRelations> = {},
): EnrollmentWithRelations =>
  ({
    grade,
    status: "enrolled",
    subsidy: null,
    subsidy_status: null,
    subsidy_origin: null,
    subsidy_application_submitted: false,
    subsidy_encoded: false,
    lis_status: null,
    lis_remarks: null,
    remarks: null,
    student: {
      id: last,
      last_name: last,
      first_name: "A",
      middle_name: null,
      sex: null,
      lrn: null,
    },
    ...extra,
  }) as EnrollmentWithRelations;

const rows = [
  enrollment("DELTA", 8, { subsidy: "esc", subsidy_status: "grantee" }),
  enrollment("ALPHA", 8, { subsidy: "esc", subsidy_status: "not_qualified" }),
  enrollment("CANCEL", 7, { subsidy: "esc", subsidy_status: "grantee", status: "cancelled" }),
  enrollment("VOUCHER", 11, { subsidy: "shs_vp", subsidy_status: "qvr" }),
  enrollment("LIS", 3, { lis_status: "issue", lis_remarks: "No SF10" }),
  enrollment("OK", 3, { lis_status: "enrolled" }),
  enrollment("PENDING", 6, { status: "for_confirmation" }),
];

const names = (id: keyof typeof rosterReports) =>
  rosterRows(rosterReports[id], rows).map((e) => e.student?.last_name);

describe("roster reports", () => {
  it("lists active ESC learners by grade and surname", () => {
    expect(names("esc")).toEqual(["ALPHA", "DELTA"]);
  });
  it("lists voucher learners", () => {
    expect(names("shs-voucher")).toEqual(["VOUCHER"]);
  });
  it("lists only LIS problems", () => {
    expect(names("lis")).toEqual(["LIS"]);
  });
  it("lists learners for confirmation", () => {
    expect(names("for-confirmation")).toEqual(["PENDING"]);
  });
  it("formats subsidy columns", () => {
    const [alpha] = rosterRows(rosterReports.esc, rows);
    expect(rosterReports.esc.columns.map((c) => c.value(alpha))).toEqual([
      "Not qualified",
      "—",
      "No",
      "No",
    ]);
  });
});

import { describe, expect, it } from "vitest";
import type { StaffMember } from "@/features/personnel/api";
import { isPersonnelReportId, personnelGroups, personnelReports } from "./personnel-reports";

// Synthetic people only.
const member = (overrides: Partial<StaffMember>): StaffMember => ({
  id: crypto.randomUUID(),
  last_name: "REYES",
  first_name: "Ana",
  middle_name: null,
  category: "teaching",
  designation: null,
  teaching_load: null,
  degree: null,
  prc_license_no: null,
  is_licensed: false,
  average_working_days: null,
  email: null,
  mobile: null,
  address: null,
  date_of_birth: null,
  date_hired: null,
  employment_status: "active",
  remarks: null,
  created_at: "2026-11-21T00:00:00Z",
  updated_at: "2026-11-21T00:00:00Z",
  ...overrides,
});

describe("personnelGroups", () => {
  it("groups active personnel in workbook order, sorted by surname", () => {
    const groups = personnelGroups([
      member({ last_name: "ZAMORA" }),
      member({ last_name: "cruz" }),
      member({ last_name: "DIAZ", category: "administrative" }),
      member({ last_name: "GONE", employment_status: "resigned" }),
    ]);
    expect(groups.map((g) => [g.category, g.members.map((m) => m.last_name)])).toEqual([
      ["administrative", ["DIAZ"]],
      ["teaching", ["cruz", "ZAMORA"]],
    ]);
  });
});

describe("personnelReports", () => {
  it("falls back to the designation when there is no teaching load", () => {
    const load = personnelReports["personnel-profile"].columns[2];
    expect(load.value(member({ designation: "Principal" }))).toBe("Principal");
    expect(load.value(member({ teaching_load: "24 hrs", designation: "Adviser" }))).toBe("24 hrs");
  });

  it("recognizes report ids", () => {
    expect(isPersonnelReportId("memo-signature")).toBe(true);
    expect(isPersonnelReportId("toString")).toBe(false);
  });
});

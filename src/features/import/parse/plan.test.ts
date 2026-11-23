import { describe, expect, it } from "vitest";
import { buildImportPlan, toImportPayload } from "./plan";
import type { Sheet } from "./sheets";

// Synthetic data only: the real workbook holds minors' personal data and is never committed.
const header = [
  "No",
  "SURNAME",
  "FIRST NAME",
  "M-NAME",
  "NAME",
  "L",
  "G",
  "LRN",
  "REMARKS",
  "REG #",
  "DATE OF BIRTH",
  "CONTACT NO.",
  "ADDRESS",
  "FATHER",
  "OCCUPATION",
  "MOTHER",
  "OCCUPATION",
  "NEW/OLD",
  "PREVIOUS SCHOOL",
  "SUBMITTED DOCUMENT UPON ENROLMENT",
  "NEED TO SUBMIT",
];

const masterRow = (
  n: number,
  last: string,
  first: string,
  level: string,
  sex: string,
  lrn: string | null,
  extra: {
    remarks?: string;
    reg?: string;
    dob?: string | Date;
    type?: string;
    note?: string;
    submitted?: string;
    needed?: string;
  } = {},
) => [
  n,
  last,
  first,
  "Middle",
  null,
  level,
  sex,
  lrn,
  extra.remarks ?? null,
  extra.reg ?? null,
  extra.dob ?? "January 2, 2015",
  "0912-345-6789",
  "Somewhere",
  "N/A",
  null,
  "Mother Name",
  "Teacher",
  extra.type ?? null,
  null,
  extra.submitted ?? null,
  extra.needed ?? null,
  extra.note ?? null,
];

const master: Sheet = {
  sheet: "MASTER LIST SY 2026-2027",
  data: [
    ["SOME SCHOOL"],
    header,
    masterRow(1, "ALPHA", "Ana", "G1", "F", "100000000001", {
      reg: "001-2026",
      submitted: "PSA/SF9-XEROX",
      needed: "SF10-G6/BAPTISMAL",
    }),
    masterRow(2, "BRAVO", "Ben", "G1", "M", "100000000002", {
      remarks: "Reg.Sned",
      reg: "001-2026",
      type: "MEW",
    }),
    masterRow(3, "CHARLIE", "Cy", "G12", "M", "100000000003", { remarks: "ESC" }),
    masterRow(4, "DELTA", "Di", "G1", "F", "100000000001"),
    masterRow(5, "ECHO", "Ed", "K", "M", null, { note: "CANCELLED 06/15/2026" }),
    masterRow(6, "FOX", "Fe", "G9", "F", "100000000006", { dob: "not a date" }),
    masterRow(7, "GOLF", "Gil", "G7", "M", "100000000007", { remarks: "ESC-Private" }),
    masterRow(8, "HOTEL", "Hai", "G11", "F", "100000000008", { remarks: "VMS-Public" }),
  ],
};

const sectionList: Sheet = {
  sheet: "LEVEL-SECTION",
  data: [
    ["GRADE 1 - ST. CLARE"],
    ["Adviser: Ms. One"],
    ["Room No. 101"],
    ["TIME: 7:30-11:30"],
    ["MALE"],
    [1, "BRAVO, Ben, Middle", "G1", "M", 100000000002],
    ["FEMALE"],
    [1, "ALPHA, Ana, Middle", "G1", "F", "100000000001"],
    [2, "GHOST, Gina", "G1", "F", null],
    ["GRADE 12 - PHILEMON"],
    [1, "CHARLIE, Cy", "G12", "M", "100000000003", null, "STEM"],
    ["KINDER - HOPE"],
    [1, "ECHO, Ed", "K", "M", null],
    ["SNED - ST. BRIGETTE"],
    [1, "BRAVO, Ben", "G1", "M", null],
  ],
};

const summary: Sheet = {
  sheet: "SUMMARY-TOTAL OF ENROL",
  data: [
    ["LEVEL", "SECTION", "ROOM", "ADVISER", "TIME", "MALE", "FEMALE"],
    ["GRADE 1", "St. Clare", null, null, null, 1, 3],
    ["SNED", "G1-St. Brigette", "SNED Room", "Ms. Sned", null, 1, 0],
    ["GRADE 12", "Philemon", "201", "Mr. Twelve", null, 1, 0],
    [null, "STEM", null, null, null, 1, 0],
    [null, "TOTAL", null, null, null, 4, 3],
  ],
};

const confirmation: Sheet = {
  sheet: "list of students for confirmati",
  data: [
    ["LIST OF STUDENTS FOR CONFIRMATION"],
    ["MALE"],
    [1, "ALPHA, Ana, Middle", "G1", "F"],
    [2, "NOBODY, Ned", "G2", "M"],
  ],
};

const escGrantees: Sheet = {
  sheet: "ESC GRANTEES",
  data: [
    ["GRADE 7 - MT. SINAI"],
    ["MALE", null, null, null, null, null, null, "FOR ESC REQUIREMENTS"],
    [
      1,
      "GOLF, Gil, Middle",
      "G7",
      "M",
      100000000007,
      "ESC-Private",
      null,
      "PSA",
      "SF9",
      "ESC App",
      "ENCODED",
    ],
  ],
};

const plan = buildImportPlan(
  [master, sectionList, summary, confirmation, escGrantees],
  new Date(2026, 10, 21),
);
const byName = (last: string) => plan.students.find((s) => s.last_name === last);

describe("buildImportPlan", () => {
  it("finds the sheets by name", () => {
    expect(plan.sheetsFound).toEqual({
      masterList: master.sheet,
      sectionList: sectionList.sheet,
      summary: summary.sheet,
      confirmation: confirmation.sheet,
      escGrantees: escGrantees.sheet,
      lisIssues: null,
      newStudents: null,
      personnel: [],
    });
  });

  it("builds sections from the blocks and fills gaps from SUMMARY", () => {
    const names = plan.sections.map((s) => [s.name, s.grade, s.program]);
    expect(names).toEqual([
      ["St. Clare", 1, "regular"],
      ["Philemon", 12, "regular"],
      ["Hope", 0, "regular"],
      ["St. Brigette", null, "sned"],
    ]);
    const clare = plan.sections[0];
    expect(clare).toMatchObject({ adviser_name: "Ms. One", room: "101", schedule: "7:30-11:30" });
    expect(plan.sections[1]).toMatchObject({ adviser_name: "Mr. Twelve", room: "201" });
    expect(plan.sections[3].adviser_name).toBe("Ms. Sned");
  });

  it("places learners by LRN, then by name, including the SNED program", () => {
    expect(byName("ALPHA")?.section_key).toBe(plan.sections[0].key);
    expect(byName("BRAVO")).toMatchObject({
      section_key: plan.sections[0].key,
      sned_section_key: plan.sections[3].key,
      student_type: "new",
    });
    expect(byName("ECHO")?.section_key).toBe(plan.sections[2].key);
  });

  it("takes the SHS strand from the section list", () => {
    expect(byName("CHARLIE")?.strand).toBe("stem");
  });

  it("skips a duplicate LRN and a bad birth date", () => {
    expect(byName("DELTA")?.skip).toBe(true);
    expect(byName("DELTA")?.issues.map((i) => i.message)).toContain(
      "Same LRN as row 3; fix one of them in the workbook",
    );
    expect(byName("FOX")?.skip).toBe(true);
  });

  it("keeps the first registration number and blanks the duplicate", () => {
    expect(byName("ALPHA")?.registration_number).toBe("001-2026");
    expect(byName("BRAVO")?.registration_number).toBeNull();
  });

  it("reads submitted and missing documents", () => {
    const alpha = byName("ALPHA");
    expect(alpha?.documents).toEqual([
      {
        type: "psa_birth_certificate",
        status: "submitted",
        copy: null,
        for_grade: null,
        notes: null,
      },
      { type: "sf9", status: "submitted", copy: "photocopy", for_grade: null, notes: null },
      { type: "sf10", status: "missing", copy: null, for_grade: 6, notes: null },
    ]);
    expect(alpha?.issues.map((i) => i.message)).toContain(
      'Document "BAPTISMAL" not recognised; not imported',
    );
  });

  it("reads subsidies, ESC requirement flags and the confirmation list", () => {
    expect(byName("GOLF")).toMatchObject({
      subsidy: { subsidy: "esc", subsidy_status: "grantee", subsidy_origin: "private" },
      subsidy_application_submitted: true,
      subsidy_encoded: true,
    });
    expect(byName("HOTEL")?.subsidy).toEqual({
      subsidy: "shs_vp",
      subsidy_status: "grantee",
      subsidy_origin: "public",
    });
    expect(byName("ALPHA")?.for_confirmation).toBe(true);
    expect(plan.reconciliation.unmatchedListed).toEqual([
      { list: "For confirmation", name: "NOBODY, Ned", row: 4 },
    ]);
    const payload = toImportPayload(plan);
    expect(payload.students.find((s) => s.last_name === "ALPHA")?.enrollment.status).toBe(
      "for_confirmation",
    );
  });

  it("reads the cancellation note", () => {
    expect(byName("ECHO")?.cancelled_on).toBe("2026-06-15");
  });

  it("reports the gaps between the sheets", () => {
    const clare = plan.reconciliation.counts.find((c) => c.label === "St. Clare");
    // DELTA is skipped, so the master list places 2 in St. Clare; the list has 3; SUMMARY says 4.
    expect(clare).toMatchObject({ masterList: 2, sectionList: 3, summary: 4 });
    expect(plan.reconciliation.onlyOnSectionList).toEqual([
      { section: "GRADE 1 - ST. CLARE", name: "GHOST, Gina", row: 9 },
    ]);
    expect(plan.reconciliation.snedTaggedNotListed).toEqual([]);
    expect(plan.reconciliation.snedListedNotTagged).toEqual([]);
  });
});

describe("toImportPayload", () => {
  it("leaves out skipped rows and marks cancellations", () => {
    const payload = toImportPayload(plan);
    expect(payload.students.map((s) => s.last_name)).toEqual([
      "ALPHA",
      "BRAVO",
      "CHARLIE",
      "ECHO",
      "GOLF",
      "HOTEL",
    ]);
    const echo = payload.students[3];
    expect(echo.enrollment).toMatchObject({ status: "cancelled", cancelled_on: "2026-06-15" });
    expect(payload.students[0].father_name).toBeNull();
  });
});

describe("personnel sheets", () => {
  const sheet = (name: string, designation: string): Sheet => ({
    sheet: name,
    data: [
      ["TEACHERS"],
      ["NO", "SURNAME", "FIRST NAME", "MIDDLE NAME", "DESIGNATION"],
      [1, "REYES", "Ana", "M", designation],
    ],
  });

  it("merges the same person from every personnel sheet into the payload", () => {
    const withStaff = buildImportPlan(
      [master, sheet("MEMO SIGNATURE", "Adviser"), sheet("EMAIL LIST OF TEACHERS", "Teacher")],
      new Date(2026, 10, 21),
    );
    expect(withStaff.sheetsFound.personnel).toEqual(["EMAIL LIST OF TEACHERS", "MEMO SIGNATURE"]);
    expect(toImportPayload(withStaff).staff).toEqual([
      expect.objectContaining({ last_name: "REYES", designation: "Teacher" }),
    ]);
  });
});

describe("workbook edge cases", () => {
  const cancellation = "CANCELLATION OF ENROLMENT-07/08/2026";
  const sheets: Sheet[] = [
    {
      sheet: "MASTER LIST SY 2026-2027",
      data: [
        header,
        masterRow(1, "INDIA", "Ivy", "G8", "F", "200000000001", { remarks: "ESC-Private" }),
        masterRow(2, "JULIET", "Jo", "G11", "F", "200000000002", { remarks: "VMS-Private" }),
        masterRow(3, "KILO", "Kai", "G9", "M", "200000000003", {
          submitted: "PSA/SF9",
          needed: "SF10-G8",
        }),
        [null, cancellation],
        masterRow(1, "LIMA", "Lu", "K", "M", null, { note: cancellation }),
        masterRow(2, "MIKE", "Mo", "G11", "M", "200000000005"),
        [],
        masterRow(341, "NOVEMBER", "Nia", "G2", "F", "200000000006"),
      ],
    },
    {
      sheet: "LEVEL-SECTION",
      data: [
        ["GRADE 8 - JERUSALEM"],
        [
          1,
          "INDIA, Ivy",
          "G8",
          "F",
          200000000001,
          "ESC-Private",
          "complete",
          "PSA",
          "SF9",
          "ESC App",
          null,
          "ENCODED",
        ],
        ["GRADE 11 - TIMOTHY"],
        [1, "JULIET, Jo", "G11", "F", 200000000002, "VMS-Private", "STEM", "PSA", "SF9", "SHS App"],
      ],
    },
    {
      sheet: "LIS ISSUE",
      data: [
        ["LIS CONCERN"],
        ["No", "Learner", "L", "S", "LRN #", null, "LIS REMARKS"],
        [4, "KILO, Kai, Middle", "G9", "M", 200000000003, null, null, "NO SF10 SUBMITTED"],
        [5, "JULIET, Jo", "G11", "F", 200000000002, "SNED", "NOT YET ENROL IN LIS", "LIS DISABLE"],
        [2, "PAPA, Pia", "G9", "M", null, "ESC VERIFY"],
      ],
    },
    {
      sheet: "NEW STUDENTS-incomplete documen",
      data: [
        ["List of NEW Students"],
        header,
        masterRow(1, "KILO", "Kai", "G9", "M", "200000000003", { submitted: "PSA / SF9 / SF10" }),
        masterRow(2, "INDIA", "Ivy", "G8", "F", "200000000001"),
        masterRow(3, "OSCAR", "Oz", "G1", "M", null),
      ],
    },
  ];
  const edge = buildImportPlan(sheets, new Date(2026, 10, 21));
  const learner = (last: string) => edge.students.find((s) => s.last_name === last);

  it("cancels every learner under a cancellation heading, not only those with a note", () => {
    expect(edge.students.map((s) => s.last_name)).toEqual([
      "INDIA",
      "JULIET",
      "KILO",
      "LIMA",
      "MIKE",
      "NOVEMBER",
    ]);
    expect(learner("LIMA")).toMatchObject({ cancelled_on: "2026-07-08", skip: false });
    expect(learner("MIKE")).toMatchObject({ cancelled_on: "2026-07-08", skip: false });
    expect(learner("KILO")?.cancelled_on).toBeNull();
    // A blank row ends the block: a learner appended below it stays enrolled.
    expect(learner("NOVEMBER")?.cancelled_on).toBeNull();
  });

  it("takes ESC and voucher ticks from the section lists", () => {
    expect(learner("INDIA")).toMatchObject({
      subsidy_application_submitted: true,
      subsidy_encoded: true,
    });
    expect(learner("JULIET")).toMatchObject({
      subsidy_application_submitted: true,
      subsidy_encoded: false,
    });
    expect(learner("KILO")?.subsidy_application_submitted).toBe(false);
  });

  it("reads the LIS ISSUE sheet", () => {
    expect(edge.sheetsFound.lisIssues).toBe("LIS ISSUE");
    expect(learner("KILO")).toMatchObject({
      lis_status: "issue",
      lis_remarks: "NO SF10 SUBMITTED",
    });
    expect(learner("JULIET")).toMatchObject({
      lis_status: "not_enrolled",
      lis_remarks: "SNED / NOT YET ENROL IN LIS / LIS DISABLE",
    });
    expect(learner("INDIA")).toMatchObject({ lis_status: null, lis_remarks: null });
    expect(edge.reconciliation.unmatchedListed).toContainEqual({
      list: "LIS issues",
      name: "PAPA, Pia",
      row: 5,
    });
    expect(toImportPayload(edge).students[2].enrollment).toMatchObject({
      lis_status: "issue",
      lis_remarks: "NO SF10 SUBMITTED",
    });
  });

  it("reports where the NEW STUDENTS sheet disagrees with the master list", () => {
    expect(edge.sheetsFound.newStudents).toBe("NEW STUDENTS-incomplete documen");
    expect(edge.reconciliation.documentConflicts).toEqual([
      {
        name: "KILO, Kai",
        row: 3,
        problem:
          "master list row 4: submitted: PSA Birth Certificate, SF9 (Report Card); to submit: SF10 (Permanent Record) (Grade 8) — this sheet: submitted: PSA Birth Certificate, SF10 (Permanent Record), SF9 (Report Card); to submit: none",
      },
      { name: "OSCAR, Oz", row: 5, problem: "Not on the master list" },
    ]);
  });
});

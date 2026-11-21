import { describe, expect, it } from "vitest";
import { parseDocuments } from "./documents";

const short = (cell: string, status: "submitted" | "missing" = "submitted") =>
  parseDocuments(cell, status).documents.map((d) =>
    [d.type, d.copy, d.for_grade, d.notes].filter((x) => x !== null).join(" "),
  );

describe("parseDocuments", () => {
  it.each([
    ["PSA/SF9/GM / SF10", ["psa_birth_certificate", "sf9", "good_moral", "sf10"]],
    ["SF9-XEROX/PSA", ["sf9 photocopy", "psa_birth_certificate"]],
    ["PSA/SF9-ZEROXCOPY", ["psa_birth_certificate", "sf9 photocopy"]],
    ["BC/SF9/SF10-G6", ["psa_birth_certificate", "sf9", "sf10 6"]],
    ["PSA/SF9/SF10_G9", ["psa_birth_certificate", "sf9", "sf10 9"]],
    ["SF10 (10) ORIGINAL", ["sf10 original 10"]],
    ["SF10(G8)REPEATER", ["sf10 8 SF10(G8)REPEATER"]],
    ["PSA/SF10K", ["psa_birth_certificate", "sf10 0"]],
    ["PSA/KINDER REPORT CARD", ["psa_birth_certificate", "sf9 0"]],
    ["SF9-ORIG./SF10-G5", ["sf9 original", "sf10 5"]],
    ["PSA/DEVT ASSESSTMENT", ["psa_birth_certificate", "developmental_assessment"]],
    ["PSA/SF9/DEVELMENTAL ASST.", ["psa_birth_certificate", "sf9", "developmental_assessment"]],
    ["PSA/BEHAVIORAL REPORT/SF9", ["psa_birth_certificate", "behavioral_report", "sf9"]],
    ["XEROX DIPLOMA", ["diploma photocopy"]],
    ["FS10-G2", ["sf10 2"]],
    [
      "PSA XEROX/SF9-3RDQUAR./SF10",
      ["psa_birth_certificate photocopy", "sf9 SF9-3RDQUAR.", "sf10"],
    ],
  ])("%s", (cell, expected) => expect(short(cell)).toEqual(expected));

  it("treats 'no requirement submitted' and blanks as nothing", () => {
    expect(parseDocuments("NO REQUIREMENT SUBMITTED", "submitted").documents).toEqual([]);
    expect(parseDocuments(null, "submitted").documents).toEqual([]);
  });

  it("returns parts it cannot read", () => {
    expect(parseDocuments("PSA/BAPTISMAL", "missing")).toMatchObject({
      documents: [{ type: "psa_birth_certificate", status: "missing" }],
      unknown: ["BAPTISMAL"],
    });
  });
});

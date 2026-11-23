import { describe, expect, it } from "vitest";
import {
  nameKey,
  parseBirthDate,
  parseLevel,
  parseLrn,
  parseRegistrationNumber,
  parseStrand,
  parseStudentType,
  splitListName,
  text,
  titleCase,
} from "./normalize";

describe("text", () => {
  it("trims and collapses non-breaking spaces", () => {
    expect(text("  A  B  ")).toBe("A B");
    expect(text("   ")).toBeNull();
    expect(text(null)).toBeNull();
  });
});

describe("parseLevel", () => {
  it.each([
    ["N", -1],
    ["k", 0],
    ["G3 ", 3],
    ["G-7", 7],
    ["Grade 12", 12],
    ["G13", null],
    ["X", null],
  ])("%s -> %s", (input, expected) => expect(parseLevel(input)).toBe(expected));
});

describe("parseLrn", () => {
  it("accepts 12 digits as number or text with NBSP", () => {
    expect(parseLrn(123456789012).value).toBe("123456789012");
    expect(parseLrn("123456789012 ").value).toBe("123456789012");
  });
  it("rejects 11 and 13 digits with an issue", () => {
    expect(parseLrn("12345678901")).toMatchObject({ value: null, issue: expect.any(String) });
    expect(parseLrn("1234567890123")).toMatchObject({ value: null, issue: expect.any(String) });
  });
});

describe("parseRegistrationNumber", () => {
  it("keeps NNN-YYYY and rejects other forms", () => {
    expect(parseRegistrationNumber("036-2026").value).toBe("036-2026");
    expect(parseRegistrationNumber("2026-0001").value).toBeNull();
  });
});

describe("parseBirthDate", () => {
  it.each([
    [new Date(Date.UTC(2010, 2, 21)), "2010-03-21"],
    ["March 21, 2010", "2010-03-21"],
    ["Sept. 5, 2012", "2012-09-05"],
    ["Oct. 20. 2007", "2007-10-20"],
    ["3/21/2010", "2010-03-21"],
    ["2010-03-21", "2010-03-21"],
  ])("%s", (input, expected) => expect(parseBirthDate(input, 2026).value).toBe(expected));

  it("reports missing, impossible and future dates", () => {
    expect(parseBirthDate(null, 2026).issue).toMatch(/missing/);
    expect(parseBirthDate("February 30, 2010", 2026).value).toBeNull();
    expect(parseBirthDate("2030-01-01", 2026).value).toBeNull();
  });
});

describe("parseStudentType", () => {
  it("reads blanks as old and fixes NEW typos with a warning", () => {
    expect(parseStudentType(null)).toEqual({ value: "old" });
    expect(parseStudentType("new")).toEqual({ value: "new" });
    expect(parseStudentType("MEW")).toMatchObject({ value: "new", issue: expect.any(String) });
    expect(parseStudentType("BEW").value).toBe("new");
    expect(parseStudentType("Transferee").value).toBe("transferee");
  });
});

describe("names and strands", () => {
  it("splits list names", () => {
    expect(splitListName("DELA CRUZ, Juan, Santos")).toEqual({
      last_name: "DELA CRUZ",
      first_name: "Juan",
      middle_name: "Santos",
    });
  });
  it("matches names across accents and damaged characters", () => {
    expect(nameKey("Peña", "Ana")).toBe(nameKey("PE�A", "ana"));
  });
  it("finds a strand in free text", () => {
    expect(parseStrand("ABM / PSA COPY")).toBe("abm");
    expect(parseStrand("ESC")).toBeNull();
  });
  it("title-cases section names", () => {
    expect(titleCase("MT. SINAI")).toBe("Mt. Sinai");
  });
});

import { describe, expect, it } from "vitest";
import { nextSchoolYearName, schoolYearFormSchema } from "./schema";

const valid = { name: "2026-2027", start_date: "", end_date: "" };

describe("schoolYearFormSchema", () => {
  it("accepts consecutive years with optional dates", () => {
    expect(schoolYearFormSchema.safeParse(valid).success).toBe(true);
  });

  it.each(["2026-2028", "2026", "26-27", "2027-2026"])("rejects %s", (name) => {
    expect(schoolYearFormSchema.safeParse({ ...valid, name }).success).toBe(false);
  });

  it("rejects an end date before the start date", () => {
    const result = schoolYearFormSchema.safeParse({
      ...valid,
      start_date: "2026-08-01",
      end_date: "2026-06-01",
    });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(["end_date"]);
  });
});

describe("nextSchoolYearName", () => {
  it("advances both years", () => {
    expect(nextSchoolYearName("2026-2027")).toBe("2027-2028");
  });
});

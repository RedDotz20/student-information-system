import { describe, expect, it } from "vitest";
import { parseBackup } from "./api";

const valid = {
  format: "sis-backup",
  version: 1,
  exported_at: "2026-11-23T02:57:01.96707+00:00",
  school_profile: { name: "Test School" },
  tables: { students: [{ id: "a" }], grades: [] },
};

describe("parseBackup", () => {
  it("accepts a backup file", () => {
    expect(parseBackup(JSON.stringify(valid)).tables.students).toHaveLength(1);
  });

  it("rejects text that is not JSON", () => {
    expect(() => parseBackup("not json")).toThrow("not valid JSON");
  });

  it.each([
    ["another format", { ...valid, format: "other" }],
    ["a newer version", { ...valid, version: 2 }],
    ["tables that are not lists", { ...valid, tables: { students: {} } }],
    ["no tables", { ...valid, tables: undefined }],
  ])("rejects %s", (_, data) => {
    expect(() => parseBackup(JSON.stringify(data))).toThrow("not a backup from this system");
  });
});

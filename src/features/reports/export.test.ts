import { describe, expect, it } from "vitest";
import { excelDate, toSheetColumns } from "./export";

describe("toSheetColumns", () => {
  const [name, born, count] = toSheetColumns<{ name: string; born: string | null; n: number }>([
    { header: "Name", value: (r) => r.name, width: 30 },
    { header: "Born", value: (r) => excelDate(r.born) },
    { header: "No.", value: (_, i) => i + 1 },
  ]);

  it("makes bold headers and keeps widths", () => {
    expect(name.header).toEqual({ value: "Name", fontWeight: "bold" });
    expect(name.width).toBe(30);
  });

  it("writes dates as formatted date cells and blanks for missing values", () => {
    expect(born.cell({ name: "x", born: "2015-01-02", n: 0 }, 0)).toEqual({
      value: new Date(Date.UTC(2015, 0, 2)),
      format: "yyyy-mm-dd",
    });
    expect(born.cell({ name: "x", born: null, n: 0 }, 0)).toEqual({ value: undefined });
    expect(name.cell({ name: "—", born: null, n: 0 }, 0)).toEqual({ value: undefined });
  });

  it("passes the row index", () => {
    expect(count.cell({ name: "x", born: null, n: 0 }, 4)).toEqual({ value: 5 });
  });
});

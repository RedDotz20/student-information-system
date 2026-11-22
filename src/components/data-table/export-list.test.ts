import { describe, expect, it } from "vitest";
import type { Column } from "./data-table";
import { exportColumns, fetchAllPages } from "./export-list";

const rows = (n: number, start = 0) => Array.from({ length: n }, (_, i) => start + i);

describe("fetchAllPages", () => {
  it("keeps fetching full batches until the total is reached", async () => {
    const asked: number[] = [];
    const result = await fetchAllPages(async (page, size) => {
      asked.push(page);
      const from = (page - 1) * size;
      return { rows: rows(Math.min(size, 2500 - from), from), total: 2500 };
    });
    expect(asked).toEqual([1, 2, 3]);
    expect(result).toHaveLength(2500);
    expect(result.at(-1)).toBe(2499);
  });

  it("refuses very large exports", async () => {
    await expect(fetchAllPages(async () => ({ rows: rows(1000), total: 50_000 }))).rejects.toThrow(
      /Narrow the filters/,
    );
  });
});

describe("exportColumns", () => {
  it("keeps only columns with an export value", () => {
    const columns: Column<{ name: string }>[] = [
      { id: "name", header: "Name", cell: (r) => r.name, exportValue: (r) => r.name },
      { id: "actions", header: "Actions", cell: () => null },
    ];
    const out = exportColumns(columns);
    expect(out.map((c) => c.header)).toEqual(["Name"]);
    expect(out[0]?.value({ name: "Ana" }, 0)).toBe("Ana");
  });
});

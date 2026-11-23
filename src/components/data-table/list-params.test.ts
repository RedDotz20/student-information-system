import { describe, expect, it } from "vitest";
import { searchFilters } from "@/lib/supabase";
import { listSearchSchema, nextSort, pageCount, pageRange, parseSort } from "./list-params";

describe("listSearchSchema", () => {
  it("keeps valid params", () => {
    expect(listSearchSchema.parse({ q: " ana ", page: 3, size: 50, sort: "-last_name" })).toEqual({
      q: "ana",
      page: 3,
      size: 50,
      sort: "-last_name",
    });
  });

  it("drops invalid params instead of failing", () => {
    expect(listSearchSchema.parse({ page: 0, size: 30, sort: "name;drop" })).toEqual({});
  });
});

describe("parseSort", () => {
  const keys = ["name", "grade"] as const;
  const fallback = { key: "name", desc: false } as const;

  it("reads direction from a leading dash", () => {
    expect(parseSort("-grade", keys, fallback)).toEqual({ key: "grade", desc: true });
  });

  it("falls back on unknown or missing keys", () => {
    expect(parseSort("password", keys, fallback)).toBe(fallback);
    expect(parseSort(undefined, keys, fallback)).toBe(fallback);
  });
});

describe("nextSort", () => {
  it("flips the current column and starts others ascending", () => {
    expect(nextSort({ key: "name", desc: false }, "name")).toBe("-name");
    expect(nextSort({ key: "name", desc: true }, "name")).toBe("name");
    expect(nextSort({ key: "name", desc: true }, "grade")).toBe("grade");
  });
});

describe("paging", () => {
  it("maps a page to an inclusive range", () => {
    expect(pageRange(1, 25)).toEqual({ from: 0, to: 24 });
    expect(pageRange(3, 50)).toEqual({ from: 100, to: 149 });
  });

  it("always has at least one page", () => {
    expect(pageCount(0, 25)).toBe(1);
    expect(pageCount(51, 25)).toBe(3);
  });
});

describe("searchFilters", () => {
  it("builds one or-filter per word and strips filter syntax", () => {
    expect(searchFilters(' dela  "cruz", ', ["last_name", "lrn"])).toEqual([
      "last_name.ilike.%dela%,lrn.ilike.%dela%",
      "last_name.ilike.%cruz%,lrn.ilike.%cruz%",
    ]);
    expect(searchFilters("  ", ["last_name"])).toEqual([]);
  });
});

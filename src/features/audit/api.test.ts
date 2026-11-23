import { describe, expect, it } from "vitest";
import { changedFields } from "./api";

describe("changedFields", () => {
  it("lists only fields whose values differ, ignoring updated_at", () => {
    expect(
      changedFields({
        old_data: { id: "1", first_name: "Ana", grade: 4, updated_at: "a" },
        new_data: { id: "1", first_name: "Ann", grade: 4, updated_at: "b" },
      }),
    ).toEqual(["first_name"]);
  });

  it("compares arrays and nulls by value", () => {
    expect(
      changedFields({
        old_data: { docs: ["psa"], lrn: null },
        new_data: { docs: ["psa", "sf9"], lrn: null },
      }),
    ).toEqual(["docs"]);
  });

  it("treats missing or non-object data as empty", () => {
    expect(changedFields({ old_data: null, new_data: { a: 1 } })).toEqual(["a"]);
  });
});

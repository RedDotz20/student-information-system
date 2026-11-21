import { describe, expect, it } from "vitest";
import { adviserOptions } from "./schema";

// Synthetic people only.
const ana = {
  id: "a",
  first_name: "Ana",
  middle_name: "Mendoza",
  last_name: "Reyes",
  employment_status: "active",
};
const gil = {
  id: "g",
  first_name: "Gil",
  middle_name: null,
  last_name: "Gone",
  employment_status: "resigned",
};

describe("adviserOptions", () => {
  it("lists active personnel only", () => {
    expect(adviserOptions([ana, gil])).toEqual([{ id: "a", name: "Ana M. Reyes" }]);
  });

  it("keeps a resigned current adviser so the picker still shows them", () => {
    expect(adviserOptions([ana, gil], "g").map((o) => o.id)).toEqual(["a", "g"]);
  });
});

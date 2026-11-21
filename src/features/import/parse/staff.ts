import type { StaffCategory } from "@/features/personnel/schema";
import { type Cell, nameKey, parseBirthDate, text } from "./normalize";
import type { Row, Sheet } from "./sheets";

export type PlannedStaff = {
  last_name: string;
  first_name: string;
  middle_name: string | null;
  category: StaffCategory;
  designation: string | null;
  teaching_load: string | null;
  degree: string | null;
  prc_license_no: string | null;
  is_licensed: boolean;
  average_working_days: string | null;
  email: string | null;
  mobile: string | null;
  address: string | null;
  date_of_birth: string | null;
  date_hired: string | null;
  employment_status: "active" | "resigned";
};

type Heading = { category: StaffCategory | "office_or_maintenance"; resigned: boolean };

/** Group headings used across the three personnel sheets. */
function readHeading(value: string): Heading | null {
  const v = value.toUpperCase();
  // Headings are short ("OFFICE PERSONNEL / MAINTENANCE"); longer lines are sheet titles.
  if (v.split(/[^A-Z]+/).filter(Boolean).length > 4) return null;
  if (/RESIGNED/.test(v)) return { category: "teaching", resigned: true };
  if (/ADMINISTRAT|PRINCIPAL/.test(v)) return { category: "administrative", resigned: false };
  if (/PART\s*-?\s*TIME/.test(v)) return { category: "part_time", resigned: false };
  if (/OFFICE.*MAINTENANCE/.test(v)) return { category: "office_or_maintenance", resigned: false };
  if (/MAINTENANCE|GUARD/.test(v)) return { category: "maintenance", resigned: false };
  if (/NON[-\s]*TEACHING|OFFICE/.test(v)) return { category: "office", resigned: false };
  if (/^TEACH(ING|ERS)$/.test(v)) return { category: "teaching", resigned: false };
  return null;
}

type Columns = Partial<
  Record<
    | "degree"
    | "prc"
    | "load"
    | "days"
    | "email"
    | "mobile"
    | "address"
    | "dob"
    | "hired"
    | "designation"
    | "licensed",
    number
  >
>;

function findColumns(labels: string[]): Columns {
  const find = (test: (l: string) => boolean) => {
    const i = labels.findIndex(test);
    return i >= 0 ? i : undefined;
  };
  return {
    degree: find((l) => l.includes("degree")),
    prc: find((l) => l.startsWith("prc")),
    load: find((l) => l.includes("load")),
    days: find((l) => l.includes("working days")),
    email: find((l) => l.includes("gmail") || l.includes("email")),
    mobile: find((l) => l.includes("mobile")),
    address: find((l) => l.includes("address")),
    dob: find((l) => l.includes("birth")),
    hired: find((l) => l.startsWith("date of") && !l.includes("birth")),
    designation: find((l) => l.includes("designation")),
    licensed: find((l) => l.includes("license") && !l.startsWith("prc")),
  };
}

const isNameHeader = (row: Row) =>
  text(row[0])?.toUpperCase() === "NO" && /NAME/i.test(text(row[2]) ?? "");

const at = (row: Row, column: number | undefined): Cell =>
  column === undefined ? null : row[column];

const date = (cell: Cell, maxYear: number) => parseBirthDate(cell, maxYear).value;

/** One personnel sheet: name columns 1-3 under group headings such as "TEACHING". */
export function parsePersonnelSheet(sheet: Sheet, maxYear: number): PlannedStaff[] {
  const headerIndex = sheet.data.findIndex(isNameHeader);
  if (headerIndex < 0) return [];
  // Some sheets split the header over two rows ("ADMINISTRATIVE … Degree" above "NO … NAME").
  const above = sheet.data[headerIndex - 1] ?? [];
  const header = sheet.data[headerIndex];
  const labels = Array.from({ length: Math.max(above.length, header.length) }, (_, i) =>
    [text(above[i]), text(header[i])].filter(Boolean).join(" ").toLowerCase(),
  );
  const columns = findColumns(labels);
  let heading: Heading = readHeading(text(sheet.data[headerIndex - 1]?.[0]) ?? "") ?? {
    category: "teaching",
    resigned: false,
  };

  return sheet.data.slice(headerIndex + 1).flatMap((row): PlannedStaff[] => {
    const first = text(row[0]);
    const numbered = typeof row[0] === "number";
    if (!numbered) {
      const next = readHeading(first ?? text(row[1]) ?? "");
      if (next) {
        heading = next;
        return [];
      }
      // Rows under "Resigned" have no number.
      if (!(heading.resigned && first === null)) return [];
    }
    const last_name = text(row[1]);
    const first_name = text(row[2]);
    if (!last_name || !first_name) return [];

    const designation = text(at(row, columns.designation ?? columns.load));
    const email = text(at(row, columns.email));
    const category =
      heading.category === "office_or_maintenance"
        ? /MAINT|GUARD|DRIVER|UTILITY/i.test(designation ?? "")
          ? "maintenance"
          : "office"
        : heading.category;
    return [
      {
        last_name,
        first_name,
        middle_name: text(row[3]),
        category,
        designation,
        teaching_load: text(at(row, columns.load)),
        degree: text(at(row, columns.degree)),
        prc_license_no: text(at(row, columns.prc)),
        is_licensed: /\bLPT\b/i.test(text(at(row, columns.licensed)) ?? ""),
        average_working_days: text(at(row, columns.days)),
        email: email?.includes("@") ? email : null,
        mobile: text(at(row, columns.mobile)),
        address: text(at(row, columns.address)),
        date_of_birth: date(at(row, columns.dob), maxYear),
        date_hired: date(at(row, columns.hired), maxYear),
        employment_status: heading.resigned ? "resigned" : "active",
      },
    ];
  });
}

/**
 * Merge the same person across sheets by name. Earlier sheets win for each field, so pass the
 * most complete sheet (the email list) first. A "resigned" or "LPT" mark from any sheet sticks.
 */
export function mergePersonnel(lists: readonly PlannedStaff[][]): PlannedStaff[] {
  const merged = new Map<string, PlannedStaff>();
  for (const person of lists.flat()) {
    const key = nameKey(person.last_name, person.first_name);
    const existing = merged.get(key);
    if (!existing) {
      merged.set(key, { ...person });
      continue;
    }
    for (const [field, value] of Object.entries(person) as [keyof PlannedStaff, unknown][]) {
      if (existing[field] === null && value !== null) Object.assign(existing, { [field]: value });
    }
    existing.is_licensed ||= person.is_licensed;
    if (person.employment_status === "resigned") existing.employment_status = "resigned";
  }
  return [...merged.values()];
}

const middleKey = (person: PlannedStaff) => nameKey("", person.middle_name ?? "");

/**
 * Pairs from different sheets with the same surname whose first names differ, but which share a
 * middle name or where one first name contains the other ("Ma." vs "Maria Cristina"). Two people
 * listed on the same sheet are taken to be different people.
 */
export function possibleDuplicates(
  lists: readonly PlannedStaff[][],
): [PlannedStaff, PlannedStaff][] {
  const keyOf = (p: PlannedStaff) => nameKey(p.last_name, p.first_name);
  const onSheet = lists.map((list) => new Set(list.map(keyOf)));
  const people = mergePersonnel(lists);
  const pairs: [PlannedStaff, PlannedStaff][] = [];
  people.forEach((a, i) => {
    for (const b of people.slice(i + 1)) {
      const [ka, kb] = [keyOf(a), keyOf(b)];
      if (ka.split("|")[0] !== kb.split("|")[0]) continue;
      if (onSheet.some((keys) => keys.has(ka) && keys.has(kb))) continue;
      const [fa, fb] = [ka.split("|")[1], kb.split("|")[1]];
      const sameMiddle = a.middle_name !== null && middleKey(a) === middleKey(b);
      if (sameMiddle || fa.includes(fb) || fb.includes(fa)) pairs.push([a, b]);
    }
  });
  return pairs;
}

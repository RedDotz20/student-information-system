/** A cell as read from the workbook. */
export type Cell = string | number | boolean | Date | null | undefined;

/** Trimmed text with non-breaking spaces and runs of whitespace collapsed; null when blank. */
export function text(cell: Cell): string | null {
  if (cell === null || cell === undefined) return null;
  const value = (cell instanceof Date ? cell.toISOString().slice(0, 10) : String(cell))
    .replace(/[ \s]+/g, " ")
    .trim();
  return value === "" ? null : value;
}

/** Excel replaced Ñ/ñ with U+FFFD in some cells; those names need a manual fix. */
export const hasEncodingDamage = (value: string | null) => !!value && value.includes("�");

/** Level codes used by the registrar: N, K, G1-G12 (also "Grade 7", "G-7", lower case). */
export function parseLevel(cell: Cell): number | null {
  const value = text(cell)
    ?.toUpperCase()
    .replace(/[\s.-]/g, "");
  if (!value) return null;
  if (value === "N" || value === "NURSERY") return -1;
  if (value === "K" || value === "KINDER" || value === "KINDERGARTEN") return 0;
  const match = /^(?:G|GRADE)(\d{1,2})$/.exec(value);
  if (!match) return null;
  const grade = Number(match[1]);
  return grade >= 1 && grade <= 12 ? grade : null;
}

export type Parsed<T> = { value: T | null; issue?: string };

/** 12-digit Learner Reference Number. Numbers and text are both accepted. */
export function parseLrn(cell: Cell): Parsed<string> {
  const raw = text(cell);
  if (!raw) return { value: null };
  const digits = raw.replace(/\D/g, "");
  if (digits.length !== 12 || digits !== raw.replace(/\s/g, "")) {
    return { value: null, issue: `LRN "${raw}" is not 12 digits; left blank` };
  }
  return { value: digits };
}

/** Registration number in the registrar's NNN-YYYY format, e.g. 036-2026. */
export function parseRegistrationNumber(cell: Cell): Parsed<string> {
  const raw = text(cell);
  if (!raw) return { value: null };
  if (/^\d{3,4}-20\d{2}$/.test(raw)) return { value: raw };
  return {
    value: null,
    issue: `Registration no. "${raw}" is not in the NNN-YYYY format; left blank`,
  };
}

const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function isoDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  const valid =
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  if (!valid) return null;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Birth date from a date cell or text such as "March 21, 2010", "Sept. 5, 2012",
 * "3/21/2010" (month first) or "2010-03-21". Years outside 1950..`maxYear` are rejected.
 */
export function parseBirthDate(cell: Cell, maxYear: number): Parsed<string> {
  const raw = text(cell);
  if (!raw) return { value: null, issue: "Date of birth is missing" };
  let result: string | null = null;
  if (cell instanceof Date) {
    result = isoDate(cell.getUTCFullYear(), cell.getUTCMonth() + 1, cell.getUTCDate());
  } else {
    const named = /^([a-z]+)\.?\s+(\d{1,2})[.,]?\s+(\d{4})$/i.exec(raw);
    const slashed = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
    const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (named) {
      const month = months.indexOf(named[1].slice(0, 3).toLowerCase()) + 1;
      if (month > 0) result = isoDate(Number(named[3]), month, Number(named[2]));
    } else if (slashed) {
      result = isoDate(Number(slashed[3]), Number(slashed[1]), Number(slashed[2]));
    } else if (iso) {
      result = isoDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    }
  }
  const year = result ? Number(result.slice(0, 4)) : 0;
  if (!result || year < 1950 || year > maxYear) {
    return { value: null, issue: `Date of birth "${raw}" could not be read` };
  }
  return { value: result };
}

export function parseSex(cell: Cell): Parsed<"male" | "female"> {
  const raw = text(cell)?.toUpperCase();
  if (!raw) return { value: null, issue: "Sex is missing" };
  if (raw === "M" || raw === "MALE") return { value: "male" };
  if (raw === "F" || raw === "FEMALE") return { value: "female" };
  return { value: null, issue: `Sex "${raw}" is not M or F` };
}

/** NEW/OLD column. Blank means a returning (old) student. Fixes the MEW/BEW typos. */
export function parseStudentType(cell: Cell): Parsed<"new" | "old" | "transferee"> {
  const raw = text(cell)?.toUpperCase();
  if (!raw || raw === "OLD") return { value: "old" };
  if (raw === "NEW") return { value: "new" };
  if (raw.startsWith("TRANSFER")) return { value: "transferee" };
  if (/^[A-Z]EW$/.test(raw)) return { value: "new", issue: `NEW/OLD "${raw}" read as NEW` };
  return { value: "old", issue: `NEW/OLD "${raw}" not recognised; read as OLD` };
}

const strandPattern = /\b(STEM|ABM|HUMSS|GAS|TVL)\b/i;

/** SHS strand mentioned anywhere in a cell, e.g. "STEM", "ABM / PSA COPY". */
export function parseStrand(cell: Cell): "stem" | "abm" | "humss" | "gas" | "tvl" | null {
  const match = strandPattern.exec(text(cell) ?? "");
  return match ? (match[1].toLowerCase() as "stem" | "abm" | "humss" | "gas" | "tvl") : null;
}

/** The Remarks column marks SNED learners as "SNED", "Reg.Sned", "ESC-Sned", "Sned to reg." … */
export const mentionsSned = (cell: Cell) => /sned/i.test(text(cell) ?? "");

/** "SURNAME, First, Middle" (the middle part is optional) as used in the section lists. */
export function splitListName(cell: Cell) {
  const raw = text(cell);
  if (!raw) return null;
  const [last, first = "", ...rest] = raw.split(",").map((p) => p.trim());
  return { last_name: last, first_name: first, middle_name: rest.join(" ").trim() || null };
}

/** Key for matching the same learner across sheets by name. */
export function nameKey(lastName: string, firstName: string) {
  const clean = (s: string) =>
    s
      .replace(/�/g, "N") // damaged Ñ
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toUpperCase()
      .replace(/[^A-Z]/g, "");
  return `${clean(lastName)}|${clean(firstName)}`;
}

/** "Mt. Sinai" style title case for section names written in capitals. */
export function titleCase(value: string) {
  return value.toLowerCase().replace(/(^|[\s.(-])([a-z])/g, (_, sep, ch) => sep + ch.toUpperCase());
}

import { type ParsedDocument, parseDocuments } from "./documents";
import {
  type Cell,
  hasEncodingDamage,
  mentionsSned,
  parseBirthDate,
  parseLevel,
  parseLrn,
  parseRegistrationNumber,
  parseSex,
  parseStrand,
  parseStudentType,
  splitListName,
  text,
  titleCase,
} from "./normalize";
import { parseSubsidy, type Subsidy } from "./subsidy";

export type Row = readonly Cell[];
export type Sheet = { sheet: string; data: readonly Row[] };
export type Issue = { level: "error" | "warning"; message: string };

const blankish = (value: string | null) => (value && /^n\/?a$/i.test(value) ? null : value);

/* ------------------------------------------------------------------ master list */

export type MasterRow = {
  /** 1-based row number in the sheet, for messages. */
  row: number;
  last_name: string | null;
  first_name: string | null;
  middle_name: string | null;
  grade: number | null;
  sex: "male" | "female" | null;
  lrn: string | null;
  registration_number: string | null;
  date_of_birth: string | null;
  contact_number: string | null;
  address: string | null;
  father_name: string | null;
  father_occupation: string | null;
  mother_name: string | null;
  mother_occupation: string | null;
  previous_school: string | null;
  student_type: "new" | "old" | "transferee";
  /** The Remarks column as written (ESC/VMS/SNED notes). */
  remarks: string | null;
  sned: boolean;
  strand: "stem" | "abm" | "humss" | "gas" | "tvl" | null;
  cancelled_on: string | null;
  documents: ParsedDocument[];
  subsidy: Subsidy | null;
  issues: Issue[];
};

type Columns = Record<
  | "last"
  | "first"
  | "middle"
  | "level"
  | "sex"
  | "lrn"
  | "remarks"
  | "reg"
  | "dob"
  | "contact"
  | "address"
  | "father"
  | "mother"
  | "type"
  | "previous"
  | "submitted"
  | "needed",
  number
>;

function findColumns(header: Row): Columns | null {
  const labels = header.map((c) => text(c)?.toLowerCase() ?? "");
  const find = (test: (label: string) => boolean) => labels.findIndex(test);
  const columns: Columns = {
    last: find((l) => /^sur?m?name$|surname|last name/.test(l)),
    first: find((l) => l.startsWith("first")),
    middle: find((l) => /m-?name|middle/.test(l)),
    level: find((l) => l === "l" || l === "level" || l === "grade"),
    sex: find((l) => l === "g" || l === "sex" || l === "gender"),
    lrn: find((l) => l === "lrn"),
    remarks: find((l) => l === "remarks"),
    reg: find((l) => l.startsWith("reg")),
    dob: find((l) => l.includes("birth")),
    contact: find((l) => l.startsWith("contact")),
    address: find((l) => l.startsWith("address")),
    father: find((l) => l.startsWith("father")),
    mother: find((l) => l.startsWith("mother")),
    type: find((l) => l.replace(/\s/g, "") === "new/old"),
    previous: find((l) => l.startsWith("previous")),
    submitted: find((l) => l.startsWith("submitted")),
    needed: find((l) => l.startsWith("need")),
  };
  const required = ["last", "first", "level", "lrn"] as const;
  return required.every((k) => columns[k] >= 0) ? columns : null;
}

/** Header row: the first row naming both a surname column and LRN. */
export function findHeaderRow(data: readonly Row[]) {
  return data.findIndex((row) => findColumns(row) !== null);
}

const cancellationPattern = /cancel/i;

/** "CANCELLATION OF ENROLMENT-07/08/2026" → "2026-07-08", or null when there is no valid date. */
function cancellationDate(note: string): string | null {
  const match = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(note);
  if (!match) return null;
  // Philippine forms write month/day/year.
  const iso = `${match[3]}-${match[1].padStart(2, "0")}-${match[2].padStart(2, "0")}`;
  return Number.isNaN(Date.parse(iso)) ? null : iso;
}

const undatedCancellation = (note: string): Issue => ({
  level: "warning",
  message: `"${note}" has no date; enrollment kept as enrolled`,
});

function parseCancellation(cells: readonly Cell[], issues: Issue[]): string | null {
  const note = cells.map(text).find((v) => v && cancellationPattern.test(v));
  if (!note) return null;
  const date = cancellationDate(note);
  if (!date) issues.push(undatedCancellation(note));
  return date;
}

function cleanPhone(cell: Cell, issues: Issue[]) {
  const raw = text(cell);
  if (!raw) return null;
  const cleaned = raw
    .replace(/[^0-9+()\-\s]/g, "")
    .replace(/-{2,}/g, "-")
    .trim();
  if (/^[0-9+()\-\s]{7,20}$/.test(cleaned)) return cleaned;
  issues.push({ level: "warning", message: `Contact no. "${raw}" could not be read; left blank` });
  return null;
}

export function parseMasterList(sheet: Sheet, maxBirthYear: number): MasterRow[] {
  const headerIndex = findHeaderRow(sheet.data);
  if (headerIndex < 0) return [];
  const columns = findColumns(sheet.data[headerIndex]) as Columns;
  const lastHeader = sheet.data[headerIndex].reduce<number>(
    (last, cell, i) => (text(cell) ? i : last),
    0,
  );
  const at = (row: Row, column: number) => (column >= 0 ? row[column] : null);
  // A "CANCELLATION OF ENROLMENT-07/08/2026" line in the surname column heads a block of
  // cancelled learners; only some of them repeat the note on their own row. A blank row ends the
  // block, so learners appended later are not cancelled by mistake.
  let cancelledBlock: { note: string; date: string | null } | null = null;

  return sheet.data.slice(headerIndex + 1).flatMap((row, i): MasterRow[] => {
    const last = text(at(row, columns.last));
    const first = text(at(row, columns.first));
    if (!last && !first) {
      cancelledBlock = null;
      return [];
    }
    if (last && !first && cancellationPattern.test(last)) {
      cancelledBlock = { note: last, date: cancellationDate(last) };
      return [];
    }
    const issues: Issue[] = [];
    const take = <T>(parsed: { value: T | null; issue?: string }, level: Issue["level"]) => {
      if (parsed.issue) issues.push({ level, message: parsed.issue });
      return parsed.value;
    };

    if (!last || !first)
      issues.push({ level: "error", message: "Surname or first name is missing" });
    const middle = text(at(row, columns.middle));
    if ([last, first, middle].some(hasEncodingDamage)) {
      issues.push({
        level: "warning",
        message: "Name has a damaged character (likely Ñ); fix it after import",
      });
    }
    const grade = parseLevel(at(row, columns.level));
    if (grade === null) {
      issues.push({
        level: "error",
        message: `Level "${text(at(row, columns.level)) ?? ""}" is not N, K or G1-G12`,
      });
    }
    const remarks = text(at(row, columns.remarks));
    let cancelled_on = parseCancellation(row.slice(lastHeader + 1), issues);
    if (!cancelled_on && cancelledBlock) {
      cancelled_on = cancelledBlock.date;
      if (!cancelled_on) issues.push(undatedCancellation(cancelledBlock.note));
    }
    const submitted = parseDocuments(at(row, columns.submitted), "submitted");
    const needed = parseDocuments(at(row, columns.needed), "missing");
    for (const part of [...submitted.unknown, ...needed.unknown]) {
      issues.push({ level: "warning", message: `Document "${part}" not recognised; not imported` });
    }

    return [
      {
        row: headerIndex + i + 2,
        last_name: last,
        first_name: first,
        middle_name: middle,
        grade,
        sex: take(parseSex(at(row, columns.sex)), "warning"),
        lrn: take(parseLrn(at(row, columns.lrn)), "warning"),
        registration_number: take(parseRegistrationNumber(at(row, columns.reg)), "warning"),
        date_of_birth: take(parseBirthDate(at(row, columns.dob), maxBirthYear), "error"),
        contact_number: cleanPhone(at(row, columns.contact), issues),
        address: text(at(row, columns.address)),
        father_name: blankish(text(at(row, columns.father))),
        father_occupation: blankish(text(at(row, columns.father + 1))),
        mother_name: blankish(text(at(row, columns.mother))),
        mother_occupation: blankish(text(at(row, columns.mother + 1))),
        previous_school: text(at(row, columns.previous)),
        student_type: take(parseStudentType(at(row, columns.type)), "warning") ?? "old",
        remarks,
        sned: mentionsSned(remarks),
        strand: grade !== null && grade >= 11 ? parseStrand(remarks) : null,
        cancelled_on,
        documents: [...submitted.documents, ...needed.documents],
        subsidy: take(parseSubsidy(remarks, grade), "warning"),
        issues,
      },
    ];
  });
}

/* ------------------------------------------------------------------ section lists */

export type SectionBlock = {
  /** Row of the "GRADE 7 - MT. SINAI" heading. */
  row: number;
  heading: string;
  name: string;
  program: "regular" | "sned";
  grade: number | null;
  adviser_name: string | null;
  room: string | null;
  schedule: string | null;
  members: SectionMember[];
};

export type SectionMember = {
  row: number;
  last_name: string;
  first_name: string;
  middle_name: string | null;
  grade: number | null;
  lrn: string | null;
  strand: ReturnType<typeof parseStrand>;
  /** Every non-empty cell of the row, upper case, for the ESC / voucher requirement flags. */
  cells: string[];
};

const headingPattern = /^(NURSERY|KINDER(?:GARTEN)?|SNED|GRADE\s*\d{1,2})\s*-\s*(.+)$/i;

function headingGrade(level: string): number | null {
  const upper = level.toUpperCase();
  if (upper.startsWith("NURSERY")) return -1;
  if (upper.startsWith("KINDER")) return 0;
  if (upper === "SNED") return null;
  return parseLevel(upper.replace(/\s/g, ""));
}

const afterColon = (value: string) => text(value.replace(/^[^:]*:?/, "")) ?? null;

const upperCells = (row: Row) => row.map((c) => text(c)?.toUpperCase() ?? "").filter(Boolean);

/** The LEVEL-SECTION sheet: one block per section with adviser, room, time and learners. */
export function parseSectionBlocks(sheet: Sheet): SectionBlock[] {
  const blocks: SectionBlock[] = [];
  sheet.data.forEach((row, index) => {
    const first = text(row[0]);
    const current = blocks.at(-1);
    if (typeof row[0] === "number" && current) {
      const name = splitListName(row[1]);
      if (!name) return;
      current.members.push({
        row: index + 1,
        ...name,
        grade: parseLevel(row[2]),
        lrn: parseLrn(row[4]).value,
        strand: parseStrand(row[6]) ?? parseStrand(row[5]),
        cells: upperCells(row),
      });
      return;
    }
    if (!first) return;
    const heading = headingPattern.exec(first);
    if (heading) {
      const isSned = heading[1].toUpperCase() === "SNED";
      blocks.push({
        row: index + 1,
        heading: first,
        name: titleCase(heading[2].trim()),
        program: isSned ? "sned" : "regular",
        grade: headingGrade(heading[1]),
        adviser_name: null,
        room: null,
        schedule: null,
        members: [],
      });
      return;
    }
    if (!current) return;
    if (/^adviser/i.test(first)) current.adviser_name = afterColon(first);
    else if (/^room/i.test(first)) current.room = text(first.replace(/^room\s*no\.?/i, ""));
    else if (/^time/i.test(first)) current.schedule = afterColon(first);
  });
  return blocks;
}

/* ------------------------------------------------------------------ summary */

export type SummaryRow = {
  row: number;
  grade: number | null;
  program: "regular" | "sned";
  /** Section name for regular rows; for SNED rows, the SNED section name without the grade prefix. */
  name: string;
  room: string | null;
  adviser_name: string | null;
  schedule: string | null;
  male: number;
  female: number;
};

const count = (cell: Cell) => (typeof cell === "number" ? cell : Number(text(cell)) || 0);

/** SUMMARY-TOTAL OF ENROL: per-section counts as typed by the registrar. */
export function parseSummary(sheet: Sheet): SummaryRow[] {
  const header = sheet.data.findIndex(
    (row) => text(row[0])?.toUpperCase() === "LEVEL" && text(row[1])?.toUpperCase() === "SECTION",
  );
  if (header < 0) return [];
  const rows: SummaryRow[] = [];
  let lastGrade: number | null = null;
  for (const [i, row] of sheet.data.slice(header + 1).entries()) {
    const level = text(row[0])?.toUpperCase() ?? null;
    const section = text(row[1]);
    if (!section || section.toUpperCase() === "TOTAL") continue;
    if (!level) continue; // strand breakdown rows (ABM / HUMSS / STEM) under Grade 12
    const isSned = level === "SNED";
    // "G1-St. Britgette", "G-8 St. Brigette", "K-St. Brigette": the grade comes from the prefix.
    const snedMatch = /^(N|K|G\s*-?\s*\d{1,2})\s*-?\s*(.+)$/i.exec(section);
    const grade: number | null = isSned
      ? snedMatch
        ? parseLevel(snedMatch[1].replace(/[\s-]/g, ""))
        : lastGrade
      : headingGrade(level);
    if (!isSned) lastGrade = grade;
    rows.push({
      row: header + i + 2,
      grade,
      program: isSned ? "sned" : "regular",
      name: titleCase((isSned && snedMatch ? snedMatch[2] : section).trim()),
      room: text(row[2]),
      adviser_name: text(row[3]),
      schedule: text(row[4]),
      male: count(row[5]),
      female: count(row[6]),
    });
  }
  return rows;
}

/* ------------------------------------------------------------------ simple name lists */

export type ListedLearner = {
  row: number;
  last_name: string;
  first_name: string;
  lrn: string | null;
  /** Every non-empty cell of the row, upper case, for sheet-specific flags. */
  cells: string[];
  /** Non-empty cells after the LRN column, as written (remarks, contact numbers). */
  notes: string[];
};

/** Numbered rows with "SURNAME, First, Middle" in the second column (confirmation, ESC lists). */
export function parseNumberedList(sheet: Sheet): ListedLearner[] {
  return sheet.data.flatMap((row, index) => {
    if (typeof row[0] !== "number") return [];
    const name = splitListName(row[1]);
    if (!name?.first_name) return [];
    return [
      {
        row: index + 1,
        last_name: name.last_name,
        first_name: name.first_name,
        lrn: parseLrn(row[4]).value,
        cells: upperCells(row),
        notes: row
          .slice(5)
          .map(text)
          .filter((v) => v !== null),
      },
    ];
  });
}

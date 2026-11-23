import { documentTypes } from "@/features/documents/schema";
import { gradeLabel } from "@/lib/grade-levels";
import type { ParsedDocument } from "./documents";
import { nameKey } from "./normalize";
import {
  type Issue,
  type ListedLearner,
  type MasterRow,
  parseMasterList,
  parseNumberedList,
  parseSectionBlocks,
  parseSummary,
  type SectionBlock,
  type Sheet,
  type SummaryRow,
} from "./sheets";
import {
  mergePersonnel,
  type PlannedStaff,
  parsePersonnelSheet,
  possibleDuplicates,
} from "./staff";

export type PlannedSection = {
  key: string;
  name: string;
  grade: number | null;
  program: "regular" | "sned";
  room: string | null;
  adviser_name: string | null;
  schedule: string | null;
};

export type PlannedStudent = MasterRow & {
  section_key: string | null;
  sned_section_key: string | null;
  /** On the "for confirmation" list. */
  for_confirmation: boolean;
  subsidy_application_submitted: boolean;
  subsidy_encoded: boolean;
  /** From the LIS ISSUE sheet; null when the learner is not listed there. */
  lis_status: "issue" | "not_enrolled" | null;
  lis_remarks: string | null;
  /** Rows with an error are not imported. */
  skip: boolean;
};

export type CountCheck = {
  label: string;
  grade: number | null;
  masterList: number;
  sectionList: number | null;
  summary: number | null;
};

export type ImportPlan = {
  sheetsFound: {
    masterList: string | null;
    sectionList: string | null;
    summary: string | null;
    confirmation: string | null;
    escGrantees: string | null;
    lisIssues: string | null;
    newStudents: string | null;
    personnel: string[];
  };
  sections: PlannedSection[];
  students: PlannedStudent[];
  staff: PlannedStaff[];
  reconciliation: {
    counts: CountCheck[];
    /** Learners on a section list whose name/LRN is not on the master list. */
    onlyOnSectionList: { section: string; name: string; row: number }[];
    /** Master-list learners on no section list. */
    notOnSectionList: { name: string; row: number }[];
    snedTaggedNotListed: { name: string; row: number }[];
    snedListedNotTagged: { name: string; row: number }[];
    /** Names on the confirmation, ESC grantees or LIS list that match no master-list learner. */
    unmatchedListed: { list: string; name: string; row: number }[];
    /**
     * Learners whose documents on the NEW STUDENTS sheet differ from the master list, or who are
     * missing from it. Only the master list is imported, so the registrar must settle these.
     */
    documentConflicts: { name: string; row: number; problem: string }[];
    /** Personnel on different sheets who may be one person spelled two ways. */
    possibleDuplicateStaff: [string, string][];
  };
};

const sectionKey = (program: string, grade: number | null, name: string) =>
  `${program}|${program === "sned" ? "" : grade}|${name.toUpperCase().replace(/[^A-Z0-9]/g, "")}`;

const findSheet = (sheets: readonly Sheet[], pattern: RegExp) =>
  sheets.find((s) => pattern.test(s.sheet)) ?? null;

const displayName = (s: { last_name: string | null; first_name: string | null }) =>
  `${s.last_name ?? ""}, ${s.first_name ?? ""}`;

const documentName = (d: ParsedDocument) =>
  d.for_grade === null
    ? documentTypes[d.type]
    : `${documentTypes[d.type]} (${gradeLabel(d.for_grade)})`;

/** "submitted: …; to submit: …", ignoring copy and notes so spelling variants compare equal. */
function documentSummary(documents: readonly ParsedDocument[]) {
  const names = (status: ParsedDocument["status"]) =>
    documents
      .filter((d) => d.status === status)
      .map(documentName)
      .sort()
      .join(", ") || "none";
  return `submitted: ${names("submitted")}; to submit: ${names("missing")}`;
}

/** The NEW STUDENTS sheet repeats master-list rows; report where the two disagree. */
function documentConflicts(master: readonly MasterRow[], listed: readonly MasterRow[]) {
  const key = (r: MasterRow) =>
    r.last_name && r.first_name ? nameKey(r.last_name, r.first_name) : null;
  return listed.flatMap((l) => {
    const m =
      (l.lrn ? master.find((x) => x.lrn === l.lrn) : undefined) ??
      master.find((x) => key(x) !== null && key(x) === key(l));
    const name = displayName(l);
    if (!m) return [{ name, row: l.row, problem: "Not on the master list" }];
    const onMaster = documentSummary(m.documents);
    const onSheet = documentSummary(l.documents);
    return onMaster === onSheet
      ? []
      : [
          {
            name,
            row: l.row,
            problem: `master list row ${m.row}: ${onMaster} — this sheet: ${onSheet}`,
          },
        ];
  });
}

function planSections(blocks: SectionBlock[], summary: SummaryRow[]): PlannedSection[] {
  const sections = new Map<string, PlannedSection>();
  for (const b of blocks) {
    const key = sectionKey(b.program, b.grade, b.name);
    sections.set(key, {
      key,
      name: b.name,
      grade: b.program === "sned" ? null : b.grade,
      program: b.program,
      room: b.room,
      adviser_name: b.adviser_name,
      schedule: b.schedule,
    });
  }
  // SUMMARY fills gaps (e.g. the SNED block has no adviser) and adds sections with no block.
  const snedAdvisers = new Map<string, Set<string>>();
  for (const s of summary) {
    const key = sectionKey(s.program, s.grade, s.name);
    const existing = sections.get(key);
    if (s.program === "sned" && s.adviser_name) {
      const advisers = snedAdvisers.get(key) ?? new Set();
      advisers.add(s.adviser_name);
      snedAdvisers.set(key, advisers);
    }
    if (existing) {
      existing.room ??= s.room;
      existing.schedule ??= s.schedule;
      if (s.program === "regular") existing.adviser_name ??= s.adviser_name;
    } else {
      sections.set(key, {
        key,
        name: s.name,
        grade: s.program === "sned" ? null : s.grade,
        program: s.program,
        room: s.room,
        adviser_name: s.program === "regular" ? s.adviser_name : null,
        schedule: s.schedule,
      });
    }
  }
  for (const [key, advisers] of snedAdvisers) {
    const section = sections.get(key);
    if (section && !section.adviser_name) section.adviser_name = [...advisers].join(" / ");
  }
  return [...sections.values()];
}

/** Build everything the import will write, plus the checks the registrar should review. */
export function buildImportPlan(sheets: readonly Sheet[], today: Date): ImportPlan {
  const masterSheet = findSheet(sheets, /master\s*list/i);
  const sectionSheet = findSheet(sheets, /level.?section/i);
  const summarySheet = findSheet(sheets, /summary/i);
  const confirmationSheet = findSheet(sheets, /confirm/i);
  const escSheet = findSheet(sheets, /esc\s*grantee/i);
  const lisSheet = findSheet(sheets, /lis\s*issue/i);
  const newStudentsSheet = findSheet(sheets, /new\s*students/i);
  // The email list is the most complete, so it goes first when merging.
  const personnelSheets = [/email\s*list/i, /memo\s*signature/i, /recognition/i]
    .map((pattern) => findSheet(sheets, pattern))
    .filter((s) => s !== null);
  const staffLists = personnelSheets.map((s) => parsePersonnelSheet(s, today.getFullYear()));
  const staffName = (p: PlannedStaff) =>
    [p.last_name, p.first_name, p.middle_name].filter(Boolean).join(", ");

  const master = masterSheet ? parseMasterList(masterSheet, today.getFullYear()) : [];
  const blocks = sectionSheet ? parseSectionBlocks(sectionSheet) : [];
  const summary = summarySheet ? parseSummary(summarySheet) : [];
  const sections = planSections(blocks, summary);
  const confirmation = confirmationSheet ? parseNumberedList(confirmationSheet) : [];
  const escListed = escSheet ? parseNumberedList(escSheet) : [];
  const lisListed = lisSheet ? parseNumberedList(lisSheet) : [];
  const listedMatched = new Set<ListedLearner>();
  const findListed = (
    list: ListedLearner[],
    m: { lrn: string | null; last_name: string | null; first_name: string | null },
  ) => {
    const key = m.last_name && m.first_name ? nameKey(m.last_name, m.first_name) : null;
    const hit =
      (m.lrn ? list.find((l) => l.lrn === m.lrn) : undefined) ??
      (key ? list.find((l) => nameKey(l.last_name, l.first_name) === key) : undefined);
    if (hit) listedMatched.add(hit);
    return hit;
  };

  // Index section-list members by LRN and by name.
  type Placement = { block: SectionBlock; member: SectionBlock["members"][number] };
  const byLrn = new Map<string, Placement[]>();
  const byName = new Map<string, Placement[]>();
  for (const block of blocks) {
    for (const member of block.members) {
      const placement = { block, member };
      if (member.lrn) byLrn.set(member.lrn, [...(byLrn.get(member.lrn) ?? []), placement]);
      const key = nameKey(member.last_name, member.first_name);
      byName.set(key, [...(byName.get(key) ?? []), placement]);
    }
  }

  const seenLrn = new Map<string, number>();
  const seenReg = new Map<string, number>();
  const matched = new Set<SectionBlock["members"][number]>();

  const students: PlannedStudent[] = master.map((m) => {
    const issues: Issue[] = [...m.issues];
    let { lrn, registration_number } = m;

    if (lrn) {
      const first = seenLrn.get(lrn);
      if (first !== undefined) {
        issues.push({
          level: "error",
          message: `Same LRN as row ${first}; fix one of them in the workbook`,
        });
      } else seenLrn.set(lrn, m.row);
    }
    if (registration_number) {
      const first = seenReg.get(registration_number);
      if (first !== undefined) {
        issues.push({
          level: "warning",
          message: `Registration no. ${registration_number} is also on row ${first}; left blank here`,
        });
        registration_number = null;
      } else seenReg.set(registration_number, m.row);
    }

    // Section lists often omit the LRN (the SNED block always does), so also match by name,
    // but never onto a list entry that carries a different LRN.
    const byNameHits =
      m.last_name && m.first_name ? (byName.get(nameKey(m.last_name, m.first_name)) ?? []) : [];
    const placements = [
      ...new Set([
        ...((lrn && byLrn.get(lrn)) || []),
        ...byNameHits.filter((p) => !lrn || !p.member.lrn || p.member.lrn === lrn),
      ]),
    ];
    const listedLrn = lrn ? null : placements.find((p) => p.member.lrn)?.member.lrn;
    if (listedLrn && !seenLrn.has(listedLrn)) {
      seenLrn.set(listedLrn, m.row);
      lrn = listedLrn;
      issues.push({ level: "warning", message: `LRN ${listedLrn} taken from the section list` });
    }
    for (const p of placements) matched.add(p.member);
    const homeroom = placements.find((p) => p.block.program === "regular");
    const sned = placements.find((p) => p.block.program === "sned");

    let section_key: string | null = null;
    if (homeroom && homeroom.block.grade === m.grade) {
      section_key = sectionKey("regular", homeroom.block.grade, homeroom.block.name);
    } else if (homeroom) {
      issues.push({
        level: "warning",
        message: `Listed under ${homeroom.block.heading} but the master list says another level; no section assigned`,
      });
    }
    const strand = m.strand ?? homeroom?.member.strand ?? null;
    const esc = findListed(escListed, { ...m, lrn });
    const lis = findListed(lisListed, { ...m, lrn });
    // The ESC sheet covers Grade 7 only; the section lists carry the same ticks for every grade.
    const flags = [...(esc?.cells ?? []), ...(section_key ? (homeroom?.member.cells ?? []) : [])];
    const subsidy =
      m.subsidy ??
      (esc && m.grade !== null && m.grade >= 7 && m.grade <= 10
        ? { subsidy: "esc" as const, subsidy_status: "grantee" as const, subsidy_origin: null }
        : null);
    return {
      ...m,
      subsidy,
      for_confirmation: findListed(confirmation, { ...m, lrn }) !== undefined,
      subsidy_application_submitted: flags.some((c) => /^(ESC|SHS)\s*APP/.test(c)),
      subsidy_encoded: flags.includes("ENCODED"),
      lis_status: lis
        ? lis.cells.some((c) => /NOT\s*YET\s*ENROL/.test(c))
          ? "not_enrolled"
          : "issue"
        : null,
      lis_remarks: lis?.notes.join(" / ") || null,
      lrn,
      registration_number,
      strand: m.grade !== null && m.grade >= 11 ? strand : null,
      section_key,
      sned_section_key: sned ? sectionKey("sned", null, sned.block.name) : null,
      issues,
      skip: issues.some((i) => i.level === "error"),
    };
  });

  // Reconciliation
  const counts: CountCheck[] = sections.map((s) => {
    const block = blocks.find((b) => sectionKey(b.program, b.grade, b.name) === s.key);
    const summaryRows = summary.filter((r) => sectionKey(r.program, r.grade, r.name) === s.key);
    const assigned = students.filter(
      (st) => !st.skip && (s.program === "sned" ? st.sned_section_key : st.section_key) === s.key,
    );
    return {
      label: s.name,
      grade: s.grade,
      masterList: assigned.length,
      sectionList: block ? block.members.length : null,
      summary:
        summaryRows.length > 0 ? summaryRows.reduce((sum, r) => sum + r.male + r.female, 0) : null,
    };
  });

  const onlyOnSectionList = blocks.flatMap((b) =>
    b.members
      .filter((m) => !matched.has(m))
      .map((m) => ({ section: b.heading, name: displayName(m), row: m.row })),
  );

  return {
    sheetsFound: {
      masterList: masterSheet?.sheet ?? null,
      sectionList: sectionSheet?.sheet ?? null,
      summary: summarySheet?.sheet ?? null,
      confirmation: confirmationSheet?.sheet ?? null,
      escGrantees: escSheet?.sheet ?? null,
      lisIssues: lisSheet?.sheet ?? null,
      newStudents: newStudentsSheet?.sheet ?? null,
      personnel: personnelSheets.map((s) => s.sheet),
    },
    sections,
    students,
    staff: mergePersonnel(staffLists),
    reconciliation: {
      counts,
      onlyOnSectionList,
      notOnSectionList: students
        .filter((s) => !s.skip && !s.section_key && !s.sned_section_key)
        .map((s) => ({ name: displayName(s), row: s.row })),
      snedTaggedNotListed: students
        .filter((s) => s.sned && !s.sned_section_key)
        .map((s) => ({ name: displayName(s), row: s.row })),
      unmatchedListed: [
        ...confirmation.map((l) => ({ list: "For confirmation", l })),
        ...escListed.map((l) => ({ list: "ESC grantees", l })),
        ...lisListed.map((l) => ({ list: "LIS issues", l })),
      ]
        .filter(({ l }) => !listedMatched.has(l))
        .map(({ list, l }) => ({ list, name: displayName(l), row: l.row })),
      documentConflicts: newStudentsSheet
        ? documentConflicts(master, parseMasterList(newStudentsSheet, today.getFullYear()))
        : [],
      snedListedNotTagged: students
        .filter((s) => !s.sned && s.sned_section_key)
        .map((s) => ({ name: displayName(s), row: s.row })),
      possibleDuplicateStaff: possibleDuplicates(staffLists).map(([a, b]): [string, string] => [
        staffName(a),
        staffName(b),
      ]),
    },
  };
}

/** JSON sent to the import_school_year() database function. */
export function toImportPayload(plan: ImportPlan) {
  return {
    sections: plan.sections,
    staff: plan.staff,
    students: plan.students
      .filter((s) => !s.skip)
      .map((s) => ({
        row: s.row,
        last_name: s.last_name,
        first_name: s.first_name,
        middle_name: s.middle_name,
        sex: s.sex,
        lrn: s.lrn,
        date_of_birth: s.date_of_birth,
        contact_number: s.contact_number,
        address: s.address,
        father_name: s.father_name,
        father_occupation: s.father_occupation,
        mother_name: s.mother_name,
        mother_occupation: s.mother_occupation,
        previous_school: s.previous_school,
        documents: s.documents,
        enrollment: {
          grade: s.grade,
          section_key: s.section_key,
          sned_section_key: s.sned_section_key,
          strand: s.strand,
          registration_number: s.registration_number,
          student_type: s.student_type,
          status: s.cancelled_on
            ? "cancelled"
            : s.for_confirmation
              ? "for_confirmation"
              : "enrolled",
          cancelled_on: s.cancelled_on,
          remarks: s.remarks,
          subsidy: s.subsidy?.subsidy ?? null,
          subsidy_status: s.subsidy?.subsidy_status ?? null,
          subsidy_origin: s.subsidy?.subsidy_origin ?? null,
          subsidy_application_submitted: s.subsidy_application_submitted,
          subsidy_encoded: s.subsidy_encoded,
          lis_status: s.lis_status,
          lis_remarks: s.lis_remarks,
        },
      })),
  };
}

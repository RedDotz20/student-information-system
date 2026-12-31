import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { UnsavedChanges } from "@/components/unsaved-changes";
import { activeStatuses, listName, splitBySex } from "@/features/sections/class-list";
import { cn } from "@/lib/utils";
import type { GradeChange, RatingChange, SectionRecord, Subject } from "./api";
import { quartersOf } from "./compute";
import { useSaveAttendance, useSaveCoreValues, useSaveGrades } from "./queries";
import {
  coreValues,
  isRating,
  monthLabel,
  parseGradeCell,
  type Rating,
  ratings,
  schoolYearMonths,
} from "./schema";

type Learner = SectionRecord & { student: NonNullable<SectionRecord["student"]> };

/** Active learners, boys then girls, each by surname: the order of the registrar's class lists. */
export function orderedLearners(records: readonly SectionRecord[]): Learner[] {
  const { male, female, unspecified } = splitBySex(
    records.filter((r) => activeStatuses.includes(r.status)),
  );
  return [...male, ...female, ...unspecified];
}

/** Text drafts keyed by cell, compared with the saved values to find what changed. */
function useDrafts(saved: Map<string, string>) {
  const [drafts, setDrafts] = useState<Map<string, string>>(new Map());
  return {
    value: (key: string) => drafts.get(key) ?? saved.get(key) ?? "",
    set: (key: string, value: string) => setDrafts((d) => new Map(d).set(key, value)),
    changed: () => [...drafts].filter(([key, value]) => value !== (saved.get(key) ?? "")),
    clear: () => setDrafts(new Map()),
    dirty: [...drafts].some(([key, value]) => value !== (saved.get(key) ?? "")),
  };
}

const cellInput = "h-8 w-16 px-2 text-center tabular-nums";

const sheetErrorId = "sheet-error";
const rowHeader = "z-10 bg-card font-normal sm:sticky sm:left-0";

/** Enter moves down a column and Shift+Enter up, as in a spreadsheet. */
function moveInColumn(e: KeyboardEvent<HTMLTableElement>) {
  if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement)) return;
  const cell = e.target.closest<HTMLTableCellElement>("td");
  let row = cell?.parentElement;
  if (!cell) return;
  e.preventDefault();
  do {
    row = (e.shiftKey ? row?.previousElementSibling : row?.nextElementSibling) as typeof row;
    const input = row?.children[cell.cellIndex]?.querySelector<HTMLInputElement>("input:enabled");
    if (input) {
      input.focus();
      input.select();
      return;
    }
  } while (row);
}

/** After a refused save, puts focus on the first cell to fix. */
function useFocusInvalid(invalid: Set<string>) {
  const table = useRef<HTMLTableElement>(null);
  useEffect(() => {
    if (invalid.size === 0) return;
    table.current?.querySelector<HTMLElement>("[aria-invalid=true]:enabled")?.focus();
  }, [invalid]);
  return table;
}

function SaveBar({
  dirty,
  pending,
  error,
  onSave,
}: {
  dirty: boolean;
  pending: boolean;
  error?: string;
  onSave: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-3 border-t p-4">
      <UnsavedChanges dirty={dirty} />
      {error && (
        <p id={sheetErrorId} role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}
      {dirty && <span className="text-muted-foreground text-sm">Unsaved changes</span>}
      <Button onClick={onSave} disabled={!dirty || pending}>
        {pending ? "Saving…" : "Save"}
      </Button>
    </div>
  );
}

export function GradeSheet({
  records,
  subjects,
  quarter,
}: {
  records: readonly SectionRecord[];
  subjects: readonly Subject[];
  quarter: number;
}) {
  const learners = orderedLearners(records);
  // Grades go on subjects without components, taught in this quarter.
  const columns = subjects
    .filter((s) => !subjects.some((c) => c.parent_id === s.id))
    .filter((s) => quartersOf(s.semester).includes(quarter))
    .toSorted((a, b) => {
      // Components sit together under their learning area, in report-card order.
      const area = (s: Subject) => subjects.find((p) => p.id === s.parent_id) ?? s;
      const [pa, pb] = [area(a), area(b)];
      return (
        pa.sort_order - pb.sort_order ||
        pa.name.localeCompare(pb.name) ||
        a.sort_order - b.sort_order ||
        a.name.localeCompare(b.name)
      );
    });
  const parentName = (s: Subject) => subjects.find((p) => p.id === s.parent_id)?.name;
  const key = (eid: string, sid: string) => `${eid}|${sid}`;
  const saved = new Map(
    learners.flatMap((l) =>
      l.grades
        .filter((g) => g.quarter === quarter)
        .map((g) => [key(l.id, g.subject_id), String(g.grade)]),
    ),
  );
  const drafts = useDrafts(saved);
  const [invalid, setInvalid] = useState<Set<string>>(new Set());
  const table = useFocusInvalid(invalid);
  const save = useSaveGrades();

  if (columns.length === 0) {
    return (
      <p className="text-muted-foreground">
        No subjects for this grade and quarter. Add them under Subjects.
      </p>
    );
  }

  function onSave() {
    const changes: GradeChange[] = [];
    const bad = new Set<string>();
    for (const [cell, text] of drafts.changed()) {
      const parsed = parseGradeCell(text);
      const [enrollment_id, subject_id] = cell.split("|");
      if (parsed.ok) changes.push({ enrollment_id, subject_id, quarter, grade: parsed.grade });
      else bad.add(cell);
    }
    setInvalid(bad);
    if (bad.size > 0) return;
    save.mutate(changes, { onSuccess: drafts.clear });
  }

  return (
    <Card className="gap-0 py-0">
      <Table ref={table} onKeyDown={moveInColumn} aria-label={`Grades, quarter ${quarter}`}>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">No.</TableHead>
            <TableHead className={cn(rowHeader, "font-medium")}>Learner</TableHead>
            {columns.map((s) => (
              <TableHead key={s.id} className="text-center">
                {parentName(s) && (
                  <span className="block text-muted-foreground text-xs">{parentName(s)}</span>
                )}
                {s.name}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {learners.map((l, i) => (
            <TableRow key={l.id}>
              <TableCell className="tabular-nums">{i + 1}</TableCell>
              <TableHead scope="row" className={rowHeader}>
                {listName(l.student)}
              </TableHead>
              {columns.map((s) => {
                const cell = key(l.id, s.id);
                const takes = s.strand === null || s.strand === l.strand;
                return (
                  <TableCell key={s.id} className="text-center">
                    {takes ? (
                      <Input
                        inputMode="numeric"
                        maxLength={3}
                        className={cn(cellInput, "mx-auto")}
                        aria-label={`${listName(l.student)}, ${s.name}, quarter ${quarter}`}
                        aria-invalid={invalid.has(cell) || undefined}
                        aria-describedby={invalid.has(cell) ? sheetErrorId : undefined}
                        value={drafts.value(cell)}
                        onChange={(e) => drafts.set(cell, e.target.value)}
                      />
                    ) : (
                      <span className="text-muted-foreground" title="Not in this learner's strand">
                        —
                      </span>
                    )}
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <SaveBar
        dirty={drafts.dirty}
        pending={save.isPending}
        onSave={onSave}
        error={
          invalid.size > 0
            ? "Grades must be whole numbers from 60 to 100. Fix the highlighted cells."
            : undefined
        }
      />
    </Card>
  );
}

const wholeNumber = (text: string, max: number) => {
  const v = text.trim();
  if (v === "") return { ok: true as const, value: null };
  const n = Number(v);
  return /^\d{1,2}$/.test(v) && n <= max ? { ok: true as const, value: n } : { ok: false as const };
};

export function AttendanceSheet({
  records,
  schoolDays,
  schoolYear,
}: {
  records: readonly SectionRecord[];
  schoolDays: readonly { month: string; days: number }[];
  schoolYear: { id: string; name: string };
}) {
  const learners = orderedLearners(records);
  const months = schoolYearMonths(schoolYear.name);
  const savedDays = new Map(schoolDays.map((d) => [d.month, String(d.days)]));
  const savedPresent = new Map(
    learners.flatMap((l) =>
      l.attendance.map((a) => [`${l.id}|${a.month}`, String(a.days_present)]),
    ),
  );
  const days = useDrafts(savedDays);
  const present = useDrafts(savedPresent);
  const [invalid, setInvalid] = useState<Set<string>>(new Set());
  const table = useFocusInvalid(invalid);
  const save = useSaveAttendance();

  function onSave() {
    const bad = new Set<string>();
    const schoolDayChanges = days.changed().flatMap(([month, text]) => {
      const parsed = wholeNumber(text, 31);
      if (!parsed.ok) bad.add(month);
      return parsed.ok ? [{ month, days: parsed.value }] : [];
    });
    const presentChanges = present.changed().flatMap(([cell, text]) => {
      const [enrollment_id, month] = cell.split("|");
      const limit = Number(days.value(month) || 0);
      const parsed = wholeNumber(text, limit);
      if (!parsed.ok) bad.add(cell);
      return parsed.ok ? [{ enrollment_id, month, days_present: parsed.value }] : [];
    });
    setInvalid(bad);
    if (bad.size > 0) return;
    save.mutate(
      { schoolYearId: schoolYear.id, schoolDays: schoolDayChanges, present: presentChanges },
      {
        onSuccess: () => {
          days.clear();
          present.clear();
        },
      },
    );
  }

  return (
    <Card className="gap-0 py-0">
      <Table ref={table} onKeyDown={moveInColumn} aria-label="Attendance">
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">No.</TableHead>
            <TableHead className={cn(rowHeader, "font-medium")}>Learner</TableHead>
            {months.map((m) => (
              <TableHead key={m} className="text-center">
                {monthLabel(m)}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          <TableRow className="bg-muted/50 hover:bg-muted/50">
            <TableCell />
            <TableHead scope="row" className={cn(rowHeader, "bg-muted font-medium")}>
              School days (whole school)
            </TableHead>
            {months.map((m) => (
              <TableCell key={m}>
                <Input
                  inputMode="numeric"
                  maxLength={2}
                  className={cellInput}
                  aria-label={`School days in ${monthLabel(m)}`}
                  aria-invalid={invalid.has(m) || undefined}
                  aria-describedby={invalid.has(m) ? sheetErrorId : undefined}
                  value={days.value(m)}
                  onChange={(e) => days.set(m, e.target.value)}
                />
              </TableCell>
            ))}
          </TableRow>
          {learners.map((l, i) => (
            <TableRow key={l.id}>
              <TableCell className="tabular-nums">{i + 1}</TableCell>
              <TableHead scope="row" className={rowHeader}>
                {listName(l.student)}
              </TableHead>
              {months.map((m) => {
                const cell = `${l.id}|${m}`;
                return (
                  <TableCell key={m}>
                    <Input
                      inputMode="numeric"
                      maxLength={2}
                      className={cellInput}
                      disabled={!days.value(m)}
                      aria-label={`${listName(l.student)}, days present in ${monthLabel(m)}`}
                      aria-invalid={invalid.has(cell) || undefined}
                      aria-describedby={invalid.has(cell) ? sheetErrorId : undefined}
                      value={present.value(cell)}
                      onChange={(e) => present.set(cell, e.target.value)}
                    />
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <SaveBar
        dirty={days.dirty || present.dirty}
        pending={save.isPending}
        onSave={onSave}
        error={
          invalid.size > 0
            ? "Days must be whole numbers, and days present no more than the month's school days."
            : undefined
        }
      />
    </Card>
  );
}

const statements = coreValues.flatMap((v) => v.statements.map((s) => ({ ...s, value: v.value })));

export function CoreValuesSheet({
  records,
  quarter,
}: {
  records: readonly SectionRecord[];
  quarter: number;
}) {
  const learners = orderedLearners(records);
  const key = (eid: string, n: number) => `${eid}|${n}`;
  const saved = new Map(
    learners.flatMap((l) =>
      l.core_value_ratings
        .filter((r) => r.quarter === quarter)
        .map((r) => [key(l.id, r.statement), r.rating]),
    ),
  );
  const drafts = useDrafts(saved);
  const save = useSaveCoreValues();

  function onSave() {
    const changes: RatingChange[] = drafts.changed().map(([cell, text]) => {
      const [enrollment_id, n] = cell.split("|");
      return {
        enrollment_id,
        statement: Number(n),
        quarter,
        rating: isRating(text) ? (text as Rating) : null,
      };
    });
    save.mutate(changes, { onSuccess: drafts.clear });
  }

  return (
    <Card className="gap-0 py-0">
      <Table aria-label={`Core values, quarter ${quarter}`}>
        <TableHeader>
          <TableRow>
            <TableHead className="w-10">No.</TableHead>
            <TableHead className={cn(rowHeader, "font-medium")}>Learner</TableHead>
            {statements.map((s) => (
              <TableHead key={s.n} className="text-center">
                <abbr title={s.text} className="no-underline">
                  {s.value} {s.n}
                </abbr>
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {learners.map((l, i) => (
            <TableRow key={l.id}>
              <TableCell className="tabular-nums">{i + 1}</TableCell>
              <TableHead scope="row" className={rowHeader}>
                {listName(l.student)}
              </TableHead>
              {statements.map((s) => {
                const cell = key(l.id, s.n);
                return (
                  <TableCell key={s.n} className="text-center">
                    {/* A native select keeps a grid of learners × 7 statements light and keyboard-friendly. */}
                    <select
                      className="h-8 rounded-md border border-input bg-card px-1 text-sm outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring"
                      aria-label={`${listName(l.student)}, ${s.value}: ${s.text}`}
                      value={drafts.value(cell)}
                      onChange={(e) => drafts.set(cell, e.target.value)}
                    >
                      <option value="">—</option>
                      {Object.keys(ratings).map((r) => (
                        <option key={r} value={r}>
                          {r}
                        </option>
                      ))}
                    </select>
                  </TableCell>
                );
              })}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="grid gap-1 border-t p-4 text-muted-foreground text-sm">
        {statements.map((s) => (
          <p key={s.n}>
            <span className="font-medium text-foreground">
              {s.value} {s.n}:
            </span>{" "}
            {s.text}
          </p>
        ))}
        <p>
          {Object.entries(ratings)
            .map(([code, label]) => `${code} = ${label}`)
            .join(" · ")}
        </p>
      </div>
      <SaveBar dirty={drafts.dirty} pending={save.isPending} onSave={onSave} />
    </Card>
  );
}

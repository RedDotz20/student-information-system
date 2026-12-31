import { useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { useId, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { type ImportResult, readWorkbook } from "@/features/import/api";
import { type ImportPlan, toImportPayload } from "@/features/import/parse/plan";
import { useImportSchoolYear } from "@/features/import/queries";
import { currentSchoolYearQueryOptions } from "@/features/school-years/queries";
import { gradeLabel } from "@/lib/grade-levels";

export function ImportSection() {
  const { data: year } = useSuspenseQuery(currentSchoolYearQueryOptions());
  const fileId = useId();
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const importYear = useImportSchoolYear();

  async function onFile(file: File | undefined) {
    setPlan(null);
    setResult(null);
    setReadError(null);
    if (!file) return;
    setReading(true);
    try {
      const next = await readWorkbook(file, new Date());
      if (!next.sheetsFound.masterList)
        setReadError("No sheet named like “MASTER LIST” was found.");
      else setPlan(next);
    } catch (error) {
      setReadError(error instanceof Error ? error.message : "The file could not be read.");
    } finally {
      setReading(false);
    }
  }

  const payload = plan ? toImportPayload(plan) : null;

  return (
    <section className="grid gap-4">
      <div>
        <h2 className="font-semibold text-lg">Import workbook</h2>
        <p className="text-muted-foreground text-sm">
          {`Read the registrar's master list workbook into school year ${year.name}. Nothing is saved until you confirm.`}
        </p>
      </div>
      <div className="grid gap-6">
        <Card>
          <CardContent className="grid gap-2">
            <Label htmlFor={fileId}>Workbook (.xlsx)</Label>
            <Input
              id={fileId}
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              disabled={reading || importYear.isPending}
              onChange={(e) => void onFile(e.target.files?.[0])}
              aria-describedby={`${fileId}-help`}
            />
            <p id={`${fileId}-help`} className="text-muted-foreground text-sm">
              The file is read on this computer. Re-importing the same workbook updates students
              instead of adding them twice.
            </p>
            {reading && <p role="status">Reading workbook…</p>}
            {readError && (
              <p role="alert" className="text-destructive text-sm">
                {readError}
              </p>
            )}
          </CardContent>
        </Card>

        {plan && payload && (
          <>
            <Card>
              <CardHeader>
                <CardTitle as="h3">Ready to import</CardTitle>
                <CardDescription>
                  Sheets used:{" "}
                  {[
                    plan.sheetsFound.masterList,
                    plan.sheetsFound.sectionList,
                    plan.sheetsFound.summary,
                    plan.sheetsFound.confirmation,
                    plan.sheetsFound.escGrantees,
                    plan.sheetsFound.lisIssues,
                    plan.sheetsFound.newStudents,
                    ...plan.sheetsFound.personnel,
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </CardDescription>
              </CardHeader>
              <CardContent className="grid gap-4">
                <dl className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <Stat label="Learners to import" value={payload.students.length} />
                  <Stat
                    label="Rows skipped (errors)"
                    value={plan.students.length - payload.students.length}
                  />
                  <Stat
                    label="Rows with warnings"
                    value={plan.students.filter((s) => !s.skip && s.issues.length > 0).length}
                  />
                  <Stat label="Sections" value={plan.sections.length} />
                  <Stat label="Personnel" value={plan.staff.length} />
                </dl>
                {result ? (
                  <p role="status">
                    Done: {result.created} new and {result.updated} updated students,{" "}
                    {result.sections} sections, {result.staff} personnel.{" "}
                    <Link to="/enrollments" className="underline">
                      Open enrollment
                    </Link>
                  </p>
                ) : (
                  <div>
                    <Button
                      disabled={importYear.isPending || payload.students.length === 0}
                      onClick={() =>
                        importYear.mutate([year.id, payload], { onSuccess: setResult })
                      }
                    >
                      {importYear.isPending
                        ? "Importing…"
                        : `Import ${payload.students.length} learners into ${year.name}`}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>

            <IssuesTable plan={plan} />
            <Reconciliation plan={plan} />
          </>
        )}
      </div>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <dt className="text-muted-foreground text-sm">{label}</dt>
      <dd className="font-semibold text-2xl tabular-nums">{value}</dd>
    </div>
  );
}

function IssuesTable({ plan }: { plan: ImportPlan }) {
  const rows = plan.students.filter((s) => s.issues.length > 0);
  if (rows.length === 0) return null;
  return (
    <Card className="py-0">
      <CardHeader className="pt-6">
        <CardTitle as="h3">Rows to check</CardTitle>
        <CardDescription>
          Rows with an error are skipped. Fix them in the workbook and import again.
        </CardDescription>
      </CardHeader>
      <Table aria-label="Rows to check">
        <TableHeader>
          <TableRow>
            <TableHead className="w-16">Row</TableHead>
            <TableHead>Learner</TableHead>
            <TableHead>Level</TableHead>
            <TableHead>Issues</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((s) => (
            <TableRow key={s.row}>
              <TableCell className="tabular-nums">{s.row}</TableCell>
              <TableCell>
                {s.last_name}, {s.first_name}
              </TableCell>
              <TableCell>{s.grade === null ? "—" : gradeLabel(s.grade)}</TableCell>
              <TableCell>
                <ul className="grid gap-1">
                  {s.issues.map((issue) => (
                    <li key={issue.message} className="flex items-start gap-2">
                      <Badge variant={issue.level === "error" ? "destructive" : "secondary"}>
                        {issue.level === "error" ? "Skipped" : "Warning"}
                      </Badge>
                      <span className="whitespace-normal">{issue.message}</span>
                    </li>
                  ))}
                </ul>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Card>
  );
}

function Reconciliation({ plan }: { plan: ImportPlan }) {
  const { counts, onlyOnSectionList, notOnSectionList, snedTaggedNotListed, snedListedNotTagged } =
    plan.reconciliation;
  const lists = [
    {
      title: "On a section list but not on the master list (not imported)",
      items: onlyOnSectionList.map((x) => `${x.name} — ${x.section}`),
    },
    {
      title: "On the master list but in no section",
      items: notOnSectionList.map((x) => `Row ${x.row}: ${x.name}`),
    },
    {
      title: "Remarks say SNED but not on the SNED list",
      items: snedTaggedNotListed.map((x) => `Row ${x.row}: ${x.name}`),
    },
    {
      title: "On the SNED list but Remarks do not say SNED",
      items: snedListedNotTagged.map((x) => `Row ${x.row}: ${x.name}`),
    },
    {
      title: "On the confirmation, ESC grantees or LIS list but not on the master list",
      items: plan.reconciliation.unmatchedListed.map((x) => `${x.list}, row ${x.row}: ${x.name}`),
    },
    {
      title: "NEW STUDENTS sheet disagrees with the master list (the master list is imported)",
      items: plan.reconciliation.documentConflicts.map(
        (x) => `Row ${x.row}: ${x.name} — ${x.problem}`,
      ),
    },
    {
      title: "Personnel who may be one person spelled two ways (fix the spelling in the workbook)",
      items: plan.reconciliation.possibleDuplicateStaff.map(([a, b]) => `${a} / ${b}`),
    },
  ];
  return (
    <Card className="py-0">
      <CardHeader className="pt-6">
        <CardTitle as="h3">Reconciliation</CardTitle>
        <CardDescription>
          The master list is used as the source. Counts that differ between sheets are highlighted.
        </CardDescription>
      </CardHeader>
      <Table aria-label="Reconciliation">
        <TableHeader>
          <TableRow>
            <TableHead>Section</TableHead>
            <TableHead className="text-right">Master list</TableHead>
            <TableHead className="text-right">Section list</TableHead>
            <TableHead className="text-right">Summary</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {counts.map((c) => {
            const differs =
              (c.sectionList !== null && c.sectionList !== c.masterList) ||
              (c.summary !== null && c.summary !== c.masterList);
            return (
              <TableRow
                key={`${c.grade}-${c.label}`}
                className={differs ? "bg-destructive/5" : undefined}
              >
                <TableCell>
                  {c.grade === null ? "SNED" : gradeLabel(c.grade)} – {c.label}
                  {differs && <span className="sr-only"> (counts differ)</span>}
                </TableCell>
                <TableCell className="text-right tabular-nums">{c.masterList}</TableCell>
                <TableCell className="text-right tabular-nums">{c.sectionList ?? "—"}</TableCell>
                <TableCell className="text-right tabular-nums">{c.summary ?? "—"}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <CardContent className="grid gap-4 pb-6 sm:grid-cols-2">
        {lists.map((list) => (
          <section key={list.title}>
            <h4 className="font-medium text-sm">
              {list.title} ({list.items.length})
            </h4>
            {list.items.length > 0 && (
              <ul className="mt-1 list-disc pl-5 text-sm">
                {list.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </CardContent>
    </Card>
  );
}

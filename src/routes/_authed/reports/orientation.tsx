import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { enrollmentsQueryOptions } from "@/features/enrollments/queries";
import { ReportFooter, ReportHeader } from "@/features/school-profile/report-header";
import { currentSchoolYearQueryOptions } from "@/features/school-years/queries";
import { activeStatuses, listName, splitBySex } from "@/features/sections/class-list";
import { sectionsQueryOptions } from "@/features/sections/queries";
import { gradeLabel } from "@/lib/grade-levels";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_authed/reports/orientation")({
  loader: async ({ context }) => {
    const year = await context.queryClient.ensureQueryData(currentSchoolYearQueryOptions());
    await Promise.all([
      context.queryClient.ensureQueryData(sectionsQueryOptions(year.id)),
      context.queryClient.ensureQueryData(enrollmentsQueryOptions(year.id)),
    ]);
  },
  head: () => pageTitle("Orientation attendance"),
  component: OrientationPage,
});

/** Replaces the "Orientation Registration" sheet: one page per section with a signature column. */
function OrientationPage() {
  const { data: year } = useSuspenseQuery(currentSchoolYearQueryOptions());
  const { data: sections } = useSuspenseQuery(sectionsQueryOptions(year.id));
  const { data: enrollments } = useSuspenseQuery(enrollmentsQueryOptions(year.id));
  const active = enrollments.filter((e) => activeStatuses.includes(e.status));
  const classes = sections
    .filter((s) => s.program === "regular" && s.grade !== null)
    .toSorted((a, b) => (a.grade ?? 0) - (b.grade ?? 0) || a.name.localeCompare(b.name))
    .map((s) => ({ section: s, ...splitBySex(active.filter((e) => e.section_id === s.id)) }))
    .filter((c) => c.male.length + c.female.length + c.unspecified.length > 0);

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title="Orientation attendance"
          description={`Sign-in sheets for parents and learners, one page per section, SY ${year.name}.`}
          actions={
            <Button
              variant="outline"
              onClick={() => window.print()}
              disabled={classes.length === 0}
            >
              <Printer />
              Print
            </Button>
          }
        />
      </div>
      {classes.length === 0 && (
        <p className="text-muted-foreground">No learners are placed in a section yet.</p>
      )}
      <div className="grid gap-6">
        {classes.map(({ section, male, female, unspecified }) => (
          <section key={section.id} className="min-w-0 break-after-page">
            <ReportHeader title="Orientation attendance" subtitle={`SY ${year.name}`} />
            <Card className="py-0 print:border-0 print:shadow-none">
              <CardHeader className="pt-6 print:px-0">
                <CardTitle>
                  {gradeLabel(section.grade ?? 0)} – {section.name}
                </CardTitle>
                <p className="text-muted-foreground text-sm print:text-black">
                  Adviser: {section.adviser_name ?? "—"} · Room: {section.room ?? "—"} · Time:{" "}
                  {section.schedule ?? "—"}
                </p>
              </CardHeader>
              <Table aria-label="Orientation attendance">
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-10">No.</TableHead>
                    <TableHead>Name of learner</TableHead>
                    <TableHead className="w-1/3">Signature of parent / guardian</TableHead>
                  </TableRow>
                </TableHeader>
                {(
                  [
                    ["MALE", male],
                    ["FEMALE", female],
                    ["SEX NOT RECORDED", unspecified],
                  ] as const
                ).map(
                  ([heading, rows]) =>
                    rows.length > 0 && (
                      <TableBody key={heading}>
                        <TableRow className="hover:bg-transparent">
                          <TableHead colSpan={3} scope="colgroup">
                            {heading} ({rows.length})
                          </TableHead>
                        </TableRow>
                        {rows.map((e, i) => (
                          <TableRow key={e.id}>
                            <TableCell className="tabular-nums">{i + 1}</TableCell>
                            <TableCell>{listName(e.student)}</TableCell>
                            <TableCell className="h-10" />
                          </TableRow>
                        ))}
                      </TableBody>
                    ),
                )}
              </Table>
            </Card>
          </section>
        ))}
      </div>
      <ReportFooter />
    </>
  );
}

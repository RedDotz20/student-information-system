import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { Fragment } from "react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { statsQueryOptions } from "@/features/dashboard/queries";
import { summaryRows } from "@/features/dashboard/summary";
import { exportXlsx } from "@/features/reports/export";
import { ExportButton } from "@/features/reports/export-button";
import { ReportFooter, ReportHeader } from "@/features/school-profile/report-header";
import { currentSchoolYearQueryOptions } from "@/features/school-years/queries";
import { gradeLabel, strands } from "@/lib/grade-levels";

export const Route = createFileRoute("/_authed/")({
  loader: async ({ context }) => {
    const year = await context.queryClient.ensureQueryData(currentSchoolYearQueryOptions());
    await context.queryClient.ensureQueryData(statsQueryOptions(year.id));
  },
  component: Dashboard,
});

function Dashboard() {
  const { data: year } = useSuspenseQuery(currentSchoolYearQueryOptions());
  const { data: summary } = useSuspenseQuery(statsQueryOptions(year.id));

  const cards = [
    { label: "Enrolled learners", value: summary.totals.total },
    { label: "Male / female", value: `${summary.totals.male} / ${summary.totals.female}` },
    { label: "New students", value: summary.newStudents },
    { label: "SNED learners", value: summary.sned },
    { label: "For confirmation", value: summary.forConfirmation },
  ];

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`School year ${year.name}`}
        actions={
          <div className="flex gap-2 print:hidden">
            <ExportButton
              onExport={() =>
                exportXlsx(
                  `Summary of enrollment SY ${year.name}.xlsx`,
                  "Summary of enrollment",
                  summaryRows(summary, gradeLabel, (s) => strands[s as keyof typeof strands] ?? s),
                  [
                    { header: "Level", value: (r) => r.level, width: 12 },
                    { header: "Section", value: (r) => r.section, width: 24 },
                    { header: "Room", value: (r) => r.room, width: 8 },
                    { header: "Adviser", value: (r) => r.adviser, width: 28 },
                    { header: "Time", value: (r) => r.time, width: 14 },
                    { header: "Male", value: (r) => r.male, width: 8 },
                    { header: "Female", value: (r) => r.female, width: 8 },
                    { header: "Total", value: (r) => r.total, width: 8 },
                  ],
                )
              }
            />
            <Button variant="outline" onClick={() => window.print()}>
              <Printer />
              Print summary
            </Button>
          </div>
        }
      />
      <div className="mb-6 grid gap-4 sm:grid-cols-3 lg:grid-cols-5 print:hidden">
        {cards.map((c) => (
          <Card key={c.label}>
            <CardHeader>
              <CardTitle className="font-normal text-muted-foreground text-sm">{c.label}</CardTitle>
            </CardHeader>
            <CardContent className="font-semibold text-3xl tabular-nums">{c.value}</CardContent>
          </Card>
        ))}
      </div>
      {summary.missingSex > 0 && (
        <p className="mb-4 text-amber-700 text-sm dark:text-amber-400 print:hidden">
          {summary.missingSex} enrolled learner{summary.missingSex === 1 ? " has" : "s have"} no sex
          recorded and {summary.missingSex === 1 ? "is" : "are"} left out of the male/female counts.
        </p>
      )}

      <ReportHeader title="Summary of enrollment" subtitle={`SY ${year.name}`} />
      <Card className="py-0 print:border-0 print:shadow-none">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Level</TableHead>
              <TableHead>Section</TableHead>
              <TableHead>Room</TableHead>
              <TableHead>Adviser</TableHead>
              <TableHead>Time</TableHead>
              <TableHead className="text-right">Male</TableHead>
              <TableHead className="text-right">Female</TableHead>
              <TableHead className="text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {summary.byGrade.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                  No sections or enrollments for {year.name} yet.
                </TableCell>
              </TableRow>
            )}
            {summary.byGrade.map((g) => (
              <Fragment key={g.grade}>
                {g.sections.map((s, i) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-medium">
                      {i === 0 ? gradeLabel(g.grade) : ""}
                    </TableCell>
                    <TableCell>
                      <Link
                        to="/sections/$sectionId"
                        params={{ sectionId: s.id }}
                        className="hover:underline"
                      >
                        {s.name}
                      </Link>
                    </TableCell>
                    <TableCell>{s.room ?? "—"}</TableCell>
                    <TableCell>{s.adviser_name ?? "—"}</TableCell>
                    <TableCell className="whitespace-nowrap">{s.schedule ?? "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">{s.male}</TableCell>
                    <TableCell className="text-right tabular-nums">{s.female}</TableCell>
                    <TableCell className="text-right tabular-nums">{s.total}</TableCell>
                  </TableRow>
                ))}
                {(g.unassigned.total > 0 || g.sections.length === 0) && (
                  <TableRow>
                    <TableCell className="font-medium">
                      {g.sections.length === 0 ? gradeLabel(g.grade) : ""}
                    </TableCell>
                    <TableCell colSpan={4} className="text-amber-700 dark:text-amber-400">
                      No section assigned
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{g.unassigned.male}</TableCell>
                    <TableCell className="text-right tabular-nums">{g.unassigned.female}</TableCell>
                    <TableCell className="text-right tabular-nums">{g.unassigned.total}</TableCell>
                  </TableRow>
                )}
                {g.sned.total > 0 && (
                  <TableRow className="text-muted-foreground">
                    <TableCell />
                    <TableCell colSpan={4}>of whom in SNED</TableCell>
                    <TableCell className="text-right tabular-nums">{g.sned.male}</TableCell>
                    <TableCell className="text-right tabular-nums">{g.sned.female}</TableCell>
                    <TableCell className="text-right tabular-nums">{g.sned.total}</TableCell>
                  </TableRow>
                )}
              </Fragment>
            ))}
            {summary.strands.map((s) => (
              <TableRow key={s.strand} className="text-muted-foreground">
                <TableCell />
                <TableCell colSpan={4}>
                  SHS strand: {strands[s.strand as keyof typeof strands] ?? s.strand}
                </TableCell>
                <TableCell className="text-right tabular-nums">{s.male}</TableCell>
                <TableCell className="text-right tabular-nums">{s.female}</TableCell>
                <TableCell className="text-right tabular-nums">{s.total}</TableCell>
              </TableRow>
            ))}
          </TableBody>
          <TableFooter>
            <TableRow>
              <TableCell colSpan={5}>Total</TableCell>
              <TableCell className="text-right tabular-nums">{summary.totals.male}</TableCell>
              <TableCell className="text-right tabular-nums">{summary.totals.female}</TableCell>
              <TableCell className="text-right tabular-nums">{summary.totals.total}</TableCell>
            </TableRow>
          </TableFooter>
        </Table>
      </Card>
      <ReportFooter />
    </>
  );
}

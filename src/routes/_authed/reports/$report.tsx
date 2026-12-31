import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { enrollmentsQueryOptions } from "@/features/enrollments/queries";
import { exportXlsx } from "@/features/reports/export";
import { ExportButton } from "@/features/reports/export-button";
import { isRosterReportId, rosterReports, rosterRows } from "@/features/reports/roster-reports";
import { ReportFooter, ReportHeader } from "@/features/school-profile/report-header";
import { currentSchoolYearQueryOptions } from "@/features/school-years/queries";
import { listName } from "@/features/sections/class-list";
import { gradeLabel } from "@/lib/grade-levels";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_authed/reports/$report")({
  loader: async ({ context, params }) => {
    if (!isRosterReportId(params.report)) throw notFound();
    const year = await context.queryClient.ensureQueryData(currentSchoolYearQueryOptions());
    await context.queryClient.ensureQueryData(enrollmentsQueryOptions(year.id));
  },
  head: ({ params }) =>
    pageTitle(isRosterReportId(params.report) ? rosterReports[params.report].title : "Report"),
  component: RosterReportPage,
});

function RosterReportPage() {
  const { report: id } = Route.useParams();
  const { data: year } = useSuspenseQuery(currentSchoolYearQueryOptions());
  const { data: enrollments } = useSuspenseQuery(enrollmentsQueryOptions(year.id));
  if (!isRosterReportId(id)) return null;
  const report = rosterReports[id];
  const rows = rosterRows(report, enrollments);

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={report.title}
          description={`${report.description} ${rows.length} learner${rows.length === 1 ? "" : "s"}, SY ${year.name}.`}
          actions={
            <>
              <ExportButton
                disabled={rows.length === 0}
                onExport={() =>
                  exportXlsx(`${report.title} SY ${year.name}.xlsx`, report.title, rows, [
                    { header: "No.", value: (_, i) => i + 1, width: 5 },
                    {
                      header: "Learner",
                      value: (e) => (e.student ? listName(e.student) : null),
                      width: 36,
                    },
                    { header: "LRN", value: (e) => e.student?.lrn ?? null, width: 15 },
                    { header: "Grade", value: (e) => gradeLabel(e.grade), width: 10 },
                    { header: "Section", value: (e) => e.section?.name ?? null, width: 18 },
                    ...report.columns.map((c) => ({ header: c.header, value: c.value, width: 18 })),
                  ])
                }
              />
              <Button variant="outline" onClick={() => window.print()} disabled={rows.length === 0}>
                <Printer />
                Print
              </Button>
            </>
          }
        />
      </div>
      <ReportHeader title={report.title} subtitle={`SY ${year.name}`} />
      {rows.length === 0 ? (
        <p className="text-muted-foreground">No learners to list.</p>
      ) : (
        <Card className="py-0 print:border-0 print:shadow-none">
          <Table aria-label={report.title}>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">No.</TableHead>
                <TableHead>Learner</TableHead>
                <TableHead>Grade</TableHead>
                <TableHead>Section</TableHead>
                {report.columns.map((c) => (
                  <TableHead key={c.header}>{c.header}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((e, i) => (
                <TableRow key={e.id}>
                  <TableCell className="tabular-nums">{i + 1}</TableCell>
                  <TableCell>
                    {e.student ? (
                      <Link
                        to="/students/$studentId"
                        params={{ studentId: e.student.id }}
                        className="hover:underline"
                      >
                        {listName(e.student)}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{gradeLabel(e.grade)}</TableCell>
                  <TableCell>{e.section?.name ?? "—"}</TableCell>
                  {report.columns.map((c) => (
                    <TableCell key={c.header} className="whitespace-normal">
                      {c.value(e)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
      <ReportFooter />
    </>
  );
}

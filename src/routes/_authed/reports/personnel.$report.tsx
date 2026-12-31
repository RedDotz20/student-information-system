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
import { personnelQueryOptions } from "@/features/personnel/queries";
import { exportXlsx } from "@/features/reports/export";
import { ExportButton } from "@/features/reports/export-button";
import {
  isPersonnelReportId,
  personnelGroups,
  personnelReports,
} from "@/features/reports/personnel-reports";
import { ReportFooter, ReportHeader } from "@/features/school-profile/report-header";
import { listName } from "@/features/sections/class-list";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_authed/reports/personnel/$report")({
  loader: async ({ context, params }) => {
    if (!isPersonnelReportId(params.report)) throw notFound();
    await context.queryClient.ensureQueryData(personnelQueryOptions());
  },
  head: ({ params }) =>
    pageTitle(
      isPersonnelReportId(params.report) ? personnelReports[params.report].title : "Report",
    ),
  component: PersonnelReportPage,
});

function PersonnelReportPage() {
  const { report: id } = Route.useParams();
  const { data: members } = useSuspenseQuery(personnelQueryOptions());
  if (!isPersonnelReportId(id)) return null;
  const report = personnelReports[id];
  const groups = personnelGroups(members);
  const total = groups.reduce((n, g) => n + g.members.length, 0);

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={report.title}
          description={`${report.description} ${total} personnel.`}
          actions={
            <>
              <ExportButton
                disabled={total === 0}
                onExport={() =>
                  exportXlsx(
                    `${report.title}.xlsx`,
                    report.title,
                    groups.flatMap((g) =>
                      g.members.map((m, i) => ({ group: g.label, no: i + 1, m })),
                    ),
                    [
                      { header: "Group", value: (r) => r.group, width: 22 },
                      { header: "No.", value: (r) => r.no, width: 5 },
                      { header: "Name", value: (r) => listName(r.m), width: 36 },
                      ...report.columns.map((c) => ({
                        header: c.header,
                        value: (r: { m: (typeof members)[number] }) => c.value(r.m),
                        width: 24,
                      })),
                    ],
                  )
                }
              />
              <Button variant="outline" onClick={() => window.print()} disabled={total === 0}>
                <Printer />
                Print
              </Button>
            </>
          }
        />
      </div>
      <ReportHeader title={report.title} />
      {total === 0 ? (
        <p className="text-muted-foreground">No active personnel to list.</p>
      ) : (
        <Card className="py-0 print:border-0 print:shadow-none">
          <Table aria-label={report.title}>
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">No.</TableHead>
                <TableHead>Name</TableHead>
                {report.columns.map((c) => (
                  <TableHead key={c.header} className={"wide" in c ? "w-1/4" : undefined}>
                    {c.header}
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            {groups.map((group) => (
              <TableBody key={group.category}>
                <TableRow className="hover:bg-transparent">
                  <TableHead colSpan={report.columns.length + 2} scope="colgroup">
                    {group.label}
                  </TableHead>
                </TableRow>
                {group.members.map((m, i) => (
                  <TableRow key={m.id}>
                    <TableCell className="tabular-nums">{i + 1}</TableCell>
                    <TableCell>
                      <Link
                        to="/personnel/$staffId"
                        params={{ staffId: m.id }}
                        className="hover:underline"
                      >
                        {listName(m)}
                      </Link>
                    </TableCell>
                    {report.columns.map((c) => (
                      <TableCell key={c.header} className="h-10 whitespace-normal">
                        {c.value(m)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            ))}
          </Table>
        </Card>
      )}
      <ReportFooter />
    </>
  );
}

import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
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
import { exportXlsx } from "@/features/reports/export";
import { ExportButton } from "@/features/reports/export-button";
import {
  masterListColumns,
  masterListQueryOptions,
  sortMasterList,
} from "@/features/reports/master-list";
import { ReportFooter, ReportHeader } from "@/features/school-profile/report-header";
import { currentSchoolYearQueryOptions } from "@/features/school-years/queries";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_authed/reports/master-list")({
  loader: async ({ context }) => {
    const year = await context.queryClient.ensureQueryData(currentSchoolYearQueryOptions());
    await context.queryClient.ensureQueryData(masterListQueryOptions(year.id));
  },
  head: () => pageTitle("Master list"),
  component: MasterListPage,
});

const onScreen = masterListColumns.filter((c) => c.onScreen);

function MasterListPage() {
  const { data: year } = useSuspenseQuery(currentSchoolYearQueryOptions());
  const { data } = useSuspenseQuery(masterListQueryOptions(year.id));
  const rows = sortMasterList(data);
  const title = `Master list of students SY ${year.name}`;

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title="Master list"
          description={`Every learner enrolled in SY ${year.name}, ${rows.length} in all. The export has every column, including contact details and parents.`}
          actions={
            <>
              <ExportButton
                disabled={rows.length === 0}
                onExport={() => exportXlsx(`${title}.xlsx`, "Master list", rows, masterListColumns)}
              />
              <Button variant="outline" onClick={() => window.print()} disabled={rows.length === 0}>
                <Printer />
                Print
              </Button>
            </>
          }
        />
      </div>
      <ReportHeader title="Master list of students" subtitle={`SY ${year.name}`} />
      {rows.length === 0 ? (
        <p className="text-muted-foreground">No learners enrolled yet.</p>
      ) : (
        <Card className="py-0 print:border-0 print:shadow-none">
          <Table aria-label="Master list of students">
            <TableHeader>
              <TableRow>
                {onScreen.map((c) => (
                  <TableHead key={c.header}>{c.header}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r, i) => (
                <TableRow key={r.id}>
                  {onScreen.map((c) => (
                    <TableCell key={c.header} className="tabular-nums">
                      {String(c.value(r, i) ?? "—")}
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

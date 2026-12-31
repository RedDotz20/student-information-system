import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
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
import { groupMissingByLearner } from "@/features/documents/missing";
import { missingDocumentsQueryOptions } from "@/features/documents/queries";
import { studentTypes } from "@/features/enrollments/schema";
import { ReportFooter, ReportHeader } from "@/features/school-profile/report-header";
import { currentSchoolYearQueryOptions } from "@/features/school-years/queries";
import { listName } from "@/features/sections/class-list";
import { gradeLabel } from "@/lib/grade-levels";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_authed/documents")({
  loader: async ({ context }) => {
    const year = await context.queryClient.ensureQueryData(currentSchoolYearQueryOptions());
    await context.queryClient.ensureQueryData(missingDocumentsQueryOptions(year.id));
  },
  head: () => pageTitle("Incomplete documents"),
  component: IncompleteDocumentsPage,
});

const title = "Learners with incomplete documents";

function IncompleteDocumentsPage() {
  const { data: year } = useSuspenseQuery(currentSchoolYearQueryOptions());
  const { data: rows } = useSuspenseQuery(missingDocumentsQueryOptions(year.id));
  const learners = groupMissingByLearner(rows);

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title="Incomplete documents"
          description={`${learners.length} learner${learners.length === 1 ? " is" : "s are"} still missing documents for SY ${year.name}.`}
          actions={
            <Button
              variant="outline"
              onClick={() => window.print()}
              disabled={learners.length === 0}
            >
              <Printer />
              Print
            </Button>
          }
        />
      </div>
      <ReportHeader title={title} subtitle={`SY ${year.name}`} />
      {learners.length === 0 ? (
        <p className="text-muted-foreground">No learner has a document marked “To submit”.</p>
      ) : (
        <Card className="py-0 print:border-0 print:shadow-none">
          <Table aria-label="Incomplete documents">
            <TableHeader>
              <TableRow>
                <TableHead className="w-10">No.</TableHead>
                <TableHead>Learner</TableHead>
                <TableHead>Grade</TableHead>
                <TableHead>Section</TableHead>
                <TableHead>New/Old</TableHead>
                <TableHead>Need to submit</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {learners.map((l, i) => (
                <TableRow key={l.student.id}>
                  <TableCell className="tabular-nums">{i + 1}</TableCell>
                  <TableCell>
                    <Link
                      to="/students/$studentId"
                      params={{ studentId: l.student.id }}
                      className="hover:underline"
                    >
                      {listName(l.student)}
                    </Link>
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{gradeLabel(l.grade)}</TableCell>
                  <TableCell>{l.section ?? "—"}</TableCell>
                  <TableCell>
                    {studentTypes[l.studentType as keyof typeof studentTypes] ?? l.studentType}
                  </TableCell>
                  <TableCell className="whitespace-normal">{l.documents.join("; ")}</TableCell>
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

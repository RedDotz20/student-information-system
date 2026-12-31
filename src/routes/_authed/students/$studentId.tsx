import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { ConfirmDelete } from "@/components/confirm-delete";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AuditTable } from "@/features/audit/audit-table";
import { rowAuditQueryOptions } from "@/features/audit/queries";
import { DocumentsCard } from "@/features/documents/documents-card";
import { studentDocumentsQueryOptions } from "@/features/documents/queries";
import { toFormValues as toEnrollmentFormValues } from "@/features/enrollments/api";
import { EnrollmentForm, emptyEnrollment } from "@/features/enrollments/enrollment-form";
import { useCreateEnrollment, useUpdateEnrollment } from "@/features/enrollments/queries";
import { StatusBadge } from "@/features/enrollments/status-badge";
import { currentSchoolYearQueryOptions } from "@/features/school-years/queries";
import { sectionsQueryOptions } from "@/features/sections/queries";
import { toFormValues } from "@/features/students/api";
import {
  studentQueryOptions,
  useDeleteStudent,
  useUpdateStudent,
} from "@/features/students/queries";
import { StudentForm } from "@/features/students/student-form";
import { gradeLabel } from "@/lib/grade-levels";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_authed/students/$studentId")({
  loader: async ({ context, params }) => {
    const [student, year] = await Promise.all([
      context.queryClient.ensureQueryData(studentQueryOptions(params.studentId)),
      context.queryClient.ensureQueryData(currentSchoolYearQueryOptions()),
    ]);
    if (!student) throw notFound();
    await Promise.all([
      context.queryClient.ensureQueryData(sectionsQueryOptions(year.id)),
      context.queryClient.ensureQueryData(rowAuditQueryOptions("students", params.studentId)),
      context.queryClient.ensureQueryData(studentDocumentsQueryOptions(params.studentId)),
    ]);
  },
  head: () => pageTitle("Student record"),
  component: StudentDetailPage,
});

function StudentDetailPage() {
  const { studentId } = Route.useParams();
  const navigate = useNavigate();
  const { data: student } = useSuspenseQuery(studentQueryOptions(studentId));
  const { data: year } = useSuspenseQuery(currentSchoolYearQueryOptions());
  const { data: sections } = useSuspenseQuery(sectionsQueryOptions(year.id));
  const { data: audit } = useSuspenseQuery(rowAuditQueryOptions("students", studentId));
  const updateStudent = useUpdateStudent(studentId);
  const deleteStudent = useDeleteStudent();
  const createEnrollment = useCreateEnrollment(studentId, year.id);
  const updateEnrollment = useUpdateEnrollment();

  if (!student) return null;
  const { enrollments, ...details } = student;
  const current = enrollments.find((e) => e.school_year_id === year.id);
  const history = enrollments
    .filter((e) => e.school_year_id !== year.id)
    .toSorted((a, b) => (b.school_year?.name ?? "").localeCompare(a.school_year?.name ?? ""));

  return (
    <>
      <PageHeader
        title={`${student.first_name} ${student.last_name}`}
        description={
          current
            ? `${gradeLabel(current.grade)}${current.section ? ` · ${current.section.name}` : ""} · SY ${year.name}`
            : `Not enrolled for SY ${year.name}`
        }
        actions={
          <ConfirmDelete
            title="Delete student?"
            description="This student and all of their enrollments will be permanently removed."
            onConfirm={() =>
              deleteStudent.mutate(studentId, {
                onSuccess: () => navigate({ to: "/students", ignoreBlocker: true }),
              })
            }
            trigger={
              <Button variant="destructive">
                <Trash2 />
                Delete
              </Button>
            }
          />
        }
      />
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <Card>
          <CardHeader>
            <CardTitle>Learner profile</CardTitle>
          </CardHeader>
          <CardContent>
            <StudentForm
              key={details.updated_at}
              submitLabel="Save changes"
              defaultValues={toFormValues(details)}
              onSubmit={(values) => updateStudent.mutateAsync(values).catch(() => undefined)}
            />
          </CardContent>
        </Card>
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Enrollment · SY {year.name}</CardTitle>
              {!current && (
                <CardDescription>Not enrolled yet. Fill in the form to enroll.</CardDescription>
              )}
            </CardHeader>
            <CardContent>
              <EnrollmentForm
                key={current?.updated_at ?? "new"}
                sections={sections}
                defaultValues={current ? toEnrollmentFormValues(current) : emptyEnrollment()}
                submitLabel={current ? "Save enrollment" : "Enroll"}
                onSubmit={(values) =>
                  (current
                    ? updateEnrollment.mutateAsync({ id: current.id, values })
                    : createEnrollment.mutateAsync(values)
                  ).catch(() => undefined)
                }
              />
            </CardContent>
          </Card>
          <DocumentsCard studentId={studentId} />
          {history.length > 0 && (
            <Card className="pb-0">
              <CardHeader>
                <CardTitle>Earlier school years</CardTitle>
              </CardHeader>
              <Table aria-label="Earlier school years">
                <TableHeader>
                  <TableRow>
                    <TableHead>School year</TableHead>
                    <TableHead>Grade</TableHead>
                    <TableHead>Section</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {history.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell>{e.school_year?.name}</TableCell>
                      <TableCell>{gradeLabel(e.grade)}</TableCell>
                      <TableCell>
                        {e.section ? (
                          <Link
                            to="/sections/$sectionId"
                            params={{ sectionId: e.section.id }}
                            className="hover:underline"
                          >
                            {e.section.name}
                          </Link>
                        ) : (
                          "—"
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={e.status} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
          <Card className="pb-0">
            <CardHeader>
              <CardTitle>Profile changes</CardTitle>
            </CardHeader>
            <AuditTable entries={audit} showTable={false} />
          </Card>
        </div>
      </div>
    </>
  );
}

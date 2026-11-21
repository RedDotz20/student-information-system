import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { ConfirmDelete } from "@/components/confirm-delete";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/features/enrollments/status-badge";
import { toFormValues } from "@/features/students/api";
import {
  studentQueryOptions,
  useDeleteStudent,
  useUpdateStudent,
} from "@/features/students/queries";
import { gradeLabel } from "@/features/students/schema";
import { StudentForm } from "@/features/students/student-form";

export const Route = createFileRoute("/_authed/students/$studentId")({
  loader: async ({ context, params }) => {
    const student = await context.queryClient.ensureQueryData(
      studentQueryOptions(params.studentId),
    );
    if (!student) throw notFound();
  },
  component: StudentDetailPage,
});

function StudentDetailPage() {
  const { studentId } = Route.useParams();
  const navigate = useNavigate();
  const { data: student } = useSuspenseQuery(studentQueryOptions(studentId));
  const updateStudent = useUpdateStudent(studentId);
  const deleteStudent = useDeleteStudent();

  if (!student) return null;
  const { enrollments, ...details } = student;

  return (
    <>
      <PageHeader
        title={`${student.first_name} ${student.last_name}`}
        description={`${student.registration_number} · ${student.level} · ${gradeLabel(student.grade)}`}
        actions={
          <ConfirmDelete
            title="Delete student?"
            description="This student and all of their enrollments will be permanently removed."
            onConfirm={() =>
              deleteStudent.mutate(studentId, {
                onSuccess: () => navigate({ to: "/students" }),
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
            <CardTitle>Details</CardTitle>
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
        <Card>
          <CardHeader>
            <CardTitle>Enrollments</CardTitle>
          </CardHeader>
          <CardContent>
            {enrollments.length === 0 ? (
              <p className="text-muted-foreground text-sm">
                Not enrolled in any courses.{" "}
                <Link to="/enrollments" className="underline underline-offset-4">
                  Enroll now
                </Link>
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Course</TableHead>
                    <TableHead>Term</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Grade</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {enrollments.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell>
                        {e.course && (
                          <Link
                            to="/courses/$courseId"
                            params={{ courseId: e.course.id }}
                            className="font-medium hover:underline"
                          >
                            {e.course.code}
                          </Link>
                        )}
                      </TableCell>
                      <TableCell className="text-xs">{e.term}</TableCell>
                      <TableCell>
                        <StatusBadge status={e.status} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{e.grade ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}

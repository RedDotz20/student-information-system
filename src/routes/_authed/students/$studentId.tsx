import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, notFound, useNavigate } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { ConfirmDelete } from "@/components/confirm-delete";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAccess } from "@/features/auth/use-access";
import {
  studentQueryOptions,
  useDeleteStudent,
  useUpdateStudent,
} from "@/features/students/queries";
import { StudentDetails } from "@/features/students/student-details";
import { StudentEnrollments } from "@/features/students/student-enrollments";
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
  const { can } = useAccess();

  if (!student) return null;
  const { enrollments, ...details } = student;

  return (
    <>
      <PageHeader
        title={`${student.first_name} ${student.last_name}`}
        description={`${student.student_number} · ${student.program} · Year ${student.year_level}`}
        actions={
          can("deleteRecords") && (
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
          )
        }
      />
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            {can("manageRecords") ? (
              <StudentForm
                key={details.updated_at}
                submitLabel="Save changes"
                defaultValues={{ ...details, date_of_birth: details.date_of_birth ?? "" }}
                onSubmit={(values) => updateStudent.mutateAsync(values).catch(() => undefined)}
              />
            ) : (
              <StudentDetails student={details} />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Enrollments</CardTitle>
          </CardHeader>
          <CardContent>
            <StudentEnrollments enrollments={enrollments} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

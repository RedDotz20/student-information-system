import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { useCreateStudent } from "@/features/students/queries";
import { StudentForm } from "@/features/students/student-form";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_authed/students/new")({
  head: () => pageTitle("New student"),
  component: NewStudentPage,
});

function NewStudentPage() {
  const navigate = useNavigate();
  const createStudent = useCreateStudent();

  return (
    <>
      <PageHeader title="New student" description="Add a student record." />
      <Card>
        <CardContent>
          <StudentForm
            submitLabel="Create student"
            onSubmit={async (values) => {
              const student = await createStudent.mutateAsync(values).catch(() => null);
              if (student) {
                await navigate({ to: "/students/$studentId", params: { studentId: student.id } });
              }
            }}
          />
        </CardContent>
      </Card>
    </>
  );
}

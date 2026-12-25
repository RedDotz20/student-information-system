import { useSuspenseQuery } from "@tanstack/react-query";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { studentQueryOptions } from "./queries";
import { StudentDetails } from "./student-details";
import { StudentEnrollments } from "./student-enrollments";

/** Home page for student accounts: their own record and grades. */
export function StudentDashboard({ studentId }: { studentId: string | null }) {
  return studentId ? <OwnRecord studentId={studentId} /> : <NotLinked />;
}

function OwnRecord({ studentId }: { studentId: string }) {
  const { data: student } = useSuspenseQuery(studentQueryOptions(studentId));
  if (!student) return <NotLinked />;

  return (
    <>
      <PageHeader
        title={`${student.first_name} ${student.last_name}`}
        description="Contact the registrar to correct anything on your record."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <StudentDetails student={student} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Enrollments</CardTitle>
          </CardHeader>
          <CardContent>
            <StudentEnrollments enrollments={student.enrollments} />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function NotLinked() {
  return (
    <PageHeader
      title="No student record linked"
      description="Ask an administrator to link your account to your student record."
    />
  );
}

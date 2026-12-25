import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, ClipboardList, UserCheck, Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAccess } from "@/features/auth/use-access";
import { statsQueryOptions } from "@/features/dashboard/queries";
import { studentQueryOptions } from "@/features/students/queries";
import { StudentDashboard } from "@/features/students/student-dashboard";

export const Route = createFileRoute("/_authed/")({
  loader: async ({ context: { queryClient, role, studentId } }) => {
    if (role !== "student") await queryClient.ensureQueryData(statsQueryOptions());
    else if (studentId) await queryClient.ensureQueryData(studentQueryOptions(studentId));
  },
  component: Dashboard,
});

function Dashboard() {
  const { role, studentId } = useAccess();
  return role === "student" ? <StudentDashboard studentId={studentId} /> : <StatsDashboard />;
}

function StatsDashboard() {
  const { role } = useAccess();
  const { data: stats } = useSuspenseQuery(statsQueryOptions());

  const cards = [
    { label: "Students", value: stats.students, icon: Users, to: "/students" },
    { label: "Courses", value: stats.courses, icon: BookOpen, to: "/courses" },
    { label: "Enrollments", value: stats.enrollments, icon: ClipboardList, to: "/enrollments" },
    { label: "Currently enrolled", value: stats.active, icon: UserCheck, to: "/enrollments" },
  ] as const;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={
          role === "teacher"
            ? "Student and enrollment counts cover the courses you teach."
            : "Overview of your institution's records."
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map(({ label, value, icon: Icon, to }) => (
          <Link key={label} to={to} className="rounded-xl focus-visible:outline-2">
            <Card className="transition-colors hover:bg-muted/50">
              <CardHeader>
                <CardDescription className="flex items-center justify-between">
                  {label}
                  <Icon className="size-4" />
                </CardDescription>
                <CardTitle className="font-semibold text-3xl tabular-nums">{value}</CardTitle>
              </CardHeader>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}

import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, ClipboardList, UserCheck, Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { statsQueryOptions } from "@/features/dashboard/queries";

export const Route = createFileRoute("/_authed/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(statsQueryOptions()),
  component: Dashboard,
});

function Dashboard() {
  const { data: stats } = useSuspenseQuery(statsQueryOptions());

  const cards = [
    { label: "Students", value: stats.students, icon: Users, to: "/students" },
    { label: "Courses", value: stats.courses, icon: BookOpen, to: "/courses" },
    { label: "Enrollments", value: stats.enrollments, icon: ClipboardList, to: "/enrollments" },
    { label: "Currently enrolled", value: stats.active, icon: UserCheck, to: "/enrollments" },
  ] as const;

  return (
    <>
      <PageHeader title="Dashboard" description="Overview of your institution's records." />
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

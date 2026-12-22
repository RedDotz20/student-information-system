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
import { useAccess } from "@/features/auth/use-access";
import { CourseForm } from "@/features/courses/course-form";
import { CourseTeachers } from "@/features/courses/course-teachers";
import { courseQueryOptions, useDeleteCourse, useUpdateCourse } from "@/features/courses/queries";
import { StatusBadge } from "@/features/enrollments/status-badge";

export const Route = createFileRoute("/_authed/courses/$courseId")({
  loader: async ({ context, params }) => {
    const course = await context.queryClient.ensureQueryData(courseQueryOptions(params.courseId));
    if (!course) throw notFound();
  },
  component: CourseDetailPage,
});

function CourseDetailPage() {
  const { courseId } = Route.useParams();
  const navigate = useNavigate();
  const { data: course } = useSuspenseQuery(courseQueryOptions(courseId));
  const updateCourse = useUpdateCourse(courseId);
  const deleteCourse = useDeleteCourse();
  const { can, userId } = useAccess();

  if (!course) return null;
  const { enrollments, course_teachers, ...details } = course;
  const teachers = course_teachers.map((t) => t.teacher);
  const canSeeClassList = can("manageRecords") || teachers.some((t) => t.id === userId);

  return (
    <>
      <PageHeader
        title={`${course.code} · ${course.title}`}
        description={
          canSeeClassList
            ? `${course.units} units · ${enrollments.length} enrollment(s)`
            : `${course.units} units`
        }
        actions={
          can("deleteRecords") && (
            <ConfirmDelete
              title="Delete course?"
              description="This course and all of its enrollments will be permanently removed."
              onConfirm={() =>
                deleteCourse.mutate(courseId, { onSuccess: () => navigate({ to: "/courses" }) })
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
              <CourseForm
                key={details.updated_at}
                submitLabel="Save changes"
                defaultValues={{ ...details, description: details.description ?? "" }}
                onSubmit={(values) => updateCourse.mutateAsync(values).catch(() => undefined)}
              />
            ) : (
              <p className="whitespace-pre-line text-sm">
                {details.description || "No description."}
              </p>
            )}
          </CardContent>
        </Card>
        <div className="space-y-6">
          {can("manageRecords") && (
            <Card>
              <CardHeader>
                <CardTitle>Teachers</CardTitle>
              </CardHeader>
              <CardContent>
                <CourseTeachers courseId={courseId} teachers={teachers} />
              </CardContent>
            </Card>
          )}
          {canSeeClassList && (
            <Card>
              <CardHeader>
                <CardTitle>Class list</CardTitle>
              </CardHeader>
              <CardContent>
                {enrollments.length === 0 ? (
                  <p className="text-muted-foreground text-sm">No students enrolled.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Student</TableHead>
                        <TableHead>Term</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Grade</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {enrollments.map((e) => (
                        <TableRow key={e.id}>
                          <TableCell>
                            {e.student && (
                              <Link
                                to="/students/$studentId"
                                params={{ studentId: e.student.id }}
                                className="font-medium hover:underline"
                              >
                                {e.student.last_name}, {e.student.first_name}
                              </Link>
                            )}
                          </TableCell>
                          <TableCell className="text-xs">{e.term}</TableCell>
                          <TableCell>
                            <StatusBadge status={e.status} />
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {e.grade ?? "—"}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}

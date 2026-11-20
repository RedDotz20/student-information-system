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
import { CourseForm } from "@/features/courses/course-form";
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

  if (!course) return null;
  const { enrollments, ...details } = course;

  return (
    <>
      <PageHeader
        title={`${course.code} · ${course.title}`}
        description={`${course.units} units · ${enrollments.length} enrollment(s)`}
        actions={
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
        }
      />
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <Card>
          <CardHeader>
            <CardTitle>Details</CardTitle>
          </CardHeader>
          <CardContent>
            <CourseForm
              key={details.updated_at}
              submitLabel="Save changes"
              defaultValues={{ ...details, description: details.description ?? "" }}
              onSubmit={(values) => updateCourse.mutateAsync(values).catch(() => undefined)}
            />
          </CardContent>
        </Card>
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

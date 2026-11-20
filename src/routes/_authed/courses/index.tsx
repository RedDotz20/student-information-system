import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Trash2 } from "lucide-react";
import { ConfirmDelete } from "@/components/confirm-delete";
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
import { coursesQueryOptions, useDeleteCourse } from "@/features/courses/queries";

export const Route = createFileRoute("/_authed/courses/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(coursesQueryOptions()),
  component: CoursesPage,
});

function CoursesPage() {
  const { data: courses } = useSuspenseQuery(coursesQueryOptions());
  const deleteCourse = useDeleteCourse();

  return (
    <>
      <PageHeader
        title="Courses"
        description={`${courses.length} course${courses.length === 1 ? "" : "s"}`}
        actions={
          <Button asChild>
            <Link to="/courses/new">
              <Plus />
              New course
            </Link>
          </Button>
        }
      />
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Code</TableHead>
              <TableHead>Title</TableHead>
              <TableHead>Units</TableHead>
              <TableHead>Enrollments</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {courses.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                  No courses yet.
                </TableCell>
              </TableRow>
            )}
            {courses.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-mono text-xs">{c.code}</TableCell>
                <TableCell>
                  <Link
                    to="/courses/$courseId"
                    params={{ courseId: c.id }}
                    className="font-medium hover:underline"
                  >
                    {c.title}
                  </Link>
                </TableCell>
                <TableCell>{c.units}</TableCell>
                <TableCell>{c.enrollments[0]?.count ?? 0}</TableCell>
                <TableCell>
                  <ConfirmDelete
                    title="Delete course?"
                    description={`${c.code} and all of its enrollments will be permanently removed.`}
                    onConfirm={() => deleteCourse.mutate(c.id)}
                    trigger={
                      <Button variant="ghost" size="icon" aria-label="Delete course">
                        <Trash2 />
                      </Button>
                    }
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}

import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { ConfirmDelete } from "@/components/confirm-delete";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { requireCapability } from "@/features/auth/permissions";
import { useAccess } from "@/features/auth/use-access";
import type { EnrollmentWithRelations } from "@/features/enrollments/api";
import { EnrollmentForm } from "@/features/enrollments/enrollment-form";
import {
  enrollmentsQueryOptions,
  useCreateEnrollment,
  useDeleteEnrollment,
  useUpdateEnrollment,
} from "@/features/enrollments/queries";
import type { EnrollmentStatus } from "@/features/enrollments/schema";
import { StatusBadge } from "@/features/enrollments/status-badge";

export const Route = createFileRoute("/_authed/enrollments/")({
  beforeLoad: requireCapability("viewEnrollments"),
  loader: ({ context }) => context.queryClient.ensureQueryData(enrollmentsQueryOptions()),
  component: EnrollmentsPage,
});

function EnrollmentsPage() {
  const { data: enrollments } = useSuspenseQuery(enrollmentsQueryOptions());
  const createEnrollment = useCreateEnrollment();
  const updateEnrollment = useUpdateEnrollment();
  const deleteEnrollment = useDeleteEnrollment();
  const canManage = useAccess().can("manageRecords");
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<EnrollmentWithRelations | null>(null);

  return (
    <>
      <PageHeader
        title="Enrollments"
        description={
          canManage
            ? "Enroll students in courses and record grades."
            : "Record grades for the courses you teach."
        }
        actions={
          canManage && (
            <Dialog open={createOpen} onOpenChange={setCreateOpen}>
              <DialogTrigger asChild>
                <Button>
                  <Plus />
                  Enroll student
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Enroll student</DialogTitle>
                  <DialogDescription>Add a student to a course for a term.</DialogDescription>
                </DialogHeader>
                <EnrollmentForm
                  submitLabel="Enroll"
                  onSubmit={(values) =>
                    createEnrollment
                      .mutateAsync(values)
                      .then(() => setCreateOpen(false))
                      .catch(() => undefined)
                  }
                />
              </DialogContent>
            </Dialog>
          )
        }
      />

      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Student</TableHead>
              <TableHead>Course</TableHead>
              <TableHead className="hidden sm:table-cell">Term</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Grade</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {enrollments.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  No enrollments yet.
                </TableCell>
              </TableRow>
            )}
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
                <TableCell>
                  {e.course && (
                    <Link
                      to="/courses/$courseId"
                      params={{ courseId: e.course.id }}
                      className="hover:underline"
                    >
                      {e.course.code}
                    </Link>
                  )}
                </TableCell>
                <TableCell className="hidden text-xs sm:table-cell">{e.term}</TableCell>
                <TableCell>
                  <StatusBadge status={e.status} />
                </TableCell>
                <TableCell className="text-right tabular-nums">{e.grade ?? "—"}</TableCell>
                <TableCell className="text-right">
                  {(canManage || e.status !== "dropped") && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Edit enrollment"
                      onClick={() => setEditing(e)}
                    >
                      <Pencil />
                    </Button>
                  )}
                  {canManage && (
                    <ConfirmDelete
                      title="Remove enrollment?"
                      description="The enrollment and its grade will be permanently removed."
                      onConfirm={() => deleteEnrollment.mutate(e.id)}
                      trigger={
                        <Button variant="ghost" size="icon" aria-label="Delete enrollment">
                          <Trash2 />
                        </Button>
                      }
                    />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit enrollment</DialogTitle>
            <DialogDescription>
              {canManage ? "Update the term, status, or grade." : "Update the status or grade."}
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <EnrollmentForm
              lockParticipants
              gradingOnly={!canManage}
              submitLabel="Save changes"
              defaultValues={{
                student_id: editing.student_id,
                course_id: editing.course_id,
                term: editing.term,
                status: editing.status as EnrollmentStatus,
                grade: editing.grade,
              }}
              onSubmit={(values) =>
                updateEnrollment
                  .mutateAsync({ id: editing.id, values })
                  .then(() => setEditing(null))
                  .catch(() => undefined)
              }
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

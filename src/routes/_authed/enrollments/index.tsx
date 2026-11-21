import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { ConfirmDelete } from "@/components/confirm-delete";
import { GradeSelect } from "@/components/grade-select";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { type EnrollmentWithRelations, toFormValues } from "@/features/enrollments/api";
import { EnrollmentForm } from "@/features/enrollments/enrollment-form";
import {
  enrollmentsQueryOptions,
  useDeleteEnrollment,
  useUpdateEnrollment,
} from "@/features/enrollments/queries";
import { enrollmentStatuses, studentTypes } from "@/features/enrollments/schema";
import { StatusBadge } from "@/features/enrollments/status-badge";
import { currentSchoolYearQueryOptions } from "@/features/school-years/queries";
import { listName } from "@/features/sections/class-list";
import { sectionsQueryOptions } from "@/features/sections/queries";
import { gradeLabel, strands } from "@/lib/grade-levels";

const ALL = "all";

const searchSchema = z.object({
  grade: z.number().int().min(-1).max(12).optional().catch(undefined),
  status: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/_authed/enrollments/")({
  validateSearch: searchSchema,
  loader: async ({ context }) => {
    const year = await context.queryClient.ensureQueryData(currentSchoolYearQueryOptions());
    await Promise.all([
      context.queryClient.ensureQueryData(enrollmentsQueryOptions(year.id)),
      context.queryClient.ensureQueryData(sectionsQueryOptions(year.id)),
    ]);
  },
  component: EnrollmentsPage,
});

function EnrollmentsPage() {
  const { grade, status } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: year } = useSuspenseQuery(currentSchoolYearQueryOptions());
  const { data: enrollments } = useSuspenseQuery(enrollmentsQueryOptions(year.id));
  const { data: sections } = useSuspenseQuery(sectionsQueryOptions(year.id));
  const updateEnrollment = useUpdateEnrollment();
  const deleteEnrollment = useDeleteEnrollment();
  const [editing, setEditing] = useState<EnrollmentWithRelations | null>(null);

  const rows = enrollments
    .filter((e) => grade === undefined || e.grade === grade)
    .filter((e) => status === undefined || e.status === status)
    .toSorted(
      (a, b) =>
        a.grade - b.grade ||
        (a.student?.last_name ?? "").localeCompare(b.student?.last_name ?? "") ||
        (a.student?.first_name ?? "").localeCompare(b.student?.first_name ?? ""),
    );

  return (
    <>
      <PageHeader
        title="Enrollment"
        description={`SY ${year.name} · ${rows.length} of ${enrollments.length} enrollment${enrollments.length === 1 ? "" : "s"}. Enroll a learner from their student page.`}
      />
      <div className="mb-4 flex flex-wrap items-end gap-4">
        <div className="grid w-48 gap-2">
          <Label htmlFor="filter-grade">Grade</Label>
          <div className="flex gap-1">
            <GradeSelect
              id="filter-grade"
              value={grade}
              placeholder="All grades"
              onChange={(g) => void navigate({ search: (s) => ({ ...s, grade: g }) })}
            />
            {grade !== undefined && (
              <Button
                variant="ghost"
                onClick={() => void navigate({ search: (s) => ({ ...s, grade: undefined }) })}
              >
                Clear
              </Button>
            )}
          </div>
        </div>
        <div className="grid w-48 gap-2">
          <Label htmlFor="filter-status">Status</Label>
          <Select
            value={status ?? ALL}
            onValueChange={(v) =>
              void navigate({ search: (s) => ({ ...s, status: v === ALL ? undefined : v }) })
            }
          >
            <SelectTrigger id="filter-status" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All statuses</SelectItem>
              {Object.entries(enrollmentStatuses).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Learner</TableHead>
              <TableHead>Grade</TableHead>
              <TableHead>Section</TableHead>
              <TableHead>Reg. no.</TableHead>
              <TableHead>New/Old</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-24" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                  No enrollments match.
                </TableCell>
              </TableRow>
            )}
            {rows.map((e) => (
              <TableRow key={e.id}>
                <TableCell>
                  {e.student && (
                    <Link
                      to="/students/$studentId"
                      params={{ studentId: e.student.id }}
                      className="font-medium hover:underline"
                    >
                      {listName(e.student)}
                    </Link>
                  )}
                </TableCell>
                <TableCell className="whitespace-nowrap">
                  {gradeLabel(e.grade)}
                  {e.strand && ` · ${strands[e.strand as keyof typeof strands] ?? e.strand}`}
                </TableCell>
                <TableCell>
                  {e.section?.name ?? "—"}
                  {e.sned_section && (
                    <span className="text-muted-foreground"> + SNED {e.sned_section.name}</span>
                  )}
                </TableCell>
                <TableCell className="font-mono text-xs">{e.registration_number ?? "—"}</TableCell>
                <TableCell>
                  {studentTypes[e.student_type as keyof typeof studentTypes] ?? e.student_type}
                </TableCell>
                <TableCell>
                  <StatusBadge status={e.status} />
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Edit enrollment"
                    onClick={() => setEditing(e)}
                  >
                    <Pencil />
                  </Button>
                  <ConfirmDelete
                    title="Remove enrollment?"
                    description="The enrollment for this school year will be permanently removed. The student record is kept."
                    onConfirm={() => deleteEnrollment.mutate(e.id)}
                    trigger={
                      <Button variant="ghost" size="icon" aria-label="Delete enrollment">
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

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit enrollment</DialogTitle>
            <DialogDescription>{editing?.student && listName(editing.student)}</DialogDescription>
          </DialogHeader>
          {editing && (
            <EnrollmentForm
              sections={sections}
              defaultValues={toFormValues(editing)}
              submitLabel="Save changes"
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

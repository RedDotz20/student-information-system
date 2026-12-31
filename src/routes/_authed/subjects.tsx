import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { ConfirmDelete } from "@/components/confirm-delete";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
import type { Subject } from "@/features/grades/api";
import {
  subjectsQueryOptions,
  useCopySubjects,
  useCreateSubject,
  useDeleteSubject,
  useUpdateSubject,
} from "@/features/grades/queries";
import { emptySubject, SubjectForm } from "@/features/grades/subject-form";
import { currentSchoolYearQueryOptions } from "@/features/school-years/queries";
import { gradeLabel, strands } from "@/lib/grade-levels";
import { pageTitle } from "@/lib/page-title";

const gradedGrades = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const searchSchema = z.object({ grade: z.number().int().min(1).max(12).optional() });

export const Route = createFileRoute("/_authed/subjects")({
  validateSearch: searchSchema,
  loader: async ({ context }) => {
    const year = await context.queryClient.ensureQueryData(currentSchoolYearQueryOptions());
    await context.queryClient.ensureQueryData(subjectsQueryOptions(year.id));
  },
  head: () => pageTitle("Subjects"),
  component: SubjectsPage,
});

function SubjectsPage() {
  const { grade = 7 } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: year } = useSuspenseQuery(currentSchoolYearQueryOptions());
  const { data: all } = useSuspenseQuery(subjectsQueryOptions(year.id));
  const subjects = all.filter((s) => s.grade === grade);
  const parents = subjects.filter((s) => s.parent_id === null);
  const seniorHigh = grade >= 11;
  const create = useCreateSubject(year.id, grade);
  const update = useUpdateSubject(grade);
  const remove = useDeleteSubject();
  const copy = useCopySubjects(year.id);
  const [editing, setEditing] = useState<Subject | null>(null);
  const [copyFrom, setCopyFrom] = useState("");
  const copySources = gradedGrades.filter(
    (g) => g !== grade && g >= 11 === seniorHigh && all.some((s) => s.grade === g),
  );

  const rows = parents.flatMap((p) => [
    { subject: p, component: false },
    ...subjects.filter((s) => s.parent_id === p.id).map((s) => ({ subject: s, component: true })),
  ]);

  return (
    <>
      <PageHeader
        title="Subjects"
        description={`Learning areas printed on the SF9 for SY ${year.name}. Put components such as Music, Arts, PE and Health under MAPEH.`}
      />
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div className="grid gap-2">
          <Label htmlFor="subjects-grade">Grade</Label>
          <Select
            value={String(grade)}
            onValueChange={(v) => navigate({ search: { grade: Number(v) } })}
          >
            <SelectTrigger id="subjects-grade" className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {gradedGrades.map((g) => (
                <SelectItem key={g} value={String(g)}>
                  {gradeLabel(g)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {copySources.length > 0 && (
          <div className="flex items-end gap-2">
            <div className="grid gap-2">
              <Label htmlFor="subjects-copy-from">Copy subjects from</Label>
              <Select value={copyFrom} onValueChange={setCopyFrom}>
                <SelectTrigger id="subjects-copy-from" className="w-40">
                  <SelectValue placeholder="Pick a grade" />
                </SelectTrigger>
                <SelectContent>
                  {copySources.map((g) => (
                    <SelectItem key={g} value={String(g)}>
                      {gradeLabel(g)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              variant="outline"
              disabled={!copyFrom || copy.isPending}
              onClick={() => copy.mutate({ from: Number(copyFrom), to: grade })}
            >
              Copy into {gradeLabel(grade)}
            </Button>
          </div>
        )}
      </div>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card className="py-0">
          <Table aria-label={`Subjects for ${gradeLabel(grade)}`}>
            <TableHeader>
              <TableRow>
                <TableHead>Subject</TableHead>
                {seniorHigh && <TableHead>Semester</TableHead>}
                {seniorHigh && <TableHead>Strand</TableHead>}
                <TableHead className="text-right">Order</TableHead>
                <TableHead className="w-24">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-muted-foreground">
                    No subjects for {gradeLabel(grade)} yet.
                  </TableCell>
                </TableRow>
              )}
              {rows.map(({ subject: s, component }) => (
                <TableRow key={s.id}>
                  <TableCell className={component ? "pl-8 text-muted-foreground" : "font-medium"}>
                    {s.name}
                  </TableCell>
                  {seniorHigh && <TableCell>{s.semester === 2 ? "Second" : "First"}</TableCell>}
                  {seniorHigh && (
                    <TableCell>
                      {s.strand ? (strands[s.strand as keyof typeof strands] ?? s.strand) : "All"}
                    </TableCell>
                  )}
                  <TableCell className="text-right tabular-nums">{s.sort_order}</TableCell>
                  <TableCell className="text-right">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit ${s.name}`}
                      onClick={() => setEditing(s)}
                    >
                      <Pencil />
                    </Button>
                    <ConfirmDelete
                      title={`Delete ${s.name}?`}
                      description="A subject that already has grades cannot be deleted. Its components are deleted with it."
                      onConfirm={() => remove.mutate(s.id)}
                      trigger={
                        <Button variant="ghost" size="icon" aria-label={`Delete ${s.name}`}>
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
        <Card>
          <CardHeader>
            <CardTitle>Add a subject to {gradeLabel(grade)}</CardTitle>
          </CardHeader>
          <CardContent>
            <SubjectForm
              key={grade}
              idPrefix="new-subject"
              defaultValues={emptySubject}
              seniorHigh={seniorHigh}
              parents={parents}
              submitLabel="Add subject"
              onSubmit={(values) => create.mutateAsync(values).catch(() => null)}
            />
          </CardContent>
        </Card>
      </div>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit subject</DialogTitle>
            <DialogDescription>{gradeLabel(grade)}</DialogDescription>
          </DialogHeader>
          {editing && (
            <SubjectForm
              idPrefix="edit-subject"
              defaultValues={{
                name: editing.name,
                parent_id: editing.parent_id ?? "",
                strand: editing.strand ?? "",
                semester: editing.semester === 2 ? "2" : "1",
                sort_order: String(editing.sort_order),
              }}
              seniorHigh={seniorHigh}
              parents={parents.filter((p) => p.id !== editing.id)}
              submitLabel="Save subject"
              onSubmit={(values) =>
                update
                  .mutateAsync({ id: editing.id, values })
                  .then(() => setEditing(null))
                  .catch(() => null)
              }
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Search, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { z } from "zod";
import { ConfirmDelete } from "@/components/confirm-delete";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { studentTypes } from "@/features/enrollments/schema";
import { StatusBadge } from "@/features/enrollments/status-badge";
import { currentSchoolYearQueryOptions } from "@/features/school-years/queries";
import { studentsQueryOptions, useDeleteStudent } from "@/features/students/queries";
import { ageFrom, documentsToSubmit, sexes, studentDocuments } from "@/features/students/schema";
import { gradeLabel } from "@/lib/grade-levels";

const columns = [
  "Surname",
  "First name",
  "Middle name",
  "Sex",
  "LRN",
  "Grade",
  "Section",
  "Registration no.",
  "Status",
  "Date of birth",
  "Age",
  "Contact no.",
  "Address",
  "Father's name",
  "Father's occupation",
  "Mother's name",
  "Mother's occupation",
  "New/Old",
  "Submitted documents",
  "Need to submit",
  "Previous school",
  "Remarks",
];

function documentLabels(docs: readonly string[]) {
  const labels = docs.map((doc) => studentDocuments[doc as keyof typeof studentDocuments] ?? doc);
  return labels.length > 0 ? labels.join(", ") : "—";
}

const searchSchema = z.object({
  q: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/_authed/students/")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ q: search.q ?? "" }),
  loader: async ({ context, deps }) => {
    const year = await context.queryClient.ensureQueryData(currentSchoolYearQueryOptions());
    await context.queryClient.ensureQueryData(studentsQueryOptions(year.id, deps.q));
  },
  component: StudentsPage,
});

function StudentsPage() {
  const { q = "" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: year } = useSuspenseQuery(currentSchoolYearQueryOptions());
  const { data: students } = useSuspenseQuery(studentsQueryOptions(year.id, q));
  const deleteStudent = useDeleteStudent();
  const [term, setTerm] = useState(q);
  const today = new Date();

  // Debounce typing into the URL so the search is shareable and back-button friendly.
  useEffect(() => {
    const id = setTimeout(() => {
      if (term !== q) void navigate({ search: { q: term || undefined }, replace: true });
    }, 300);
    return () => clearTimeout(id);
  }, [term, q, navigate]);

  return (
    <>
      <PageHeader
        title="Students"
        description={`${students.length} student${students.length === 1 ? "" : "s"} · enrollment shown for SY ${year.name}`}
        actions={
          <Button asChild>
            <Link to="/students/new">
              <Plus />
              New student
            </Link>
          </Button>
        }
      />
      <div className="relative mb-4 max-w-sm">
        <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search name or LRN…"
          aria-label="Search students"
          className="pl-8"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
      </div>
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              {columns.map((column) => (
                <TableHead key={column}>{column}</TableHead>
              ))}
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {students.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={columns.length + 1}
                  className="py-10 text-center text-muted-foreground"
                >
                  No students found.
                </TableCell>
              </TableRow>
            )}
            {students.map((s) => {
              const enrollment = s.enrollments[0];
              return (
                <TableRow key={s.id}>
                  <TableCell>
                    <Link
                      to="/students/$studentId"
                      params={{ studentId: s.id }}
                      className="font-medium hover:underline"
                    >
                      {s.last_name}
                    </Link>
                  </TableCell>
                  <TableCell>{s.first_name}</TableCell>
                  <TableCell>{s.middle_name ?? "—"}</TableCell>
                  <TableCell>{s.sex ? sexes[s.sex as keyof typeof sexes] : "—"}</TableCell>
                  <TableCell className="font-mono text-xs">{s.lrn ?? "—"}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {enrollment ? gradeLabel(enrollment.grade) : "—"}
                  </TableCell>
                  <TableCell>{enrollment?.section?.name ?? "—"}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {enrollment?.registration_number ?? "—"}
                  </TableCell>
                  <TableCell>
                    {enrollment ? (
                      <StatusBadge status={enrollment.status} />
                    ) : (
                      <span className="text-muted-foreground">Not enrolled</span>
                    )}
                  </TableCell>
                  <TableCell>{s.date_of_birth}</TableCell>
                  <TableCell className="tabular-nums">{ageFrom(s.date_of_birth, today)}</TableCell>
                  <TableCell>{s.contact_number ?? "—"}</TableCell>
                  <TableCell className="min-w-48 whitespace-normal">{s.address ?? "—"}</TableCell>
                  <TableCell>{s.father_name ?? "—"}</TableCell>
                  <TableCell>{s.father_occupation ?? "—"}</TableCell>
                  <TableCell>{s.mother_name ?? "—"}</TableCell>
                  <TableCell>{s.mother_occupation ?? "—"}</TableCell>
                  <TableCell>
                    {enrollment
                      ? (studentTypes[enrollment.student_type as keyof typeof studentTypes] ??
                        enrollment.student_type)
                      : "—"}
                  </TableCell>
                  <TableCell className="min-w-48 whitespace-normal">
                    {documentLabels(s.submitted_documents)}
                  </TableCell>
                  <TableCell className="min-w-48 whitespace-normal">
                    {documentLabels(documentsToSubmit(s.submitted_documents))}
                  </TableCell>
                  <TableCell>{s.previous_school ?? "—"}</TableCell>
                  <TableCell className="min-w-48 whitespace-normal">{s.remarks ?? "—"}</TableCell>
                  <TableCell>
                    <ConfirmDelete
                      title="Delete student?"
                      description={`${s.first_name} ${s.last_name} and all of their enrollments will be permanently removed.`}
                      onConfirm={() => deleteStudent.mutate(s.id)}
                      trigger={
                        <Button variant="ghost" size="icon" aria-label="Delete student">
                          <Trash2 />
                        </Button>
                      }
                    />
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}

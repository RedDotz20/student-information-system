import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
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
import { requireCapability } from "@/features/auth/permissions";
import { useAccess } from "@/features/auth/use-access";
import { studentsQueryOptions, useDeleteStudent } from "@/features/students/queries";

const searchSchema = z.object({
  q: z.string().optional().catch(undefined),
});

export const Route = createFileRoute("/_authed/students/")({
  validateSearch: searchSchema,
  beforeLoad: requireCapability("viewStudents"),
  loaderDeps: ({ search }) => ({ q: search.q ?? "" }),
  loader: ({ context, deps }) => context.queryClient.ensureQueryData(studentsQueryOptions(deps.q)),
  component: StudentsPage,
});

function StudentsPage() {
  const { q = "" } = Route.useSearch();
  const router = useRouter();
  const navigate = Route.useNavigate();
  const { data: students } = useSuspenseQuery(studentsQueryOptions(q));
  const deleteStudent = useDeleteStudent();
  const { can } = useAccess();
  // Text being typed that isn't in the URL yet. Otherwise the search box shows the URL's `q`.
  const [draft, setDraft] = useState<string>();

  // Debounce typing into the URL so the search is shareable and back-button friendly.
  useEffect(() => {
    if (draft === undefined) return;
    const { href } = router.state.location;
    const id = setTimeout(async () => {
      // If the user followed a link since typing, leave them where they went.
      if (router.state.location.href === href) {
        await navigate({ search: { q: draft || undefined }, replace: true });
      }
      setDraft((current) => (current === draft ? undefined : current));
    }, 300);
    return () => clearTimeout(id);
  }, [draft, navigate, router]);

  return (
    <>
      <PageHeader
        title="Students"
        description={`${students.length} student${students.length === 1 ? "" : "s"}`}
        actions={
          can("manageRecords") && (
            <Button asChild>
              <Link to="/students/new">
                <Plus />
                New student
              </Link>
            </Button>
          )
        }
      />
      <div className="relative mb-4 max-w-sm">
        <Search className="absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search name, number, or email…"
          className="pl-8"
          value={draft ?? q}
          onChange={(e) => setDraft(e.target.value)}
        />
      </div>
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Student #</TableHead>
              <TableHead>Name</TableHead>
              <TableHead className="hidden md:table-cell">Email</TableHead>
              <TableHead className="hidden sm:table-cell">Program</TableHead>
              <TableHead>Year</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {students.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">
                  No students found.
                </TableCell>
              </TableRow>
            )}
            {students.map((s) => (
              <TableRow key={s.id}>
                <TableCell className="font-mono text-xs">{s.student_number}</TableCell>
                <TableCell>
                  <Link
                    to="/students/$studentId"
                    params={{ studentId: s.id }}
                    className="font-medium hover:underline"
                  >
                    {s.last_name}, {s.first_name}
                  </Link>
                </TableCell>
                <TableCell className="hidden md:table-cell">{s.email}</TableCell>
                <TableCell className="hidden sm:table-cell">{s.program}</TableCell>
                <TableCell>{s.year_level}</TableCell>
                <TableCell>
                  {can("deleteRecords") && (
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
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}

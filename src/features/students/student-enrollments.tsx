import { Link } from "@tanstack/react-router";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useAccess } from "@/features/auth/use-access";
import { StatusBadge } from "@/features/enrollments/status-badge";
import type { StudentWithEnrollments } from "./api";

export function StudentEnrollments({
  enrollments,
}: {
  enrollments: StudentWithEnrollments["enrollments"];
}) {
  const { can } = useAccess();

  if (enrollments.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        Not enrolled in any courses.{" "}
        {can("manageRecords") && (
          <Link to="/enrollments" className="underline underline-offset-4">
            Enroll now
          </Link>
        )}
      </p>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Course</TableHead>
          <TableHead>Term</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Grade</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {enrollments.map((e) => (
          <TableRow key={e.id}>
            <TableCell>
              {e.course && (
                <Link
                  to="/courses/$courseId"
                  params={{ courseId: e.course.id }}
                  className="font-medium hover:underline"
                >
                  {e.course.code}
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
  );
}

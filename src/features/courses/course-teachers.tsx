import { useQuery } from "@tanstack/react-query";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AppRole } from "@/features/auth/permissions";
import { usersQueryOptions } from "@/features/users/queries";
import { useAssignTeacher, useUnassignTeacher } from "./queries";

type CourseTeachersProps = {
  courseId: string;
  teachers: { id: string; email: string | null; role: AppRole | null }[];
};

/** Assigned teachers can see the class list and record grades. */
export function CourseTeachers({ courseId, teachers }: CourseTeachersProps) {
  const users = useQuery(usersQueryOptions());
  const assignTeacher = useAssignTeacher(courseId);
  const unassignTeacher = useUnassignTeacher(courseId);

  const assignedIds = new Set(teachers.map((t) => t.id));
  const available = users.data?.filter((u) => u.role === "teacher" && !assignedIds.has(u.id)) ?? [];

  return (
    <div className="space-y-4">
      {teachers.length === 0 ? (
        <p className="text-muted-foreground text-sm">No teachers assigned.</p>
      ) : (
        <ul className="space-y-1">
          {teachers.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate">
                {t.email ?? "—"}
                {t.role !== "teacher" && (
                  <span className="text-muted-foreground"> (no longer a teacher)</span>
                )}
              </span>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Unassign ${t.email ?? "teacher"}`}
                disabled={unassignTeacher.isPending}
                onClick={() => unassignTeacher.mutate(t.id)}
              >
                <X />
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Select
        value=""
        onValueChange={(teacherId) => assignTeacher.mutate(teacherId)}
        disabled={available.length === 0 || assignTeacher.isPending}
      >
        <SelectTrigger className="w-full" aria-label="Assign a teacher">
          <SelectValue
            placeholder={
              users.isSuccess && available.length === 0
                ? "No other teacher accounts"
                : "Assign a teacher"
            }
          />
        </SelectTrigger>
        <SelectContent>
          {available.map((u) => (
            <SelectItem key={u.id} value={u.id}>
              {u.email ?? u.id}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Pencil } from "lucide-react";
import { useState } from "react";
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
import type { User } from "@/features/users/api";
import { usersQueryOptions, useUpdateUserAccess } from "@/features/users/queries";
import { RoleBadge } from "@/features/users/role-badge";
import { NONE } from "@/features/users/schema";
import { UserAccessForm } from "@/features/users/user-access-form";

export const Route = createFileRoute("/_authed/users/")({
  beforeLoad: requireCapability("manageUsers"),
  loader: ({ context }) => context.queryClient.ensureQueryData(usersQueryOptions()),
  component: UsersPage,
});

function UsersPage() {
  const { userId } = useAccess();
  const { data: users } = useSuspenseQuery(usersQueryOptions());
  const updateAccess = useUpdateUserAccess();
  const [editing, setEditing] = useState<User | null>(null);

  const studentIdsLinkedToOthers = new Set(
    users.flatMap((u) => (u.student_id && u.id !== editing?.id ? [u.student_id] : [])),
  );

  return (
    <>
      <PageHeader
        title="Users"
        description="Choose what each account can see and do. New sign-ups have no access."
      />
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Student record</TableHead>
              <TableHead className="hidden sm:table-cell">Signed up</TableHead>
              <TableHead className="w-12" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {users.map((u) => (
              <TableRow key={u.id}>
                <TableCell className="font-medium">
                  {u.email ?? "—"}
                  {u.id === userId && (
                    <span className="font-normal text-muted-foreground"> (you)</span>
                  )}
                </TableCell>
                <TableCell>
                  <RoleBadge role={u.role} />
                </TableCell>
                <TableCell>
                  {u.student ? (
                    <Link
                      to="/students/$studentId"
                      params={{ studentId: u.student.id }}
                      className="hover:underline"
                    >
                      {u.student.last_name}, {u.student.first_name}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">
                      {u.role === "student" ? "Not linked" : "—"}
                    </span>
                  )}
                </TableCell>
                <TableCell className="hidden text-xs sm:table-cell">
                  {new Date(u.created_at).toLocaleDateString()}
                </TableCell>
                <TableCell>
                  {u.id !== userId && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Edit access for ${u.email ?? "user"}`}
                      onClick={() => setEditing(u)}
                    >
                      <Pencil />
                    </Button>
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
            <DialogTitle>Edit access</DialogTitle>
            <DialogDescription>{editing?.email}</DialogDescription>
          </DialogHeader>
          {editing && (
            <UserAccessForm
              defaultValues={{
                role: editing.role ?? NONE,
                student_id: editing.student_id ?? NONE,
              }}
              unavailableStudentIds={studentIdsLinkedToOthers}
              onSubmit={(values) =>
                updateAccess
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

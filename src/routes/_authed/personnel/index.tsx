import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import { useState } from "react";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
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
import { emptyStaffMember, PersonnelForm } from "@/features/personnel/personnel-form";
import { personnelQueryOptions, useCreateStaffMember } from "@/features/personnel/queries";
import { staffCategories } from "@/features/personnel/schema";

const searchSchema = z.object({
  resigned: z.boolean().optional().catch(undefined),
});

export const Route = createFileRoute("/_authed/personnel/")({
  validateSearch: searchSchema,
  loader: ({ context }) => context.queryClient.ensureQueryData(personnelQueryOptions()),
  component: PersonnelPage,
});

function PersonnelPage() {
  const { resigned = false } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: members } = useSuspenseQuery(personnelQueryOptions());
  const create = useCreateStaffMember();
  const [adding, setAdding] = useState(false);
  const shown = members.filter((m) => (m.employment_status === "resigned") === resigned);

  return (
    <>
      <PageHeader
        title="Personnel"
        description={`${shown.length} ${resigned ? "resigned" : "active"} personnel`}
        actions={
          <>
            <Button
              variant="outline"
              onClick={() => navigate({ search: resigned ? {} : { resigned: true } })}
            >
              {resigned ? "Show active" : "Show resigned"}
            </Button>
            <Button onClick={() => setAdding(true)}>
              <Plus />
              Add personnel
            </Button>
          </>
        }
      />
      <div className="grid gap-6">
        {Object.entries(staffCategories).map(([category, label]) => {
          const group = shown.filter((m) => m.category === category);
          if (group.length === 0) return null;
          return (
            <Card key={category} className="pb-0">
              <CardHeader>
                <CardTitle>
                  {label} ({group.length})
                </CardTitle>
              </CardHeader>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Designation</TableHead>
                    <TableHead>Degree</TableHead>
                    <TableHead>Email</TableHead>
                    <TableHead>Mobile</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {group.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell>
                        <Link
                          to="/personnel/$staffId"
                          params={{ staffId: m.id }}
                          className="font-medium hover:underline"
                        >
                          {m.last_name}, {m.first_name}
                        </Link>
                        {m.is_licensed && (
                          <Badge variant="secondary" className="ml-2">
                            LPT
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="whitespace-normal">{m.designation ?? "—"}</TableCell>
                      <TableCell className="whitespace-normal">{m.degree ?? "—"}</TableCell>
                      <TableCell>{m.email ?? "—"}</TableCell>
                      <TableCell>{m.mobile ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          );
        })}
        {shown.length === 0 && (
          <p className="text-muted-foreground">
            {resigned
              ? "No resigned personnel."
              : "No personnel yet. Add them or import the workbook."}
          </p>
        )}
      </div>
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add personnel</DialogTitle>
            <DialogDescription>
              Teachers, office staff, maintenance and administrators.
            </DialogDescription>
          </DialogHeader>
          {adding && (
            <PersonnelForm
              defaultValues={emptyStaffMember}
              submitLabel="Add"
              onSubmit={(values) =>
                create
                  .mutateAsync(values)
                  .then((m) => navigate({ to: "/personnel/$staffId", params: { staffId: m.id } }))
                  .catch(() => undefined)
              }
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

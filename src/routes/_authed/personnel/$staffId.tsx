import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { Trash2 } from "lucide-react";
import { ConfirmDelete } from "@/components/confirm-delete";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AuditTable } from "@/features/audit/audit-table";
import { rowAuditQueryOptions } from "@/features/audit/queries";
import { toFormValues } from "@/features/personnel/api";
import { PersonnelForm } from "@/features/personnel/personnel-form";
import {
  staffMemberQueryOptions,
  useDeleteStaffMember,
  useUpdateStaffMember,
} from "@/features/personnel/queries";
import { staffCategories } from "@/features/personnel/schema";
import { gradeLabel } from "@/lib/grade-levels";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_authed/personnel/$staffId")({
  loader: async ({ context, params }) => {
    const [member] = await Promise.all([
      context.queryClient.ensureQueryData(staffMemberQueryOptions(params.staffId)),
      context.queryClient.ensureQueryData(rowAuditQueryOptions("staff_members", params.staffId)),
    ]);
    if (!member) throw notFound();
  },
  head: () => pageTitle("Personnel record"),
  component: StaffMemberPage,
});

function StaffMemberPage() {
  const { staffId } = Route.useParams();
  const navigate = useNavigate();
  const { data: member } = useSuspenseQuery(staffMemberQueryOptions(staffId));
  const { data: audit } = useSuspenseQuery(rowAuditQueryOptions("staff_members", staffId));
  const update = useUpdateStaffMember(staffId);
  const remove = useDeleteStaffMember();

  if (!member) return null;
  const { sections, ...details } = member;
  const advising = sections.filter((s) => s.school_year?.is_current);

  return (
    <>
      <PageHeader
        title={`${member.first_name} ${member.last_name}`}
        description={[
          staffCategories[member.category as keyof typeof staffCategories] ?? member.category,
          member.designation,
          member.employment_status === "resigned" ? "Resigned" : null,
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <ConfirmDelete
            title="Delete personnel?"
            description="This record will be permanently removed. Sections they advise keep the adviser's name but lose the link."
            onConfirm={() =>
              remove.mutate(staffId, {
                onSuccess: () => navigate({ to: "/personnel", ignoreBlocker: true }),
              })
            }
            trigger={
              <Button variant="destructive">
                <Trash2 />
                Delete
              </Button>
            }
          />
        }
      />
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <PersonnelForm
              key={details.updated_at}
              defaultValues={toFormValues(details)}
              submitLabel="Save changes"
              onSubmit={(values) => update.mutateAsync(values).catch(() => undefined)}
            />
          </CardContent>
        </Card>
        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Advisory</CardTitle>
              <CardDescription>
                {advising.length === 0 ? "Not an adviser this school year." : null}
              </CardDescription>
            </CardHeader>
            {advising.length > 0 && (
              <CardContent>
                <ul className="grid gap-1">
                  {advising.map((s) => (
                    <li key={s.id}>
                      <Link
                        to="/sections/$sectionId"
                        params={{ sectionId: s.id }}
                        className="hover:underline"
                      >
                        {s.program === "sned" ? "SNED" : gradeLabel(s.grade ?? 0)} – {s.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </CardContent>
            )}
          </Card>
          <Card className="pb-0">
            <CardHeader>
              <CardTitle>Changes</CardTitle>
            </CardHeader>
            <AuditTable entries={audit} showTable={false} />
          </Card>
        </div>
      </div>
    </>
  );
}

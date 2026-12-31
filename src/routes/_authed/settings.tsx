import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AuditTable } from "@/features/audit/audit-table";
import { recentAuditQueryOptions } from "@/features/audit/queries";
import {
  schoolProfileQueryOptions,
  useUpdateSchoolProfile,
} from "@/features/school-profile/queries";
import { SchoolProfileForm } from "@/features/school-profile/school-profile-form";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_authed/settings")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(schoolProfileQueryOptions()),
      context.queryClient.ensureQueryData(recentAuditQueryOptions()),
    ]),
  head: () => pageTitle("Settings"),
  component: SettingsPage,
});

function SettingsPage() {
  const { data: profile } = useSuspenseQuery(schoolProfileQueryOptions());
  const { data: audit } = useSuspenseQuery(recentAuditQueryOptions());
  const updateProfile = useUpdateSchoolProfile();

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>School profile</CardTitle>
            <CardDescription>Shown in the header of every printed report.</CardDescription>
          </CardHeader>
          <CardContent>
            <SchoolProfileForm
              profile={profile}
              onSubmit={(values) => updateProfile.mutateAsync(values).catch(() => null)}
            />
          </CardContent>
        </Card>
        <Card className="pb-0">
          <CardHeader>
            <CardTitle>Recent changes</CardTitle>
            <CardDescription>The last 50 changes made by any staff member.</CardDescription>
          </CardHeader>
          <AuditTable entries={audit} />
        </Card>
      </div>
    </>
  );
}

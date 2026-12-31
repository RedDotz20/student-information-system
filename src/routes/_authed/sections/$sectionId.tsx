import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { Printer, Trash2 } from "lucide-react";
import { ConfirmDelete } from "@/components/confirm-delete";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { StatusBadge } from "@/features/enrollments/status-badge";
import { personnelQueryOptions } from "@/features/personnel/queries";
import { adviserOptions } from "@/features/personnel/schema";
import { ReportFooter, ReportHeader } from "@/features/school-profile/report-header";
import type { getSection } from "@/features/sections/api";
import { activeStatuses, listName, splitBySex } from "@/features/sections/class-list";
import {
  sectionQueryOptions,
  useDeleteSection,
  useUpdateSection,
} from "@/features/sections/queries";
import { SectionForm } from "@/features/sections/section-form";
import { gradeLabel, strands } from "@/lib/grade-levels";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_authed/sections/$sectionId")({
  loader: async ({ context, params }) => {
    const [section] = await Promise.all([
      context.queryClient.ensureQueryData(sectionQueryOptions(params.sectionId)),
      context.queryClient.ensureQueryData(personnelQueryOptions()),
    ]);
    if (!section) throw notFound();
  },
  head: () => pageTitle("Section"),
  component: SectionPage,
});

function SectionPage() {
  const { sectionId } = Route.useParams();
  const navigate = useNavigate();
  const { data: section } = useSuspenseQuery(sectionQueryOptions(sectionId));
  const { data: personnel } = useSuspenseQuery(personnelQueryOptions());
  const updateSection = useUpdateSection(sectionId);
  const deleteSection = useDeleteSection();

  if (!section) return null;
  const isSned = section.program === "sned";
  const members = isSned ? section.sned : section.homeroom;
  const active = members.filter((m) => activeStatuses.includes(m.status));
  const inactive = members.filter((m) => !activeStatuses.includes(m.status));
  const groups = splitBySex(active);
  const heading = `${isSned ? "SNED" : gradeLabel(section.grade ?? 0)} - ${section.name}`;

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={heading}
          description={`SY ${section.school_year?.name ?? ""} · ${active.length} learner${active.length === 1 ? "" : "s"}`}
          actions={
            <>
              <Button variant="outline" onClick={() => window.print()}>
                <Printer />
                Print class list
              </Button>
              <ConfirmDelete
                title="Delete section?"
                description="Learners in this section stay enrolled but will have no section assigned."
                onConfirm={() =>
                  deleteSection.mutate(sectionId, {
                    onSuccess: () => navigate({ to: "/sections", ignoreBlocker: true }),
                  })
                }
                trigger={
                  <Button variant="destructive">
                    <Trash2 />
                    Delete
                  </Button>
                }
              />
            </>
          }
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr] print:block">
        <div className="min-w-0">
          <ReportHeader title={heading} subtitle={`SY ${section.school_year?.name ?? ""}`} />
          <dl className="mb-4 hidden grid-cols-3 gap-2 text-sm print:grid">
            <div>Adviser: {section.adviser_name ?? ""}</div>
            <div>Room No. {section.room ?? ""}</div>
            <div>Time: {section.schedule ?? ""}</div>
          </dl>
          <Card className="py-0 print:border-0 print:shadow-none">
            <Table aria-label="Class list">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">No.</TableHead>
                  <TableHead>Learner</TableHead>
                  {isSned && <TableHead>Grade</TableHead>}
                  <TableHead>LRN</TableHead>
                  <TableHead className="print:hidden">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(
                  [
                    ["MALE", groups.male],
                    ["FEMALE", groups.female],
                    ["SEX NOT RECORDED", groups.unspecified],
                  ] as const
                ).map(([label, rows]) =>
                  rows.length === 0 && label === "SEX NOT RECORDED" ? null : (
                    <ClassGroup key={label} label={label} rows={rows} showGrade={isSned} />
                  ),
                )}
              </TableBody>
            </Table>
          </Card>
          <ReportFooter />
          {inactive.length > 0 && (
            <p className="mt-3 text-muted-foreground text-sm print:hidden">
              Not listed: {inactive.length} cancelled, dropped or transferred learner
              {inactive.length === 1 ? "" : "s"}.
            </p>
          )}
        </div>
        <Card className="content-start print:hidden">
          <CardHeader>
            <CardTitle>Section details</CardTitle>
          </CardHeader>
          <CardContent>
            <SectionForm
              key={section.updated_at}
              defaultValues={{
                name: section.name,
                program: isSned ? "sned" : "regular",
                grade: section.grade,
                room: section.room ?? "",
                adviser_id: section.adviser_id ?? "",
                adviser_name: section.adviser_name ?? "",
                schedule: section.schedule ?? "",
              }}
              advisers={adviserOptions(personnel, section.adviser_id)}
              submitLabel="Save section"
              onSubmit={(values) => updateSection.mutateAsync(values).catch(() => undefined)}
            />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

type Enrollee = NonNullable<Awaited<ReturnType<typeof getSection>>>["homeroom"][number];
type Member = Enrollee & { student: NonNullable<Enrollee["student"]> };

function ClassGroup({
  label,
  rows,
  showGrade,
}: {
  label: string;
  rows: readonly Member[];
  showGrade: boolean;
}) {
  return (
    <>
      <TableRow className="bg-muted/50 hover:bg-muted/50">
        <TableCell colSpan={showGrade ? 5 : 4} className="font-semibold">
          {label} ({rows.length})
        </TableCell>
      </TableRow>
      {rows.map((m, i) => (
        <TableRow key={m.id}>
          <TableCell className="tabular-nums">{i + 1}</TableCell>
          <TableCell>
            <Link
              to="/students/$studentId"
              params={{ studentId: m.student.id }}
              className="record-link"
            >
              {listName(m.student)}
            </Link>
            {m.strand && (
              <span className="text-muted-foreground">
                {" "}
                · {strands[m.strand as keyof typeof strands] ?? m.strand}
              </span>
            )}
          </TableCell>
          {showGrade && <TableCell>{gradeLabel(m.grade)}</TableCell>}
          <TableCell className="font-mono text-xs">{m.student.lrn ?? ""}</TableCell>
          <TableCell className="print:hidden">
            <StatusBadge status={m.status} />
          </TableCell>
        </TableRow>
      ))}
    </>
  );
}

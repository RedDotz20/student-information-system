import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus } from "lucide-react";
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
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { personnelQueryOptions } from "@/features/personnel/queries";
import { adviserOptions } from "@/features/personnel/schema";
import { currentSchoolYearQueryOptions } from "@/features/school-years/queries";
import { countBySex } from "@/features/sections/class-list";
import { sectionsQueryOptions, useCreateSection } from "@/features/sections/queries";
import { emptySection, SectionForm } from "@/features/sections/section-form";
import { gradeLabel } from "@/lib/grade-levels";

export const Route = createFileRoute("/_authed/sections/")({
  loader: async ({ context }) => {
    const year = await context.queryClient.ensureQueryData(currentSchoolYearQueryOptions());
    await Promise.all([
      context.queryClient.ensureQueryData(sectionsQueryOptions(year.id)),
      context.queryClient.ensureQueryData(personnelQueryOptions()),
    ]);
  },
  component: SectionsPage,
});

function SectionsPage() {
  const { data: year } = useSuspenseQuery(currentSchoolYearQueryOptions());
  const { data: sections } = useSuspenseQuery(sectionsQueryOptions(year.id));
  const { data: personnel } = useSuspenseQuery(personnelQueryOptions());
  const createSection = useCreateSection(year.id);
  const [open, setOpen] = useState(false);

  return (
    <>
      <PageHeader
        title="Sections"
        description={`SY ${year.name} · ${sections.length} section${sections.length === 1 ? "" : "s"}`}
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button>
                <Plus />
                New section
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>New section</DialogTitle>
                <DialogDescription>For school year {year.name}.</DialogDescription>
              </DialogHeader>
              <SectionForm
                defaultValues={emptySection}
                advisers={adviserOptions(personnel)}
                submitLabel="Create section"
                onSubmit={(values) =>
                  createSection
                    .mutateAsync(values)
                    .then(() => setOpen(false))
                    .catch(() => undefined)
                }
              />
            </DialogContent>
          </Dialog>
        }
      />
      <Card className="py-0">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Grade</TableHead>
              <TableHead>Section</TableHead>
              <TableHead>Adviser</TableHead>
              <TableHead>Room</TableHead>
              <TableHead>Time</TableHead>
              <TableHead className="text-right">Male</TableHead>
              <TableHead className="text-right">Female</TableHead>
              <TableHead className="text-right">Total</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {sections.length === 0 && (
              <TableRow>
                <TableCell colSpan={8} className="py-10 text-center text-muted-foreground">
                  No sections for {year.name} yet.
                </TableCell>
              </TableRow>
            )}
            {sections.map((s) => {
              const counts = countBySex(s.program === "sned" ? s.sned : s.homeroom);
              return (
                <TableRow key={s.id}>
                  <TableCell>{s.grade === null ? "SNED" : gradeLabel(s.grade)}</TableCell>
                  <TableCell>
                    <Link
                      to="/sections/$sectionId"
                      params={{ sectionId: s.id }}
                      className="font-medium hover:underline"
                    >
                      {s.name}
                    </Link>
                  </TableCell>
                  <TableCell>{s.adviser_name ?? "—"}</TableCell>
                  <TableCell>{s.room ?? "—"}</TableCell>
                  <TableCell className="whitespace-nowrap">{s.schedule ?? "—"}</TableCell>
                  <TableCell className="text-right tabular-nums">{counts.male}</TableCell>
                  <TableCell className="text-right tabular-nums">{counts.female}</TableCell>
                  <TableCell className="text-right tabular-nums">{counts.total}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
    </>
  );
}

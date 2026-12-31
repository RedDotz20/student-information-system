import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  schoolDaysQueryOptions,
  sectionRecordsQueryOptions,
  subjectsQueryOptions,
} from "@/features/grades/queries";
import { AttendanceSheet, CoreValuesSheet, GradeSheet } from "@/features/grades/sheets";
import { currentSchoolYearQueryOptions } from "@/features/school-years/queries";
import { sectionsQueryOptions } from "@/features/sections/queries";
import { gradeLabel } from "@/lib/grade-levels";
import { pageTitle } from "@/lib/page-title";

const tabs = { grades: "Grades", attendance: "Attendance", values: "Core values" } as const;
type Tab = keyof typeof tabs;

const searchSchema = z.object({
  section: z.uuid().optional().catch(undefined),
  tab: z.enum(["grades", "attendance", "values"]).optional().catch(undefined),
  quarter: z.number().int().min(1).max(4).optional().catch(undefined),
});

export const Route = createFileRoute("/_authed/grades")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ section: search.section }),
  loader: async ({ context, deps }) => {
    const year = await context.queryClient.ensureQueryData(currentSchoolYearQueryOptions());
    await Promise.all([
      context.queryClient.ensureQueryData(sectionsQueryOptions(year.id)),
      context.queryClient.ensureQueryData(subjectsQueryOptions(year.id)),
      context.queryClient.ensureQueryData(schoolDaysQueryOptions(year.id)),
      deps.section && context.queryClient.ensureQueryData(sectionRecordsQueryOptions(deps.section)),
    ]);
  },
  head: () => pageTitle("Grades"),
  component: GradesPage,
});

function GradesPage() {
  const { section: sectionId, tab = "grades", quarter = 1 } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: year } = useSuspenseQuery(currentSchoolYearQueryOptions());
  const { data: sections } = useSuspenseQuery(sectionsQueryOptions(year.id));
  // Report cards with number grades start at Grade 1; Nursery, Kinder and SNED are left out.
  const graded = sections.filter((s) => s.program === "regular" && (s.grade ?? 0) >= 1);
  const section = graded.find((s) => s.id === sectionId);

  return (
    <>
      <PageHeader
        title="Grades"
        description={`Quarterly grades, attendance and core values for the SF9, SY ${year.name}.`}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/subjects" search={{ grade: section?.grade ?? undefined }}>
                Subjects
              </Link>
            </Button>
            {section && (
              <Button variant="outline" asChild>
                <Link to="/report-cards" search={{ section: section.id }}>
                  <Printer />
                  SF9 report cards
                </Link>
              </Button>
            )}
          </>
        }
      />
      <div className="mb-6 flex flex-wrap items-end gap-4">
        <div className="grid gap-2">
          <Label htmlFor="grades-section">Section</Label>
          <Select
            value={section?.id ?? ""}
            onValueChange={(v) => navigate({ search: (s) => ({ ...s, section: v }) })}
          >
            <SelectTrigger id="grades-section" className="w-56">
              <SelectValue placeholder="Pick a section" />
            </SelectTrigger>
            <SelectContent>
              {graded.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {gradeLabel(s.grade ?? 0)} – {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {section && tab !== "attendance" && (
          <div className="grid gap-2">
            <Label htmlFor="grades-quarter">Quarter</Label>
            <Select
              value={String(quarter)}
              onValueChange={(v) => navigate({ search: (s) => ({ ...s, quarter: Number(v) }) })}
            >
              <SelectTrigger id="grades-quarter" className="w-32">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 4].map((q) => (
                  <SelectItem key={q} value={String(q)}>
                    Quarter {q}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        {section && (
          <nav aria-label="Sheet" className="flex gap-1 rounded-lg bg-muted p-1">
            {(Object.keys(tabs) as Tab[]).map((t) => (
              <Button
                key={t}
                size="sm"
                variant={t === tab ? "default" : "ghost"}
                aria-current={t === tab ? "page" : undefined}
                onClick={() => navigate({ search: (s) => ({ ...s, tab: t }) })}
              >
                {tabs[t]}
              </Button>
            ))}
          </nav>
        )}
      </div>
      {graded.length === 0 && (
        <p className="text-muted-foreground">No Grade 1-12 sections for SY {year.name} yet.</p>
      )}
      {section && (
        <SectionSheet
          // A new key resets unsaved drafts when the section, sheet or quarter changes.
          key={`${section.id}-${tab}-${quarter}`}
          sectionId={section.id}
          grade={section.grade ?? 0}
          tab={tab}
          quarter={quarter}
          schoolYear={year}
        />
      )}
    </>
  );
}

function SectionSheet({
  sectionId,
  grade,
  tab,
  quarter,
  schoolYear,
}: {
  sectionId: string;
  grade: number;
  tab: Tab;
  quarter: number;
  schoolYear: { id: string; name: string };
}) {
  const { data: records } = useSuspenseQuery(sectionRecordsQueryOptions(sectionId));
  const { data: subjects } = useSuspenseQuery(subjectsQueryOptions(schoolYear.id));
  const { data: schoolDays } = useSuspenseQuery(schoolDaysQueryOptions(schoolYear.id));
  if (records.length === 0) {
    return <p className="text-muted-foreground">No learners in this section yet.</p>;
  }
  if (tab === "attendance") {
    return <AttendanceSheet records={records} schoolDays={schoolDays} schoolYear={schoolYear} />;
  }
  if (tab === "values") return <CoreValuesSheet records={records} quarter={quarter} />;
  return (
    <GradeSheet
      records={records}
      subjects={subjects.filter((s) => s.grade === grade)}
      quarter={quarter}
    />
  );
}

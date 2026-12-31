import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Printer } from "lucide-react";
import { z } from "zod";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import {
  schoolDaysQueryOptions,
  sectionRecordsQueryOptions,
  subjectsQueryOptions,
} from "@/features/grades/queries";
import { ReportCard } from "@/features/grades/report-card";
import { orderedLearners } from "@/features/grades/sheets";
import { schoolProfileQueryOptions } from "@/features/school-profile/queries";
import { sectionQueryOptions } from "@/features/sections/queries";
import { gradeLabel } from "@/lib/grade-levels";
import { pageTitle } from "@/lib/page-title";

const searchSchema = z.object({ section: z.uuid().catch("") });

export const Route = createFileRoute("/_authed/report-cards")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({ section: search.section }),
  loader: async ({ context, deps }) => {
    if (!deps.section) throw notFound();
    const section = await context.queryClient.ensureQueryData(sectionQueryOptions(deps.section));
    if (!section || section.grade === null || section.grade < 1) throw notFound();
    await Promise.all([
      context.queryClient.ensureQueryData(sectionRecordsQueryOptions(deps.section)),
      context.queryClient.ensureQueryData(subjectsQueryOptions(section.school_year_id)),
      context.queryClient.ensureQueryData(schoolDaysQueryOptions(section.school_year_id)),
      context.queryClient.ensureQueryData(schoolProfileQueryOptions()),
    ]);
  },
  head: () => pageTitle("Report cards"),
  component: ReportCardsPage,
});

function ReportCardsPage() {
  const { section: sectionId } = Route.useSearch();
  const { data: section } = useSuspenseQuery(sectionQueryOptions(sectionId));
  const { data: records } = useSuspenseQuery(sectionRecordsQueryOptions(sectionId));
  const yearId = section?.school_year_id ?? "";
  const { data: subjects } = useSuspenseQuery(subjectsQueryOptions(yearId));
  const { data: schoolDays } = useSuspenseQuery(schoolDaysQueryOptions(yearId));
  const { data: profile } = useSuspenseQuery(schoolProfileQueryOptions());
  if (!section || section.grade === null) return null;
  const grade = section.grade;
  const learners = orderedLearners(records);
  const today = new Date();

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title={`SF9 report cards – ${gradeLabel(grade)} ${section.name}`}
          description={`${learners.length} learner${learners.length === 1 ? "" : "s"}, one page each, SY ${section.school_year?.name ?? ""}.`}
          actions={
            <>
              <Button variant="outline" asChild>
                <Link to="/grades" search={{ section: sectionId }}>
                  Back to grades
                </Link>
              </Button>
              <Button onClick={() => window.print()} disabled={learners.length === 0}>
                <Printer />
                Print
              </Button>
            </>
          }
        />
      </div>
      {learners.length === 0 && (
        <p className="text-muted-foreground">No learners in this section yet.</p>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 print:block">
        {learners.map((l) => (
          <ReportCard
            key={l.id}
            learner={l}
            section={{ name: section.name, grade, adviser_name: section.adviser_name }}
            subjects={subjects.filter((s) => s.grade === grade)}
            schoolDays={schoolDays}
            profile={profile}
            schoolYearName={section.school_year?.name ?? ""}
            today={today}
          />
        ))}
      </div>
    </>
  );
}

import { createFileRoute, Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/page-header";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { personnelReports } from "@/features/reports/personnel-reports";
import { rosterReports } from "@/features/reports/roster-reports";

export const Route = createFileRoute("/_authed/reports/")({
  component: ReportsPage,
});

// The link's ::after covers the card so the whole card is clickable with one tab stop.
const stretched = "after:absolute after:inset-0";

function ReportsPage() {
  return (
    <>
      <PageHeader title="Reports" description="Printable lists for the registrar." />
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <ReportCard description="Learners who still have documents to submit.">
          <Link to="/documents" className={stretched}>
            Incomplete documents
          </Link>
        </ReportCard>
        {Object.entries(rosterReports).map(([id, report]) => (
          <ReportCard key={id} description={report.description}>
            <Link to="/reports/$report" params={{ report: id }} className={stretched}>
              {report.title}
            </Link>
          </ReportCard>
        ))}
        {Object.entries(personnelReports).map(([id, report]) => (
          <ReportCard key={id} description={report.description}>
            <Link to="/reports/personnel/$report" params={{ report: id }} className={stretched}>
              {report.title}
            </Link>
          </ReportCard>
        ))}
      </ul>
    </>
  );
}

function ReportCard({ description, children }: { description: string; children: ReactNode }) {
  return (
    <li>
      <Card className="relative h-full transition-colors hover:bg-accent">
        <CardHeader>
          <CardTitle>{children}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
      </Card>
    </li>
  );
}

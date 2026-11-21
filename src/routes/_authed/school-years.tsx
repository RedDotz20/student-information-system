import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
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
import {
  schoolYearsQueryOptions,
  useCreateSchoolYear,
  useSetCurrentSchoolYear,
} from "@/features/school-years/queries";
import { nextSchoolYearName } from "@/features/school-years/schema";
import { SchoolYearForm } from "@/features/school-years/school-year-form";

export const Route = createFileRoute("/_authed/school-years")({
  loader: ({ context }) => context.queryClient.ensureQueryData(schoolYearsQueryOptions()),
  component: SchoolYearsPage,
});

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const formatDate = (d: string | null) => (d ? dateFormat.format(new Date(`${d}T00:00`)) : "—");

function SchoolYearsPage() {
  const { data: years } = useSuspenseQuery(schoolYearsQueryOptions());
  const createYear = useCreateSchoolYear();
  const setCurrent = useSetCurrentSchoolYear();
  const latest = years[0]?.name;

  return (
    <>
      <PageHeader
        title="School years"
        description="The current school year is the one enrollment, sections and reports use."
      />
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card className="py-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>School year</TableHead>
                <TableHead>First day</TableHead>
                <TableHead>Last day</TableHead>
                <TableHead className="w-40" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {years.map((y) => (
                <TableRow key={y.id}>
                  <TableCell className="font-medium">
                    {y.name} {y.is_current && <Badge className="ml-2">Current</Badge>}
                  </TableCell>
                  <TableCell>{formatDate(y.start_date)}</TableCell>
                  <TableCell>{formatDate(y.end_date)}</TableCell>
                  <TableCell className="text-right">
                    {!y.is_current && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={setCurrent.isPending}
                        onClick={() => setCurrent.mutate(y.id)}
                      >
                        Make current
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Add a school year</CardTitle>
          </CardHeader>
          <CardContent>
            <SchoolYearForm
              key={latest}
              defaultValues={{
                name: latest ? nextSchoolYearName(latest) : "",
                start_date: "",
                end_date: "",
              }}
              submitLabel="Add school year"
              onSubmit={(values) => createYear.mutateAsync(values).catch(() => null)}
            />
          </CardContent>
        </Card>
      </div>
    </>
  );
}

import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { PageHeader } from "@/components/page-header";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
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
  useRolloverSchoolYear,
  useSetCurrentSchoolYear,
} from "@/features/school-years/queries";
import { nextSchoolYearName } from "@/features/school-years/schema";
import { SchoolYearForm } from "@/features/school-years/school-year-form";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_authed/school-years")({
  loader: ({ context }) => context.queryClient.ensureQueryData(schoolYearsQueryOptions()),
  head: () => pageTitle("School years"),
  component: SchoolYearsPage,
});

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const formatDate = (d: string | null) => (d ? dateFormat.format(new Date(`${d}T00:00`)) : "—");

function SchoolYearsPage() {
  const { data: years } = useSuspenseQuery(schoolYearsQueryOptions());
  const createYear = useCreateSchoolYear();
  const setCurrent = useSetCurrentSchoolYear();
  const rollover = useRolloverSchoolYear();
  const latest = years[0]?.name;

  return (
    <>
      <PageHeader
        title="School years"
        description="The current school year is the one enrollment, sections and reports use."
      />
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card className="py-0">
          <Table aria-label="School years">
            <TableHeader>
              <TableRow>
                <TableHead>School year</TableHead>
                <TableHead>First day</TableHead>
                <TableHead>Last day</TableHead>
                <TableHead className="w-80">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {years.map((y, i) => (
                <TableRow key={y.id}>
                  <TableCell className="font-medium">
                    {y.name} {y.is_current && <Badge className="ml-2">Current</Badge>}
                  </TableCell>
                  <TableCell>{formatDate(y.start_date)}</TableCell>
                  <TableCell>{formatDate(y.end_date)}</TableCell>
                  <TableCell className="space-x-2 text-right">
                    {years[i + 1] && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button variant="outline" size="sm" disabled={rollover.isPending}>
                            Roll over from {years[i + 1].name}
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>
                              Roll over {years[i + 1].name} into {y.name}?
                            </AlertDialogTitle>
                            <AlertDialogDescription>
                              Copies the sections (without advisers) and adds every learner who was
                              enrolled in {years[i + 1].name} to the next grade as "for
                              confirmation". Grade 12 learners are left out. Learners already in{" "}
                              {y.name} are not changed, so it is safe to run again.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => rollover.mutate({ from: years[i + 1].id, to: y.id })}
                            >
                              Roll over
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )}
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

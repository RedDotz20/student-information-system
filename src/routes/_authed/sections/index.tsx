import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Trash2 } from "lucide-react";
import { useCallback, useState } from "react";
import { z } from "zod";
import { ConfirmDelete } from "@/components/confirm-delete";
import { type Column, DataTable } from "@/components/data-table/data-table";
import { exportList } from "@/components/data-table/export-list";
import { defaultPageSize, listSearchSchema, parseSort } from "@/components/data-table/list-params";
import {
  FilterSelect,
  ResetFilters,
  SearchInput,
  toOptions,
} from "@/components/data-table/toolbar";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { personnelQueryOptions } from "@/features/personnel/queries";
import { adviserOptions } from "@/features/personnel/schema";
import { ExportButton } from "@/features/reports/export-button";
import { currentSchoolYearQueryOptions } from "@/features/school-years/queries";
import {
  listSectionsPage,
  type SectionListParams,
  type SectionListRow,
  sectionSortKeys,
  suggestSections,
} from "@/features/sections/api";
import { countBySex } from "@/features/sections/class-list";
import {
  sectionsPageQueryOptions,
  useCreateSection,
  useDeleteSections,
} from "@/features/sections/queries";
import { programs } from "@/features/sections/schema";
import { emptySection, SectionForm } from "@/features/sections/section-form";
import { allGrades, gradeLabel } from "@/lib/grade-levels";
import { pageTitle } from "@/lib/page-title";

const searchSchema = listSearchSchema.extend({
  grade: z.number().int().min(-1).max(12).optional().catch(undefined),
  program: z.enum(["regular", "sned"]).optional().catch(undefined),
});
type SectionsSearch = z.infer<typeof searchSchema>;

const toParams = (s: SectionsSearch): SectionListParams => ({
  q: s.q ?? "",
  grade: s.grade,
  program: s.program,
  sort: parseSort(s.sort, sectionSortKeys, { key: "grade", desc: false }),
  page: s.page ?? 1,
  size: s.size ?? defaultPageSize,
});

export const Route = createFileRoute("/_authed/sections/")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => toParams(search),
  loader: async ({ context, deps }) => {
    const year = await context.queryClient.ensureQueryData(currentSchoolYearQueryOptions());
    await Promise.all([
      context.queryClient.ensureQueryData(sectionsPageQueryOptions(year.id, deps)),
      context.queryClient.ensureQueryData(personnelQueryOptions()),
    ]);
  },
  head: () => pageTitle("Sections"),
  component: SectionsPage,
});

const gradeOptions = allGrades.map((g) => ({ value: String(g), label: gradeLabel(g) }));
const counts = (s: SectionListRow) => countBySex(s.program === "sned" ? s.sned : s.homeroom);

const columns: Column<SectionListRow>[] = [
  {
    id: "grade",
    header: "Grade",
    exportValue: (s) => (s.grade === null ? "SNED" : gradeLabel(s.grade)),
    sortKey: "grade",
    className: "whitespace-nowrap",
    cell: (s) => (s.grade === null ? "SNED" : gradeLabel(s.grade)),
  },
  {
    id: "name",
    header: "Section",
    exportValue: (s) => s.name,
    sortKey: "name",
    pinned: true,
    cell: (s) => (
      <Link
        to="/sections/$sectionId"
        params={{ sectionId: s.id }}
        className="font-medium hover:underline"
      >
        {s.name}
      </Link>
    ),
  },
  {
    id: "adviser",
    header: "Adviser",
    exportValue: (s) => s.adviser_name,
    sortKey: "adviser_name",
    cell: (s) => s.adviser_name ?? "—",
  },
  {
    id: "room",
    header: "Room",
    exportValue: (s) => s.room,
    sortKey: "room",
    cell: (s) => s.room ?? "—",
  },
  {
    id: "schedule",
    header: "Time",
    exportValue: (s) => s.schedule,
    className: "whitespace-nowrap",
    cell: (s) => s.schedule ?? "—",
  },
  {
    id: "male",
    header: "Male",
    exportValue: (s) => counts(s).male,
    align: "right",
    cell: (s) => counts(s).male,
  },
  {
    id: "female",
    header: "Female",
    exportValue: (s) => counts(s).female,
    align: "right",
    cell: (s) => counts(s).female,
  },
  {
    id: "total",
    header: "Total",
    exportValue: (s) => counts(s).total,
    align: "right",
    cell: (s) => <span className="font-medium">{counts(s).total}</span>,
  },
];

function SectionsPage() {
  const search = Route.useSearch();
  const params = toParams(search);
  const navigate = Route.useNavigate();
  const { data: year } = useSuspenseQuery(currentSchoolYearQueryOptions());
  const { data } = useSuspenseQuery(sectionsPageQueryOptions(year.id, params));
  const { data: personnel } = useSuspenseQuery(personnelQueryOptions());
  const createSection = useCreateSection(year.id);
  const deleteSections = useDeleteSections();
  const [open, setOpen] = useState(false);

  const setFilters = useCallback(
    (patch: Partial<SectionsSearch>, replace = false) =>
      void navigate({ search: (prev) => ({ ...prev, ...patch, page: undefined }), replace }),
    [navigate],
  );
  const setQuery = useCallback(
    (q: string) => setFilters({ q: q || undefined }, true),
    [setFilters],
  );
  const setPage = useCallback(
    (page: number) =>
      void navigate({ search: (prev) => ({ ...prev, page: page > 1 ? page : undefined }) }),
    [navigate],
  );

  const { q, grade, program } = search;
  const filtered = Boolean(q) || grade !== undefined || program !== undefined;

  return (
    <>
      <PageHeader
        title="Sections"
        description={`School year ${year.name} · ${data.total}${filtered ? " matching" : ""} section${data.total === 1 ? "" : "s"}. Head counts include enrolled and for-confirmation learners.`}
        actions={
          <>
            <ExportButton
              disabled={data.total === 0}
              onExport={() =>
                exportList(
                  `sections-${year.name}.xlsx`,
                  `Sections ${year.name}`,
                  columns,
                  (page, size) => listSectionsPage(year.id, { ...params, page, size }),
                )
              }
            />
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
          </>
        }
      />
      <DataTable
        label="Sections"
        storageKey="sections"
        columns={columns}
        rows={data.rows}
        total={data.total}
        rowId={(s) => s.id}
        rowLabel={(s) => `section ${s.name}`}
        page={params.page}
        size={params.size}
        sort={params.sort}
        onSortChange={(sort) => setFilters({ sort })}
        onPageChange={setPage}
        onSizeChange={(size) => setFilters({ size: size === defaultPageSize ? undefined : size })}
        selectionKey={JSON.stringify([q, grade, program])}
        toolbar={
          <>
            <SearchInput
              label="Search sections"
              placeholder="Search section, room or adviser"
              value={q ?? ""}
              onChange={setQuery}
              suggest={{
                key: ["sections", year.id],
                fetch: (term) => suggestSections(year.id, term),
              }}
            />
            <ResetFilters
              disabled={!filtered}
              onReset={() => setFilters({ q: undefined, grade: undefined, program: undefined })}
            />
            <FilterSelect
              label="Grade"
              value={grade === undefined ? undefined : String(grade)}
              options={gradeOptions}
              onChange={(v) => setFilters({ grade: v === undefined ? undefined : Number(v) })}
            />
            <FilterSelect
              label="Program"
              value={program}
              options={toOptions(programs)}
              onChange={(v) => setFilters({ program: v as SectionsSearch["program"] })}
            />
          </>
        }
        bulkActions={(ids, clear) => (
          <ConfirmDelete
            title={`Delete ${ids.length} section${ids.length === 1 ? "" : "s"}?`}
            description="Learners in these sections stay enrolled but will have no section assigned."
            onConfirm={() => deleteSections.mutate(ids, { onSuccess: clear })}
            trigger={
              <Button variant="destructive" size="sm" disabled={deleteSections.isPending}>
                <Trash2 />
                Delete
              </Button>
            }
          />
        )}
        empty={
          filtered
            ? "No sections match these filters."
            : `No sections for ${year.name} yet. Create one to start assigning learners.`
        }
      />
    </>
  );
}

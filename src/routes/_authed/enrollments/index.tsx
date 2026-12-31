import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronDown, Pencil, Trash2 } from "lucide-react";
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
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  type EnrollmentListParams,
  type EnrollmentListRow,
  enrollmentSortKeys,
  listEnrollmentsPage,
  suggestEnrolledLearners,
  toFormValues,
} from "@/features/enrollments/api";
import { EnrollmentForm } from "@/features/enrollments/enrollment-form";
import {
  enrollmentsPageQueryOptions,
  useDeleteEnrollment,
  useDeleteEnrollments,
  useSetEnrollmentsStatus,
  useUpdateEnrollment,
} from "@/features/enrollments/queries";
import {
  type EnrollmentStatus,
  enrollmentStatuses,
  studentTypes,
} from "@/features/enrollments/schema";
import { StatusBadge } from "@/features/enrollments/status-badge";
import { excelDate } from "@/features/reports/export";
import { ExportButton } from "@/features/reports/export-button";
import { currentSchoolYearQueryOptions } from "@/features/school-years/queries";
import { listName } from "@/features/sections/class-list";
import { sectionsQueryOptions } from "@/features/sections/queries";
import { formatNumber } from "@/lib/format";
import { allGrades, gradeLabel, strands } from "@/lib/grade-levels";
import { pageTitle } from "@/lib/page-title";

const NO_SECTION = "none";

const searchSchema = listSearchSchema.extend({
  grade: z.number().int().min(-1).max(12).optional().catch(undefined),
  status: z
    .string()
    .refine((v) => v in enrollmentStatuses)
    .optional()
    .catch(undefined),
  section: z
    .union([z.uuid(), z.literal(NO_SECTION)])
    .optional()
    .catch(undefined),
  type: z.enum(["new", "old", "transferee"]).optional().catch(undefined),
});
type EnrollmentsSearch = z.infer<typeof searchSchema>;

const toParams = (s: EnrollmentsSearch): EnrollmentListParams => ({
  q: s.q ?? "",
  grade: s.grade,
  status: s.status,
  section: s.section,
  studentType: s.type,
  sort: parseSort(s.sort, enrollmentSortKeys, { key: "grade", desc: false }),
  page: s.page ?? 1,
  size: s.size ?? defaultPageSize,
});

export const Route = createFileRoute("/_authed/enrollments/")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => toParams(search),
  loader: async ({ context, deps }) => {
    const year = await context.queryClient.ensureQueryData(currentSchoolYearQueryOptions());
    await Promise.all([
      context.queryClient.ensureQueryData(enrollmentsPageQueryOptions(year.id, deps)),
      context.queryClient.ensureQueryData(sectionsQueryOptions(year.id)),
    ]);
  },
  head: () => pageTitle("Enrollment"),
  component: EnrollmentsPage,
});

const gradeOptions = allGrades.map((g) => ({ value: String(g), label: gradeLabel(g) }));

const columns: Column<EnrollmentListRow>[] = [
  {
    id: "learner",
    header: "Learner",
    exportValue: (e) => listName(e.student),
    sortKey: "learner",
    pinned: true,
    cell: (e) => (
      <Link
        to="/students/$studentId"
        params={{ studentId: e.student.id }}
        className="record-link font-medium"
      >
        {listName(e.student)}
      </Link>
    ),
  },
  {
    id: "lrn",
    header: "LRN",
    exportValue: (e) => e.student.lrn,
    cell: (e) => <span className="font-mono text-xs">{e.student.lrn ?? "—"}</span>,
  },
  {
    id: "grade",
    header: "Grade",
    exportValue: (e) =>
      e.strand
        ? `${gradeLabel(e.grade)} · ${strands[e.strand as keyof typeof strands] ?? e.strand}`
        : gradeLabel(e.grade),
    sortKey: "grade",
    className: "whitespace-nowrap",
    cell: (e) => (
      <>
        {gradeLabel(e.grade)}
        {e.strand && ` · ${strands[e.strand as keyof typeof strands] ?? e.strand}`}
      </>
    ),
  },
  {
    id: "section",
    header: "Section",
    exportValue: (e) =>
      [e.section?.name, e.sned_section && `SNED ${e.sned_section.name}`]
        .filter(Boolean)
        .join(" + ") || null,
    cell: (e) => (
      <>
        {e.section?.name ?? "—"}
        {e.sned_section && (
          <span className="text-muted-foreground"> + SNED {e.sned_section.name}</span>
        )}
      </>
    ),
  },
  {
    id: "registration_number",
    header: "Reg. no.",
    exportValue: (e) => e.registration_number,
    sortKey: "registration_number",
    cell: (e) => <span className="font-mono text-xs">{e.registration_number ?? "—"}</span>,
  },
  {
    id: "student_type",
    header: "New/Old",
    exportValue: (e) => studentTypes[e.student_type as keyof typeof studentTypes] ?? e.student_type,
    sortKey: "student_type",
    cell: (e) => studentTypes[e.student_type as keyof typeof studentTypes] ?? e.student_type,
  },
  {
    id: "status",
    header: "Status",
    exportValue: (e) => enrollmentStatuses[e.status as keyof typeof enrollmentStatuses] ?? e.status,
    sortKey: "status",
    cell: (e) => <StatusBadge status={e.status} />,
  },
  {
    id: "enrolled_on",
    header: "Enrolled on",
    exportValue: (e) => excelDate(e.enrolled_on),
    defaultHidden: true,
    className: "whitespace-nowrap",
    cell: (e) => e.enrolled_on,
  },
  {
    id: "remarks",
    header: "Remarks",
    exportValue: (e) => e.remarks,
    defaultHidden: true,
    className: "min-w-48 whitespace-normal",
    cell: (e) => e.remarks ?? "—",
  },
];

function EnrollmentsPage() {
  const search = Route.useSearch();
  const params = toParams(search);
  const navigate = Route.useNavigate();
  const { data: year } = useSuspenseQuery(currentSchoolYearQueryOptions());
  const { data } = useSuspenseQuery(enrollmentsPageQueryOptions(year.id, params));
  const { data: sections } = useSuspenseQuery(sectionsQueryOptions(year.id));
  const updateEnrollment = useUpdateEnrollment();
  const deleteEnrollment = useDeleteEnrollment();
  const deleteEnrollments = useDeleteEnrollments();
  const setStatus = useSetEnrollmentsStatus();
  const [editing, setEditing] = useState<EnrollmentListRow | null>(null);

  const setFilters = useCallback(
    (patch: Partial<EnrollmentsSearch>, replace = false) =>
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

  const sectionOptions = [
    { value: NO_SECTION, label: "No section" },
    ...sections.map((s) => ({
      value: s.id,
      label: s.grade === null ? `SNED · ${s.name}` : `${gradeLabel(s.grade)} · ${s.name}`,
    })),
  ];

  const { q, grade, status, section, type } = search;
  const filtered = Boolean(q) || [grade, status, section, type].some((v) => v !== undefined);

  return (
    <>
      <PageHeader
        title="Enrollment"
        actions={
          <ExportButton
            disabled={data.total === 0}
            onExport={() =>
              exportList(
                `enrollment-${year.name}.xlsx`,
                `Enrollment ${year.name}`,
                columns,
                (page, size) => listEnrollmentsPage(year.id, { ...params, page, size }),
              )
            }
          />
        }
        description={`School year ${year.name} · ${formatNumber(data.total)}${filtered ? " matching" : ""} enrollment${data.total === 1 ? "" : "s"}. Enroll a learner from their student page.`}
      />
      <DataTable
        label="Enrollments"
        storageKey="enrollments"
        columns={columns}
        rows={data.rows}
        total={data.total}
        rowId={(e) => e.id}
        rowLabel={(e) => `${e.student.first_name} ${e.student.last_name}`}
        page={params.page}
        size={params.size}
        sort={params.sort}
        onSortChange={(sort) => setFilters({ sort })}
        onPageChange={setPage}
        onSizeChange={(size) => setFilters({ size: size === defaultPageSize ? undefined : size })}
        selectionKey={JSON.stringify([q, grade, status, section, type])}
        toolbar={
          <>
            <SearchInput
              label="Search enrollments"
              placeholder="Search learner or LRN"
              value={q ?? ""}
              onChange={setQuery}
              suggest={{
                key: ["enrollments", year.id],
                fetch: (term) => suggestEnrolledLearners(year.id, term),
              }}
            />
            <ResetFilters
              disabled={!filtered}
              onReset={() =>
                setFilters({
                  q: undefined,
                  grade: undefined,
                  status: undefined,
                  section: undefined,
                  type: undefined,
                })
              }
            />
            <FilterSelect
              label="Grade"
              value={grade === undefined ? undefined : String(grade)}
              options={gradeOptions}
              onChange={(v) => setFilters({ grade: v === undefined ? undefined : Number(v) })}
            />
            <FilterSelect
              label="Section"
              value={section}
              options={sectionOptions}
              onChange={(v) => setFilters({ section: v })}
            />
            <FilterSelect
              label="Status"
              value={status}
              options={toOptions(enrollmentStatuses)}
              onChange={(v) => setFilters({ status: v })}
            />
            <FilterSelect
              label="New/Old"
              value={type}
              options={toOptions(studentTypes)}
              onChange={(v) => setFilters({ type: v as EnrollmentsSearch["type"] })}
            />
          </>
        }
        bulkActions={(ids, clear) => (
          <>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" disabled={setStatus.isPending}>
                  Set status
                  <ChevronDown />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {Object.entries(enrollmentStatuses).map(([value, label]) => (
                  <DropdownMenuItem
                    key={value}
                    onSelect={() =>
                      setStatus.mutate(
                        { ids, status: value as EnrollmentStatus },
                        { onSuccess: clear },
                      )
                    }
                  >
                    {label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <ConfirmDelete
              title={`Remove ${ids.length} enrollment${ids.length === 1 ? "" : "s"}?`}
              description="These enrollments for this school year will be permanently removed. The student records are kept."
              onConfirm={() => deleteEnrollments.mutate(ids, { onSuccess: clear })}
              trigger={
                <Button variant="destructive" size="sm" disabled={deleteEnrollments.isPending}>
                  <Trash2 />
                  Remove
                </Button>
              }
            />
          </>
        )}
        rowActions={(e) => (
          <>
            <Button
              variant="ghost"
              size="icon"
              aria-label={`Edit enrollment of ${listName(e.student)}`}
              onClick={() => setEditing(e)}
            >
              <Pencil />
            </Button>
            <ConfirmDelete
              title="Remove enrollment?"
              description="The enrollment for this school year will be permanently removed. The student record is kept."
              onConfirm={() => deleteEnrollment.mutate(e.id)}
              trigger={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove enrollment of ${listName(e.student)}`}
                >
                  <Trash2 />
                </Button>
              }
            />
          </>
        )}
        empty={
          filtered
            ? "No enrollments match these filters."
            : "No enrollments yet. Enroll a learner from their student page."
        }
      />

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Edit enrollment</DialogTitle>
            <DialogDescription>{editing && listName(editing.student)}</DialogDescription>
          </DialogHeader>
          {editing && (
            <EnrollmentForm
              sections={sections}
              defaultValues={toFormValues(editing)}
              submitLabel="Save changes"
              onSubmit={(values) =>
                updateEnrollment
                  .mutateAsync({ id: editing.id, values })
                  .then(() => setEditing(null))
                  .catch(() => undefined)
              }
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

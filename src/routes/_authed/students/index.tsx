import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Plus, Trash2 } from "lucide-react";
import { useCallback } from "react";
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
import { documentLabel } from "@/features/documents/schema";
import { enrollmentStatuses, studentTypes } from "@/features/enrollments/schema";
import { StatusBadge } from "@/features/enrollments/status-badge";
import { excelDate } from "@/features/reports/export";
import { ExportButton } from "@/features/reports/export-button";
import { currentSchoolYearQueryOptions } from "@/features/school-years/queries";
import {
  listStudentsPage,
  type StudentListParams,
  type StudentListRow,
  studentSortKeys,
  suggestStudents,
} from "@/features/students/api";
import { studentsPageQueryOptions, useDeleteStudents } from "@/features/students/queries";
import { ageFrom, sexes } from "@/features/students/schema";
import { formatNumber } from "@/lib/format";
import { allGrades, gradeLabel } from "@/lib/grade-levels";
import { pageTitle } from "@/lib/page-title";

const NOT_ENROLLED = "none";

const searchSchema = listSearchSchema.extend({
  grade: z.number().int().min(-1).max(12).optional().catch(undefined),
  status: z
    .string()
    .refine((v) => v === NOT_ENROLLED || v in enrollmentStatuses)
    .optional()
    .catch(undefined),
  sex: z.enum(["male", "female"]).optional().catch(undefined),
  type: z.enum(["new", "old", "transferee"]).optional().catch(undefined),
});
type StudentsSearch = z.infer<typeof searchSchema>;

const toParams = (s: StudentsSearch): StudentListParams => ({
  q: s.q ?? "",
  grade: s.grade,
  status: s.status,
  sex: s.sex,
  studentType: s.type,
  sort: parseSort(s.sort, studentSortKeys, { key: "last_name", desc: false }),
  page: s.page ?? 1,
  size: s.size ?? defaultPageSize,
});

export const Route = createFileRoute("/_authed/students/")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => toParams(search),
  loader: async ({ context, deps }) => {
    const year = await context.queryClient.ensureQueryData(currentSchoolYearQueryOptions());
    await context.queryClient.ensureQueryData(studentsPageQueryOptions(year.id, deps));
  },
  head: () => pageTitle("Students"),
  component: StudentsPage,
});

const gradeOptions = allGrades.map((g) => ({ value: String(g), label: gradeLabel(g) }));
const statusOptions = [
  ...toOptions(enrollmentStatuses),
  { value: NOT_ENROLLED, label: "Not enrolled" },
];

const enrollmentOf = (s: StudentListRow) => s.enrollments[0];
const dash = (v: string | null) => v || "—";

function columns(today: Date): Column<StudentListRow>[] {
  return [
    {
      id: "last_name",
      header: "Surname",
      exportValue: (s) => s.last_name,
      sortKey: "last_name",
      pinned: true,
      cell: (s) => (
        <Link
          to="/students/$studentId"
          params={{ studentId: s.id }}
          className="record-link font-medium"
        >
          {s.last_name}
        </Link>
      ),
    },
    {
      id: "first_name",
      header: "First name",
      exportValue: (s) => s.first_name,
      sortKey: "first_name",
      pinned: true,
      cell: (s) => s.first_name,
    },
    {
      id: "middle_name",
      header: "Middle name",
      exportValue: (s) => s.middle_name,
      cell: (s) => dash(s.middle_name),
    },
    {
      id: "sex",
      header: "Sex",
      exportValue: (s) => (s.sex ? (sexes[s.sex as keyof typeof sexes] ?? s.sex) : null),
      sortKey: "sex",
      cell: (s) => (s.sex ? sexes[s.sex as keyof typeof sexes] : "—"),
    },
    {
      id: "lrn",
      header: "LRN",
      exportValue: (s) => s.lrn,
      sortKey: "lrn",
      cell: (s) => <span className="font-mono text-xs">{dash(s.lrn)}</span>,
    },
    {
      id: "grade",
      header: "Grade",
      exportValue: (s) => {
        const e = enrollmentOf(s);
        return e ? gradeLabel(e.grade) : null;
      },
      className: "whitespace-nowrap",
      cell: (s) => {
        const e = enrollmentOf(s);
        return e ? gradeLabel(e.grade) : "—";
      },
    },
    {
      id: "section",
      header: "Section",
      exportValue: (s) => enrollmentOf(s)?.section?.name ?? null,
      cell: (s) => enrollmentOf(s)?.section?.name ?? "—",
    },
    {
      id: "status",
      header: "Status",
      exportValue: (s) => {
        const e = enrollmentOf(s);
        return e
          ? (enrollmentStatuses[e.status as keyof typeof enrollmentStatuses] ?? e.status)
          : "Not enrolled";
      },
      cell: (s) => {
        const e = enrollmentOf(s);
        return e ? (
          <StatusBadge status={e.status} />
        ) : (
          <span className="text-muted-foreground">Not enrolled</span>
        );
      },
    },
    {
      id: "student_type",
      header: "New/Old",
      exportValue: (s) => {
        const e = enrollmentOf(s);
        return e
          ? (studentTypes[e.student_type as keyof typeof studentTypes] ?? e.student_type)
          : null;
      },
      cell: (s) => {
        const e = enrollmentOf(s);
        return e
          ? (studentTypes[e.student_type as keyof typeof studentTypes] ?? e.student_type)
          : "—";
      },
    },
    {
      id: "registration_number",
      header: "Registration no.",
      exportValue: (s) => enrollmentOf(s)?.registration_number ?? null,
      defaultHidden: true,
      cell: (s) => (
        <span className="font-mono text-xs">{enrollmentOf(s)?.registration_number ?? "—"}</span>
      ),
    },
    {
      id: "date_of_birth",
      header: "Date of birth",
      exportValue: (s) => excelDate(s.date_of_birth),
      sortKey: "date_of_birth",
      className: "whitespace-nowrap",
      cell: (s) => s.date_of_birth,
    },
    {
      id: "age",
      header: "Age",
      exportValue: (s) => ageFrom(s.date_of_birth, today),
      align: "right",
      cell: (s) => ageFrom(s.date_of_birth, today),
    },
    {
      id: "contact_number",
      header: "Contact no.",
      exportValue: (s) => s.contact_number,
      defaultHidden: true,
      cell: (s) => dash(s.contact_number),
    },
    {
      id: "address",
      header: "Address",
      exportValue: (s) => s.address,
      defaultHidden: true,
      className: "min-w-48 whitespace-normal",
      cell: (s) => dash(s.address),
    },
    {
      id: "father_name",
      header: "Father's name",
      exportValue: (s) => s.father_name,
      defaultHidden: true,
      cell: (s) => dash(s.father_name),
    },
    {
      id: "father_occupation",
      header: "Father's occupation",
      exportValue: (s) => s.father_occupation,
      defaultHidden: true,
      cell: (s) => dash(s.father_occupation),
    },
    {
      id: "mother_name",
      header: "Mother's name",
      exportValue: (s) => s.mother_name,
      defaultHidden: true,
      cell: (s) => dash(s.mother_name),
    },
    {
      id: "mother_occupation",
      header: "Mother's occupation",
      exportValue: (s) => s.mother_occupation,
      defaultHidden: true,
      cell: (s) => dash(s.mother_occupation),
    },
    {
      id: "documents",
      header: "Documents to submit",
      exportValue: (s) =>
        s.student_documents
          .filter((d) => d.status === "missing")
          .map(documentLabel)
          .join(", ") || null,
      defaultHidden: true,
      className: "min-w-48 whitespace-normal",
      cell: (s) =>
        s.student_documents
          .filter((d) => d.status === "missing")
          .map(documentLabel)
          .join(", ") || "—",
    },
    {
      id: "previous_school",
      header: "Previous school",
      exportValue: (s) => s.previous_school,
      defaultHidden: true,
      cell: (s) => dash(s.previous_school),
    },
    {
      id: "remarks",
      header: "Remarks",
      exportValue: (s) => s.remarks,
      defaultHidden: true,
      className: "min-w-48 whitespace-normal",
      cell: (s) => dash(s.remarks),
    },
  ];
}

function StudentsPage() {
  const search = Route.useSearch();
  const params = toParams(search);
  const navigate = Route.useNavigate();
  const { data: year } = useSuspenseQuery(currentSchoolYearQueryOptions());
  const { data } = useSuspenseQuery(studentsPageQueryOptions(year.id, params));
  const deleteStudents = useDeleteStudents();
  const tableColumns = columns(new Date());

  // Any filter change goes back to page 1.
  const setFilters = useCallback(
    (patch: Partial<StudentsSearch>, replace = false) =>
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

  const { q, grade, status, sex, type } = search;
  const filtered = Boolean(q) || [grade, status, sex, type].some((v) => v !== undefined);

  return (
    <>
      <PageHeader
        title="Students"
        description={`${formatNumber(data.total)}${filtered ? " matching" : ""} student${data.total === 1 ? "" : "s"}. Enrollment details are for school year ${year.name}.`}
        actions={
          <>
            <ExportButton
              disabled={data.total === 0}
              onExport={() =>
                exportList(
                  `students-${year.name}.xlsx`,
                  `Students ${year.name}`,
                  tableColumns,
                  (page, size) => listStudentsPage(year.id, { ...params, page, size }),
                )
              }
            />
            <Button asChild>
              <Link to="/students/new">
                <Plus />
                New student
              </Link>
            </Button>
          </>
        }
      />
      <DataTable
        label="Students"
        storageKey="students"
        columns={tableColumns}
        rows={data.rows}
        total={data.total}
        rowId={(s) => s.id}
        rowLabel={(s) => `${s.first_name} ${s.last_name}`}
        page={params.page}
        size={params.size}
        sort={params.sort}
        onSortChange={(sort) => setFilters({ sort })}
        onPageChange={setPage}
        onSizeChange={(size) => setFilters({ size: size === defaultPageSize ? undefined : size })}
        selectionKey={JSON.stringify([q, grade, status, sex, type])}
        toolbar={
          <>
            <SearchInput
              label="Search students"
              placeholder="Search name or LRN"
              value={q ?? ""}
              onChange={setQuery}
              suggest={{ key: ["students"], fetch: suggestStudents }}
            />
            <ResetFilters
              disabled={!filtered}
              onReset={() =>
                setFilters({
                  q: undefined,
                  grade: undefined,
                  status: undefined,
                  sex: undefined,
                  type: undefined,
                })
              }
            />
            <FilterSelect
              label="Grade"
              value={grade === undefined ? undefined : String(grade)}
              options={gradeOptions}
              disabled={status === NOT_ENROLLED}
              onChange={(v) => setFilters({ grade: v === undefined ? undefined : Number(v) })}
            />
            <FilterSelect
              label="Status"
              value={status}
              options={statusOptions}
              onChange={(v) => setFilters({ status: v })}
            />
            <FilterSelect
              label="Sex"
              value={sex}
              options={toOptions(sexes)}
              onChange={(v) => setFilters({ sex: v as StudentsSearch["sex"] })}
            />
            <FilterSelect
              label="New/Old"
              value={type}
              options={toOptions(studentTypes)}
              disabled={status === NOT_ENROLLED}
              onChange={(v) => setFilters({ type: v as StudentsSearch["type"] })}
            />
          </>
        }
        bulkActions={(ids, clear) => (
          <ConfirmDelete
            title={`Delete ${ids.length} student${ids.length === 1 ? "" : "s"}?`}
            description="Their records and all of their enrollments will be permanently removed."
            onConfirm={() => deleteStudents.mutate(ids, { onSuccess: clear })}
            trigger={
              <Button variant="destructive" size="sm" disabled={deleteStudents.isPending}>
                <Trash2 />
                Delete
              </Button>
            }
          />
        )}
        empty={
          filtered ? (
            "No students match these filters."
          ) : (
            <>
              No students yet.{" "}
              <Link to="/students/new" className="text-primary underline underline-offset-4">
                Add a student
              </Link>{" "}
              or import the school-year workbook.
            </>
          )
        }
      />
    </>
  );
}

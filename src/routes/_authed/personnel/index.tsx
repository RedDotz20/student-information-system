import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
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
  listStaffMembersPage,
  type StaffListParams,
  type StaffMember,
  staffSortKeys,
  suggestStaffMembers,
} from "@/features/personnel/api";
import { emptyStaffMember, PersonnelForm } from "@/features/personnel/personnel-form";
import {
  personnelPageQueryOptions,
  useCreateStaffMember,
  useDeleteStaffMembers,
  useSetStaffMembersStatus,
} from "@/features/personnel/queries";
import {
  type EmploymentStatus,
  employmentStatuses,
  fullName,
  staffCategories,
} from "@/features/personnel/schema";
import { excelDate } from "@/features/reports/export";
import { ExportButton } from "@/features/reports/export-button";
import { formatNumber } from "@/lib/format";
import { pageTitle } from "@/lib/page-title";

const searchSchema = listSearchSchema.extend({
  category: z
    .string()
    .refine((v) => v in staffCategories)
    .optional()
    .catch(undefined),
  status: z.enum(["resigned", "all"]).optional().catch(undefined),
});
type PersonnelSearch = z.infer<typeof searchSchema>;

const toParams = (s: PersonnelSearch): StaffListParams => ({
  q: s.q ?? "",
  category: s.category,
  status: s.status ?? "active",
  sort: parseSort(s.sort, staffSortKeys, { key: "name", desc: false }),
  page: s.page ?? 1,
  size: s.size ?? defaultPageSize,
});

export const Route = createFileRoute("/_authed/personnel/")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => toParams(search),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(personnelPageQueryOptions(deps)),
  head: () => pageTitle("Personnel"),
  component: PersonnelPage,
});

const statusOptions = [...toOptions(employmentStatuses), { value: "all", label: "All" }];
const dash = (v: string | null) => v || "—";

const columns: Column<StaffMember>[] = [
  {
    id: "name",
    header: "Name",
    exportValue: (m) => `${m.last_name}, ${m.first_name}`,
    sortKey: "name",
    pinned: true,
    cell: (m) => (
      <>
        <Link
          to="/personnel/$staffId"
          params={{ staffId: m.id }}
          className="record-link font-medium"
        >
          {m.last_name}, {m.first_name}
        </Link>
        {m.is_licensed && (
          <Badge variant="secondary" className="ml-2">
            LPT
          </Badge>
        )}
      </>
    ),
  },
  {
    id: "category",
    header: "Category",
    exportValue: (m) => staffCategories[m.category as keyof typeof staffCategories] ?? m.category,
    sortKey: "category",
    cell: (m) => staffCategories[m.category as keyof typeof staffCategories] ?? m.category,
  },
  {
    id: "designation",
    header: "Designation",
    exportValue: (m) => m.designation,
    sortKey: "designation",
    className: "whitespace-normal",
    cell: (m) => dash(m.designation),
  },
  {
    id: "degree",
    header: "Degree",
    exportValue: (m) => m.degree,
    className: "whitespace-normal",
    cell: (m) => dash(m.degree),
  },
  { id: "email", header: "Email", exportValue: (m) => m.email, cell: (m) => dash(m.email) },
  { id: "mobile", header: "Mobile", exportValue: (m) => m.mobile, cell: (m) => dash(m.mobile) },
  {
    id: "date_hired",
    header: "Date hired",
    exportValue: (m) => excelDate(m.date_hired),
    sortKey: "date_hired",
    defaultHidden: true,
    className: "whitespace-nowrap",
    cell: (m) => dash(m.date_hired),
  },
  {
    id: "status",
    header: "Status",
    exportValue: (m) =>
      employmentStatuses[m.employment_status as keyof typeof employmentStatuses] ??
      m.employment_status,
    defaultHidden: true,
    cell: (m) =>
      m.employment_status === "resigned" ? (
        <Badge variant="outline">Resigned</Badge>
      ) : (
        <Badge>Active</Badge>
      ),
  },
];

function PersonnelPage() {
  const search = Route.useSearch();
  const params = toParams(search);
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(personnelPageQueryOptions(params));
  const create = useCreateStaffMember();
  const setStatus = useSetStaffMembersStatus();
  const deleteMembers = useDeleteStaffMembers();
  const [adding, setAdding] = useState(false);

  const setFilters = useCallback(
    (patch: Partial<PersonnelSearch>, replace = false) =>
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

  const { q, category, status } = search;
  const filtered = Boolean(q) || category !== undefined || status !== undefined;
  const shownStatus = params.status === "all" ? "" : `${params.status} `;

  return (
    <>
      <PageHeader
        title="Personnel"
        description={`${formatNumber(data.total)}${q || category ? " matching" : ""} ${shownStatus}personnel.`}
        actions={
          <>
            <ExportButton
              disabled={data.total === 0}
              onExport={() =>
                exportList("personnel.xlsx", "Personnel", columns, (page, size) =>
                  listStaffMembersPage({ ...params, page, size }),
                )
              }
            />
            <Button onClick={() => setAdding(true)}>
              <Plus />
              Add personnel
            </Button>
          </>
        }
      />
      <DataTable
        label="Personnel"
        storageKey="personnel"
        columns={columns}
        rows={data.rows}
        total={data.total}
        rowId={(m) => m.id}
        rowLabel={fullName}
        page={params.page}
        size={params.size}
        sort={params.sort}
        onSortChange={(sort) => setFilters({ sort })}
        onPageChange={setPage}
        onSizeChange={(size) => setFilters({ size: size === defaultPageSize ? undefined : size })}
        selectionKey={JSON.stringify([q, category, status])}
        toolbar={
          <>
            <SearchInput
              label="Search personnel"
              placeholder="Search name, designation or email"
              value={q ?? ""}
              onChange={setQuery}
              suggest={{ key: ["personnel"], fetch: suggestStaffMembers }}
            />
            <ResetFilters
              disabled={!filtered}
              onReset={() => setFilters({ q: undefined, category: undefined, status: undefined })}
            />
            <FilterSelect
              label="Category"
              value={category}
              options={toOptions(staffCategories)}
              onChange={(v) => setFilters({ category: v })}
            />
            <FilterSelect
              label="Status"
              value={status}
              fallback="active"
              options={statusOptions}
              onChange={(v) => setFilters({ status: v as PersonnelSearch["status"] })}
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
                {Object.entries(employmentStatuses).map(([value, label]) => (
                  <DropdownMenuItem
                    key={value}
                    onSelect={() =>
                      setStatus.mutate(
                        { ids, status: value as EmploymentStatus },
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
              title={`Delete ${ids.length} personnel?`}
              description="Their records will be permanently removed and they will be unlinked from any sections they advise. To keep their history, set them to resigned instead."
              onConfirm={() => deleteMembers.mutate(ids, { onSuccess: clear })}
              trigger={
                <Button variant="destructive" size="sm" disabled={deleteMembers.isPending}>
                  <Trash2 />
                  Delete
                </Button>
              }
            />
          </>
        )}
        empty={
          filtered
            ? "No personnel match these filters."
            : "No personnel yet. Add them or import the workbook."
        }
      />
      <Dialog open={adding} onOpenChange={setAdding}>
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Add personnel</DialogTitle>
            <DialogDescription>
              Teachers, office staff, maintenance and administrators.
            </DialogDescription>
          </DialogHeader>
          {adding && (
            <PersonnelForm
              defaultValues={emptyStaffMember}
              submitLabel="Add"
              onSubmit={(values) =>
                create
                  .mutateAsync(values)
                  .then((m) => navigate({ to: "/personnel/$staffId", params: { staffId: m.id } }))
                  .catch(() => undefined)
              }
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

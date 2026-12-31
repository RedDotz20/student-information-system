import { useRouterState } from "@tanstack/react-router";
import { cn } from "cn";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Columns3,
  X,
} from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { ExportValue } from "@/features/reports/export";
import { formatNumber } from "@/lib/format";
import { nextSort, type PageSize, pageCount, pageSizes, type Sort } from "./list-params";

export type Column<T> = {
  id: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Plain value for spreadsheet export; columns without one are left out of the file. */
  exportValue?: (row: T) => ExportValue;
  /** Server-side sort key; the header becomes a sort button when set. */
  sortKey?: string;
  align?: "right";
  className?: string;
  /** Always shown and left out of the columns menu. */
  pinned?: boolean;
  defaultHidden?: boolean;
};

type DataTableProps<T> = {
  /** Accessible name of the table, e.g. "Students". */
  label: string;
  /** Remembers which columns this viewer hid. */
  storageKey: string;
  columns: Column<T>[];
  rows: T[];
  total: number;
  rowId: (row: T) => string;
  /** Read out for the row's checkbox, e.g. the learner's name. */
  rowLabel: (row: T) => string;
  page: number;
  size: number;
  sort: Sort;
  onSortChange: (sort: string) => void;
  onPageChange: (page: number) => void;
  onSizeChange: (size: PageSize) => void;
  /** Search and filter controls. */
  toolbar?: ReactNode;
  /** Selection clears whenever this changes, so bulk actions never reach rows filtered out. */
  selectionKey?: string;
  /** Enables row selection; renders the actions for the selected ids. */
  bulkActions?: (ids: string[], clear: () => void) => ReactNode;
  rowActions?: (row: T) => ReactNode;
  empty: ReactNode;
};

const storageId = (key: string) => `sis.table-columns.${key}`;

function readHidden(key: string, columns: Column<unknown>[]): string[] {
  try {
    const saved = localStorage.getItem(storageId(key));
    if (saved) {
      const parsed: unknown = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed.filter((v): v is string => typeof v === "string");
    }
  } catch {
    // Storage blocked or corrupt: fall back to defaults.
  }
  return columns.filter((c) => c.defaultHidden).map((c) => c.id);
}

function useHiddenColumns<T>(key: string, columns: Column<T>[]) {
  const [hidden, setHidden] = useState(() => readHidden(key, columns as Column<unknown>[]));
  const toggle = (id: string, visible: boolean) => {
    const next = visible ? hidden.filter((h) => h !== id) : [...hidden, id];
    setHidden(next);
    try {
      localStorage.setItem(storageId(key), JSON.stringify(next));
    } catch {
      // Not persisted; the choice still applies for this visit.
    }
  };
  return { hidden, toggle };
}

const EMPTY: ReadonlySet<string> = new Set();

export function DataTable<T>({
  label,
  storageKey,
  columns,
  rows,
  total,
  rowId,
  rowLabel,
  page,
  size,
  sort,
  onSortChange,
  onPageChange,
  onSizeChange,
  toolbar,
  selectionKey = "",
  bulkActions,
  rowActions,
  empty,
}: DataTableProps<T>) {
  const { hidden, toggle } = useHiddenColumns(storageKey, columns);
  const visible = columns.filter((c) => c.pinned || !hidden.includes(c.id));
  const hideable = columns.filter((c) => !c.pinned);

  const [selection, setSelection] = useState({ key: selectionKey, ids: EMPTY });
  const selected = selection.key === selectionKey ? selection.ids : EMPTY;
  const setSelected = (ids: ReadonlySet<string>) => setSelection({ key: selectionKey, ids });
  const clear = () => setSelected(EMPTY);

  const pageIds = rows.map(rowId);
  const selectedOnPage = pageIds.filter((id) => selected.has(id)).length;
  const allOnPage = pageIds.length > 0 && selectedOnPage === pageIds.length;
  const togglePage = () => {
    const next = new Set(selected);
    for (const id of pageIds) {
      if (allOnPage) next.delete(id);
      else next.add(id);
    }
    setSelected(next);
  };
  const toggleRow = (id: string) => {
    const next = new Set(selected);
    if (!next.delete(id)) next.add(id);
    setSelected(next);
  };

  const pages = pageCount(total, size);
  const first = total === 0 ? 0 : (page - 1) * size + 1;
  const last = Math.min(page * size, total);

  // A page past the end (stale link, or the last rows were just deleted): step back.
  useEffect(() => {
    if (rows.length === 0 && page > 1) onPageChange(total > 0 ? pages : 1);
  }, [rows.length, page, total, pages, onPageChange]);

  // Lists load through their route, so a pending route means these rows are about to change.
  const loading = useRouterState({ select: (s) => s.status === "pending" });

  const selectable = bulkActions !== undefined;
  const colSpan = visible.length + (selectable ? 1 : 0) + (rowActions ? 1 : 0);

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {toolbar}
        {hideable.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="ml-auto bg-card">
                <Columns3 />
                Columns
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="max-h-80 w-56 overflow-y-auto">
              <DropdownMenuLabel>Show columns</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {hideable.map((c) => (
                <DropdownMenuCheckboxItem
                  key={c.id}
                  checked={!hidden.includes(c.id)}
                  onCheckedChange={(checked) => toggle(c.id, checked === true)}
                  onSelect={(e) => e.preventDefault()}
                >
                  {c.header}
                </DropdownMenuCheckboxItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>

      {/* Always mounted: a live region added together with its text is not announced. */}
      <p aria-live="polite" className="sr-only">
        {selected.size > 0 && `${selected.size} selected`}
      </p>
      <div className="overflow-hidden rounded-lg border bg-card">
        {selected.size > 0 && bulkActions && (
          <div className="flex flex-wrap items-center gap-2 border-b bg-highlight px-3 py-2 text-highlight-foreground">
            <p className="font-medium text-sm">
              {selected.size} selected
              {selected.size > selectedOnPage && (
                <span className="font-normal opacity-80">
                  {" "}
                  ({selected.size - selectedOnPage} on other pages)
                </span>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {bulkActions([...selected], clear)}
            </div>
            <Button variant="ghost" size="sm" className="ml-auto" onClick={clear}>
              <X />
              Clear selection
            </Button>
          </div>
        )}

        <Table aria-label={label} aria-busy={loading} className="tabular-nums">
          <TableHeader className="bg-muted/60">
            <TableRow className="hover:bg-transparent">
              {selectable && (
                <TableHead className="w-10 pl-3">
                  <label className="-m-2 inline-flex p-2 pointer-coarse:-m-3.5 pointer-coarse:p-3.5">
                    <input
                      type="checkbox"
                      aria-label="Select all rows on this page"
                      className="size-4 accent-primary align-middle"
                      checked={allOnPage}
                      ref={(el) => {
                        if (el) el.indeterminate = selectedOnPage > 0 && !allOnPage;
                      }}
                      onChange={togglePage}
                      disabled={rows.length === 0}
                    />
                  </label>
                </TableHead>
              )}
              {visible.map((c) => {
                const active = c.sortKey !== undefined && sort.key === c.sortKey;
                return (
                  <TableHead
                    key={c.id}
                    aria-sort={active ? (sort.desc ? "descending" : "ascending") : undefined}
                    className={cn(
                      "text-muted-foreground text-xs",
                      c.align === "right" && "text-right",
                    )}
                  >
                    {c.sortKey ? (
                      <button
                        type="button"
                        onClick={() => c.sortKey && onSortChange(nextSort(sort, c.sortKey))}
                        className={cn(
                          "-mx-1.5 inline-flex items-center gap-1 rounded px-1.5 py-1 outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
                          active && "text-foreground",
                        )}
                      >
                        {c.header}
                        {active ? (
                          sort.desc ? (
                            <ArrowDown className="size-3.5" />
                          ) : (
                            <ArrowUp className="size-3.5" />
                          )
                        ) : (
                          <ArrowUpDown className="size-3.5 opacity-40" />
                        )}
                      </button>
                    ) : (
                      c.header
                    )}
                  </TableHead>
                );
              })}
              {rowActions && (
                <TableHead className="w-px">
                  <span className="sr-only">Actions</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 && (
              <TableRow className="hover:bg-transparent">
                <TableCell colSpan={colSpan} className="py-14 text-center text-muted-foreground">
                  {empty}
                </TableCell>
              </TableRow>
            )}
            {rows.map((row) => {
              const id = rowId(row);
              const isSelected = selected.has(id);
              return (
                <TableRow
                  key={id}
                  data-state={isSelected ? "selected" : undefined}
                  className="data-[state=selected]:bg-highlight/70"
                >
                  {selectable && (
                    <TableCell className="pl-3">
                      <label className="-m-2 inline-flex p-2 pointer-coarse:-m-3.5 pointer-coarse:p-3.5">
                        <input
                          type="checkbox"
                          aria-label={`Select ${rowLabel(row)}`}
                          className="size-4 accent-primary align-middle"
                          checked={isSelected}
                          onChange={() => toggleRow(id)}
                        />
                      </label>
                    </TableCell>
                  )}
                  {visible.map((c) => (
                    <TableCell
                      key={c.id}
                      className={cn(c.align === "right" && "text-right", c.className)}
                    >
                      {c.cell(row)}
                    </TableCell>
                  ))}
                  {rowActions && (
                    <TableCell className="whitespace-nowrap text-right">
                      {rowActions(row)}
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-3 py-2 text-muted-foreground text-sm">
          <p aria-live="polite">
            {total === 0 ? "No results" : `${first}–${last} of ${formatNumber(total)}`}
          </p>
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <span id={`${storageKey}-size`}>Rows per page</span>
              <Select
                value={String(size)}
                onValueChange={(v) => onSizeChange(Number(v) as PageSize)}
              >
                <SelectTrigger size="sm" aria-labelledby={`${storageKey}-size`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {pageSizes.map((s) => (
                    <SelectItem key={s} value={String(s)}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <nav aria-label={`${label} pages`} className="flex items-center gap-1">
              <span className="mr-2 text-foreground">
                Page {page} of {pages}
              </span>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="First page"
                disabled={page <= 1}
                onClick={() => onPageChange(1)}
              >
                <ChevronsLeft />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Previous page"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
              >
                <ChevronLeft />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Next page"
                disabled={page >= pages}
                onClick={() => onPageChange(page + 1)}
              >
                <ChevronRight />
              </Button>
              <Button
                variant="outline"
                size="icon-sm"
                aria-label="Last page"
                disabled={page >= pages}
                onClick={() => onPageChange(pages)}
              >
                <ChevronsRight />
              </Button>
            </nav>
          </div>
        </div>
      </div>
    </div>
  );
}

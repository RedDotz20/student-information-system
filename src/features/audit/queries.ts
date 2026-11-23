import { queryOptions } from "@tanstack/react-query";
import { listRecentAudit, listRowAudit } from "./api";

export const auditKeys = {
  all: ["audit"] as const,
  recent: () => [...auditKeys.all, "recent"] as const,
  row: (table: string, id: string) => [...auditKeys.all, "row", table, id] as const,
};

export const recentAuditQueryOptions = () =>
  queryOptions({ queryKey: auditKeys.recent(), queryFn: () => listRecentAudit() });

export const rowAuditQueryOptions = (table: string, id: string) =>
  queryOptions({ queryKey: auditKeys.row(table, id), queryFn: () => listRowAudit(table, id) });

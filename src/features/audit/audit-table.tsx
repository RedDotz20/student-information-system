import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatDateTime } from "@/lib/format";
import { type AuditEntry, changedFields } from "./api";

export function AuditTable({
  entries,
  showTable = true,
}: {
  entries: AuditEntry[];
  showTable?: boolean;
}) {
  const columns = showTable ? 4 : 3;
  return (
    <Table aria-label="Changes">
      <TableHeader>
        <TableRow>
          <TableHead>When</TableHead>
          {showTable && <TableHead>Record</TableHead>}
          <TableHead>Action</TableHead>
          <TableHead>Changed</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.length === 0 && (
          <TableRow>
            <TableCell colSpan={columns} className="py-10 text-center text-muted-foreground">
              No changes recorded yet.
            </TableCell>
          </TableRow>
        )}
        {entries.map((e) => (
          <TableRow key={e.id}>
            <TableCell className="whitespace-nowrap">
              <time dateTime={e.at}>{formatDateTime(new Date(e.at))}</time>
            </TableCell>
            {showTable && <TableCell className="font-mono text-xs">{e.table_name}</TableCell>}
            <TableCell>
              <Badge variant={e.action === "delete" ? "destructive" : "secondary"}>
                {e.action}
              </Badge>
            </TableCell>
            <TableCell className="text-muted-foreground text-xs">
              {e.action === "update" ? changedFields(e).join(", ") : "—"}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

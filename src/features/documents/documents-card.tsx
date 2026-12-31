import { useSuspenseQuery } from "@tanstack/react-query";
import { FileText, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ConfirmDelete } from "@/components/confirm-delete";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fileUrl, type StudentDocument, toFormValues } from "./api";
import { DocumentForm, emptyDocument } from "./document-form";
import {
  studentDocumentsQueryOptions,
  useCreateDocument,
  useDeleteDocument,
  useUpdateDocument,
} from "./queries";
import { documentLabel } from "./schema";

async function openFile(path: string) {
  // Open the tab synchronously so pop-up blockers allow it, then point it at the signed URL.
  const tab = window.open("", "_blank");
  try {
    const url = await fileUrl(path);
    if (tab) tab.location.href = url;
    else window.location.assign(url);
  } catch (error) {
    tab?.close();
    toast.error(error instanceof Error ? error.message : "The file could not be opened.");
  }
}

export function DocumentsCard({ studentId }: { studentId: string }) {
  const { data: documents } = useSuspenseQuery(studentDocumentsQueryOptions(studentId));
  const [editing, setEditing] = useState<StudentDocument | "new" | null>(null);
  const create = useCreateDocument(studentId);
  const update = useUpdateDocument();
  const remove = useDeleteDocument();
  const missing = documents.filter((d) => d.status === "missing").length;

  return (
    <Card className="pb-0">
      <CardHeader>
        <CardTitle>Documents</CardTitle>
        <CardDescription>
          {documents.length === 0
            ? "Nothing recorded yet."
            : missing > 0
              ? `${missing} still to submit`
              : "Complete"}
        </CardDescription>
        <CardAction>
          <Button variant="outline" size="sm" onClick={() => setEditing("new")}>
            <Plus />
            Add
          </Button>
        </CardAction>
      </CardHeader>
      {documents.length > 0 && (
        <Table aria-label="Documents">
          <TableHeader>
            <TableRow>
              <TableHead>Document</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-28">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {documents.map((d) => (
              <TableRow key={d.id}>
                <TableCell className="whitespace-normal">
                  {documentLabel(d)}
                  {d.notes && <div className="text-muted-foreground text-xs">{d.notes}</div>}
                </TableCell>
                <TableCell>
                  {d.status === "missing" ? (
                    <Badge variant="destructive">To submit</Badge>
                  ) : (
                    <Badge variant="secondary">Submitted</Badge>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  {d.storage_path && (
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Open file for ${documentLabel(d)}`}
                      onClick={() => d.storage_path && void openFile(d.storage_path)}
                    >
                      <FileText />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={`Edit ${documentLabel(d)}`}
                    onClick={() => setEditing(d)}
                  >
                    <Pencil />
                  </Button>
                  <ConfirmDelete
                    title="Delete document?"
                    description={`${documentLabel(d)} and any attached file will be removed.`}
                    onConfirm={() => remove.mutate(d)}
                    trigger={
                      <Button variant="ghost" size="icon" aria-label={`Delete ${documentLabel(d)}`}>
                        <Trash2 />
                      </Button>
                    }
                  />
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90svh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing === "new" ? "Add document" : "Edit document"}</DialogTitle>
            <DialogDescription>
              Record a document handed in, or one the learner still has to submit.
            </DialogDescription>
          </DialogHeader>
          {editing !== null && (
            <DocumentForm
              defaultValues={editing === "new" ? emptyDocument : toFormValues(editing)}
              hasFile={editing !== "new" && editing.storage_path !== null}
              submitLabel={editing === "new" ? "Add document" : "Save"}
              onSubmit={(values, file) =>
                (editing === "new"
                  ? create.mutateAsync({ values, file })
                  : update.mutateAsync({ doc: editing, values, file })
                )
                  .then(() => setEditing(null))
                  .catch(() => undefined)
              }
            />
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

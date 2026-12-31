import { createFileRoute, redirect } from "@tanstack/react-router";
import { Download } from "lucide-react";
import { useId, useState } from "react";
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
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { type Backup, backupTables, type RestoreMode, readBackupFile } from "@/features/backup/api";
import { useDownloadBackup, useRestoreBackup } from "@/features/backup/queries";
import { ImportSection } from "@/features/import/import-section";
import { currentSchoolYearQueryOptions } from "@/features/school-years/queries";

import { formatDateTime } from "@/lib/format";
import { pageTitle } from "@/lib/page-title";

export const Route = createFileRoute("/_authed/backup")({
  // UX only: the backup and restore functions check is_admin themselves.
  beforeLoad: ({ context }) => {
    if (!context.isAdmin) throw redirect({ to: "/" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(currentSchoolYearQueryOptions()),
  head: () => pageTitle("Backup, restore & import"),
  component: BackupPage,
});

function BackupPage() {
  const download = useDownloadBackup();

  return (
    <>
      <PageHeader
        title="Backup, restore & import"
        description="Save every record to a file, load a saved file back, or import the registrar's workbook."
      />
      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Back up</CardTitle>
            <CardDescription>
              Downloads one file with the school profile, school years, personnel, learners,
              sections, enrollments, documents, subjects, grades, attendance and core values.
              Logins, the audit log and scanned document files are not included.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => download.mutate()} disabled={download.isPending}>
              <Download />
              {download.isPending ? "Preparing backup…" : "Download backup"}
            </Button>
          </CardContent>
        </Card>
        <RestoreCard />
        <ImportSection />
      </div>
    </>
  );
}

const modes: { value: RestoreMode; label: string; description: string }[] = [
  {
    value: "merge",
    label: "Merge into current data",
    description:
      "Records in the backup overwrite the same records here and missing ones are added. Records that exist only here are kept.",
  },
  {
    value: "replace",
    label: "Replace all current data",
    description:
      "Every current record is deleted and the backup is loaded exactly. You download a copy of the current data first.",
  },
];

function RestoreCard() {
  const fileId = useId();
  const [backup, setBackup] = useState<Backup | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [mode, setMode] = useState<RestoreMode>("merge");
  const restore = useRestoreBackup();

  async function onFile(file: File | undefined) {
    setBackup(null);
    setReadError(null);
    restore.reset();
    if (!file) return;
    setReading(true);
    try {
      setBackup(await readBackupFile(file));
    } catch (error) {
      setReadError(error instanceof Error ? error.message : "The file could not be read.");
    } finally {
      setReading(false);
    }
  }

  const written = restore.data;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Restore</CardTitle>
        <CardDescription>
          Nothing changes until you confirm. If any record is rejected, the whole restore is undone.
          Scanned files are not in a backup, so documents keep their files only when the backup came
          from this same system.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4">
        <div className="grid gap-2">
          <Label htmlFor={fileId}>Backup file (.json)</Label>
          <Input
            id={fileId}
            type="file"
            accept=".json,application/json"
            disabled={reading || restore.isPending}
            aria-invalid={readError ? true : undefined}
            aria-describedby={readError ? `${fileId}-error` : undefined}
            onChange={(e) => void onFile(e.target.files?.[0])}
          />
          {reading && <p role="status">Reading file…</p>}
          {readError && (
            <p id={`${fileId}-error`} role="alert" className="text-destructive text-sm">
              {readError}
            </p>
          )}
        </div>

        {backup && (
          <>
            <p className="text-sm">
              Backup taken{" "}
              <time dateTime={backup.exported_at}>
                {formatDateTime(new Date(backup.exported_at))}
              </time>
              {backup.school_profile?.name ? ` for ${String(backup.school_profile.name)}` : ""}.
            </p>
            <div className="max-w-md rounded-md border">
              <Table aria-label="Records in the backup">
                <TableHeader>
                  <TableRow>
                    <TableHead>Records</TableHead>
                    <TableHead className="text-right">In backup</TableHead>
                    {written && <TableHead className="text-right">Written</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {Object.entries(backupTables).map(([table, label]) => (
                    <TableRow key={table}>
                      <TableCell>{label}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {backup.tables[table]?.length ?? 0}
                      </TableCell>
                      {written && (
                        <TableCell className="text-right tabular-nums">
                          {written[table] ?? 0}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <fieldset className="grid gap-3" disabled={restore.isPending}>
              <legend className="mb-2 font-medium text-sm">How to restore</legend>
              {modes.map((option) => (
                <label key={option.value} className="flex items-start gap-3 text-sm">
                  <input
                    type="radio"
                    name="restore-mode"
                    value={option.value}
                    checked={mode === option.value}
                    onChange={() => setMode(option.value)}
                    className="mt-1 size-4 accent-primary"
                  />
                  <span>
                    <span className="font-medium">{option.label}</span>
                    <span className="block text-muted-foreground">{option.description}</span>
                  </span>
                </label>
              ))}
            </fieldset>

            <div>
              <ConfirmRestore
                mode={mode}
                pending={restore.isPending}
                onConfirm={() => restore.mutate({ backup, mode })}
              />
            </div>
            {restore.isPending && (
              <p role="status" className="text-sm">
                Restoring… keep this page open.
              </p>
            )}
            {restore.isSuccess && (
              <p role="status" className="text-sm">
                Restore complete. The Written column shows the records added or changed.
              </p>
            )}
            {restore.error && (
              <p role="alert" className="text-destructive text-sm">
                {restore.error.message} No records were changed.
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

function ConfirmRestore({
  mode,
  pending,
  onConfirm,
}: {
  mode: RestoreMode;
  pending: boolean;
  onConfirm: () => void;
}) {
  const inputId = useId();
  const [typed, setTyped] = useState("");
  const [downloaded, setDownloaded] = useState(false);
  const download = useDownloadBackup();
  const replace = mode === "replace";

  return (
    <AlertDialog
      onOpenChange={() => {
        setTyped("");
        setDownloaded(false);
      }}
    >
      <AlertDialogTrigger asChild>
        <Button variant={replace ? "destructive" : "default"} disabled={pending}>
          {pending ? "Restoring…" : replace ? "Replace all data…" : "Merge backup…"}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {replace ? "Replace all current data?" : "Merge this backup?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {replace
              ? "Every current record is deleted and replaced with the backup. Download a copy of the current data first, and keep it until you have checked the result."
              : "Records in the backup overwrite the same records here. Records that exist only here are kept."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {replace && (
          <div>
            <Button
              variant="outline"
              disabled={download.isPending}
              onClick={() => download.mutate(undefined, { onSuccess: () => setDownloaded(true) })}
            >
              <Download />
              {download.isPending
                ? "Preparing copy…"
                : downloaded
                  ? "Current data downloaded"
                  : "Download current data"}
            </Button>
          </div>
        )}
        {replace && (
          <div className="grid gap-2">
            <Label htmlFor={inputId}>Type REPLACE to confirm</Label>
            <Input
              id={inputId}
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              autoComplete="off"
            />
          </div>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant={replace ? "destructive" : "default"}
            disabled={replace && (!downloaded || typed !== "REPLACE")}
            onClick={onConfirm}
          >
            {replace ? "Replace" : "Merge"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

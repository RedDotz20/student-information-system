import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { type Backup, downloadBackup, exportBackup, type RestoreMode, restoreBackup } from "./api";

export function useDownloadBackup() {
  return useMutation({
    mutationFn: async () => downloadBackup(await exportBackup()),
    onSuccess: () => toast.success("Backup downloaded"),
    onError: (error) => toast.error(error.message),
  });
}

export function useRestoreBackup() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ backup, mode }: { backup: Backup; mode: RestoreMode }) =>
      restoreBackup(backup, mode),
    onSuccess: () => {
      // A restore can touch every table.
      void queryClient.invalidateQueries();
      toast.success("Backup restored");
    },
    onError: (error) => toast.error(error.message),
  });
}

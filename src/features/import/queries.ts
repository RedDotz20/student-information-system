import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { importSchoolYear } from "./api";

export function useImportSchoolYear() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (args: Parameters<typeof importSchoolYear>) => importSchoolYear(...args),
    onSuccess: (result) => {
      // An import touches students, sections, enrollments, stats and the audit log.
      void queryClient.invalidateQueries();
      toast.success(`Imported: ${result.created} new, ${result.updated} updated students`);
    },
    onError: (error) => toast.error(error.message),
  });
}

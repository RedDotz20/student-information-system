import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { auditKeys } from "@/features/audit/queries";
import { getSchoolProfile, updateSchoolProfile } from "./api";

export const schoolProfileKeys = { all: ["school-profile"] as const };

export const schoolProfileQueryOptions = () =>
  queryOptions({ queryKey: schoolProfileKeys.all, queryFn: getSchoolProfile });

export function useUpdateSchoolProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateSchoolProfile,
    onSuccess: (profile) => {
      queryClient.setQueryData(schoolProfileKeys.all, profile);
      void queryClient.invalidateQueries({ queryKey: auditKeys.all });
      toast.success("School profile saved");
    },
    onError: (error) => toast.error(error.message),
  });
}

import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { auditKeys } from "@/features/audit/queries";
import {
  createSchoolYear,
  listSchoolYears,
  requireCurrentSchoolYear,
  rolloverSchoolYear,
  setCurrentSchoolYear,
} from "./api";

export const schoolYearKeys = {
  all: ["school-years"] as const,
  list: () => [...schoolYearKeys.all, "list"] as const,
  current: () => [...schoolYearKeys.all, "current"] as const,
};

export const schoolYearsQueryOptions = () =>
  queryOptions({ queryKey: schoolYearKeys.list(), queryFn: listSchoolYears });

export const currentSchoolYearQueryOptions = () =>
  queryOptions({ queryKey: schoolYearKeys.current(), queryFn: requireCurrentSchoolYear });

function useInvalidate() {
  const queryClient = useQueryClient();
  return () => {
    // The current year scopes most other screens, so refresh everything.
    void queryClient.invalidateQueries({ queryKey: schoolYearKeys.all });
    void queryClient.invalidateQueries({ queryKey: auditKeys.all });
  };
}

export function useCreateSchoolYear() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: createSchoolYear,
    onSuccess: () => {
      invalidate();
      toast.success("School year added");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useSetCurrentSchoolYear() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: setCurrentSchoolYear,
    onSuccess: () => {
      void queryClient.invalidateQueries();
      toast.success("Current school year changed");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useRolloverSchoolYear() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ from, to }: { from: string; to: string }) => rolloverSchoolYear(from, to),
    onSuccess: (result) => {
      void queryClient.invalidateQueries();
      toast.success(
        `Rolled over: ${result.created} learners for confirmation, ${result.sections} sections copied, ${result.graduated} graduates left out.`,
      );
    },
    onError: (error) => toast.error(error.message),
  });
}

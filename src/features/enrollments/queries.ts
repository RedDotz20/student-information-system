import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { auditKeys } from "@/features/audit/queries";
import { createEnrollment, deleteEnrollment, listEnrollments, updateEnrollment } from "./api";
import type { EnrollmentFormValues } from "./schema";

export const enrollmentKeys = {
  all: ["enrollments"] as const,
  list: (schoolYearId: string) => [...enrollmentKeys.all, "list", schoolYearId] as const,
};

export const enrollmentsQueryOptions = (schoolYearId: string) =>
  queryOptions({
    queryKey: enrollmentKeys.list(schoolYearId),
    queryFn: () => listEnrollments(schoolYearId),
  });

// Enrollment changes move counts on students, sections and the dashboard; refresh them all.
const affectedKeys = [["enrollments"], ["students"], ["sections"], ["stats"], auditKeys.all];

function useInvalidate() {
  const queryClient = useQueryClient();
  return () => {
    for (const queryKey of affectedKeys) void queryClient.invalidateQueries({ queryKey });
  };
}

export function useCreateEnrollment(studentId: string, schoolYearId: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (values: EnrollmentFormValues) => createEnrollment(studentId, schoolYearId, values),
    onSuccess: () => {
      invalidate();
      toast.success("Student enrolled");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useUpdateEnrollment() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: EnrollmentFormValues }) =>
      updateEnrollment(id, values),
    onSuccess: () => {
      invalidate();
      toast.success("Enrollment updated");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useDeleteEnrollment() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: deleteEnrollment,
    onSuccess: () => {
      invalidate();
      toast.success("Enrollment removed");
    },
    onError: (error) => toast.error(error.message),
  });
}

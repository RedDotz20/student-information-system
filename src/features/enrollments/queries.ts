import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { courseKeys } from "@/features/courses/queries";
import { statsKeys } from "@/features/dashboard/queries";
import { studentKeys } from "@/features/students/queries";
import { createEnrollment, deleteEnrollment, listEnrollments, updateEnrollment } from "./api";
import type { EnrollmentFormValues } from "./schema";

export const enrollmentKeys = {
  all: ["enrollments"] as const,
  list: () => [...enrollmentKeys.all, "list"] as const,
};

export const enrollmentsQueryOptions = () =>
  queryOptions({ queryKey: enrollmentKeys.list(), queryFn: listEnrollments });

/** Enrollments are shown on student/course detail pages too, so refresh everything. */
function useInvalidateAll() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      [enrollmentKeys.all, studentKeys.all, courseKeys.all, statsKeys.all].map((queryKey) =>
        queryClient.invalidateQueries({ queryKey }),
      ),
    );
}

export function useCreateEnrollment() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: createEnrollment,
    onSuccess: () => {
      void invalidate();
      toast.success("Student enrolled");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useUpdateEnrollment() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ id, values }: { id: string; values: EnrollmentFormValues }) =>
      updateEnrollment(id, values),
    onSuccess: () => {
      void invalidate();
      toast.success("Enrollment updated");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useDeleteEnrollment() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: deleteEnrollment,
    onSuccess: () => {
      void invalidate();
      toast.success("Enrollment removed");
    },
    onError: (error) => toast.error(error.message),
  });
}

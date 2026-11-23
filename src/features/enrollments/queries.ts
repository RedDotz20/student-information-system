import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { auditKeys } from "@/features/audit/queries";
import {
  createEnrollment,
  deleteEnrollment,
  deleteEnrollments,
  type EnrollmentListParams,
  listEnrollments,
  listEnrollmentsPage,
  setEnrollmentsStatus,
  updateEnrollment,
} from "./api";
import { type EnrollmentFormValues, type EnrollmentStatus, enrollmentStatuses } from "./schema";

export const enrollmentKeys = {
  all: ["enrollments"] as const,
  list: (schoolYearId: string) => [...enrollmentKeys.all, "list", schoolYearId] as const,
  page: (schoolYearId: string, params: EnrollmentListParams) =>
    [...enrollmentKeys.all, "page", schoolYearId, params] as const,
};

export const enrollmentsQueryOptions = (schoolYearId: string) =>
  queryOptions({
    queryKey: enrollmentKeys.list(schoolYearId),
    queryFn: () => listEnrollments(schoolYearId),
  });

export const enrollmentsPageQueryOptions = (schoolYearId: string, params: EnrollmentListParams) =>
  queryOptions({
    queryKey: enrollmentKeys.page(schoolYearId, params),
    queryFn: () => listEnrollmentsPage(schoolYearId, params),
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

const plural = (n: number) => `${n} enrollment${n === 1 ? "" : "s"}`;

export function useDeleteEnrollments() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: deleteEnrollments,
    onSuccess: (_data, ids) => {
      invalidate();
      toast.success(`${plural(ids.length)} removed`);
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useSetEnrollmentsStatus() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ ids, status }: { ids: string[]; status: EnrollmentStatus }) =>
      setEnrollmentsStatus(ids, status, new Date().toLocaleDateString("en-CA")),
    onSuccess: (_data, { ids, status }) => {
      invalidate();
      toast.success(`${plural(ids.length)} set to ${enrollmentStatuses[status].toLowerCase()}`);
    },
    onError: (error) => toast.error(error.message),
  });
}

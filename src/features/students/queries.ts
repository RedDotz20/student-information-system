import { type QueryClient, queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { auditKeys } from "@/features/audit/queries";
import { statsKeys } from "@/features/dashboard/queries";
import { enrollmentKeys } from "@/features/enrollments/queries";
import { sectionKeys } from "@/features/sections/queries";
import {
  createStudent,
  deleteStudent,
  deleteStudents,
  getStudent,
  listStudentsPage,
  type StudentListParams,
  updateStudent,
} from "./api";
import type { StudentFormValues } from "./schema";

export const studentKeys = {
  all: ["students"] as const,
  page: (schoolYearId: string, params: StudentListParams) =>
    [...studentKeys.all, "page", schoolYearId, params] as const,
  detail: (id: string) => [...studentKeys.all, "detail", id] as const,
};

export const studentsPageQueryOptions = (schoolYearId: string, params: StudentListParams) =>
  queryOptions({
    queryKey: studentKeys.page(schoolYearId, params),
    queryFn: () => listStudentsPage(schoolYearId, params),
  });

export const studentQueryOptions = (id: string) =>
  queryOptions({ queryKey: studentKeys.detail(id), queryFn: () => getStudent(id) });

export function useCreateStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createStudent,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studentKeys.all });
      void queryClient.invalidateQueries({ queryKey: statsKeys.all });
      toast.success("Student created");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useUpdateStudent(id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (values: StudentFormValues) => updateStudent(id, values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: studentKeys.all });
      void queryClient.invalidateQueries({ queryKey: enrollmentKeys.all });
      void queryClient.invalidateQueries({ queryKey: sectionKeys.all });
      void queryClient.invalidateQueries({ queryKey: auditKeys.all });
      toast.success("Student updated");
    },
    onError: (error) => toast.error(error.message),
  });
}

// Enrollments cascade-delete with the student.
function invalidateAfterDelete(queryClient: QueryClient) {
  void queryClient.invalidateQueries({ queryKey: studentKeys.all });
  void queryClient.invalidateQueries({ queryKey: enrollmentKeys.all });
  void queryClient.invalidateQueries({ queryKey: sectionKeys.all });
  void queryClient.invalidateQueries({ queryKey: statsKeys.all });
}

export function useDeleteStudent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteStudent,
    onSuccess: () => {
      invalidateAfterDelete(queryClient);
      toast.success("Student deleted");
    },
    onError: (error) => toast.error(error.message),
  });
}

export function useDeleteStudents() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteStudents,
    onSuccess: (_data, ids) => {
      invalidateAfterDelete(queryClient);
      toast.success(`${ids.length} student${ids.length === 1 ? "" : "s"} deleted`);
    },
    onError: (error) => toast.error(error.message),
  });
}
